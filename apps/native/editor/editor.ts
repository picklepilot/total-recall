// Runs inside the editor WebView. Bundled into src/components/editor/editorBundle.ts by
// scripts/build-editor.mjs; rebuild after editing (`pnpm build:editor`).
//
// The extensions and slash commands come straight from the web app, so both write the
// same TipTap JSON and offer the same block commands.
import { Editor } from '@tiptap/core'
import Placeholder from '@tiptap/extension-placeholder'
import { buildEntryExtensions } from '../../web/app/lib/tiptapShared'
import { filterSlashItems, getSlashContext, getSlashItems } from '../../web/app/lib/editorSlashCommands'

type Theme = Record<string, string>

type Inbound =
  | { type: 'init'; content: string | null; placeholder: string; theme: Theme; autofocus: boolean }
  | { type: 'theme'; theme: Theme }
  | { type: 'placeholder'; placeholder: string }
  | { type: 'command'; name: string; args?: Record<string, unknown> }
  | { type: 'slash'; index: number }
  | { type: 'focus' }
  | { type: 'blur' }
  | { type: 'clear' }

declare global {
  interface Window {
    ReactNativeWebView?: { postMessage(message: string): void }
    __editor: { receive(message: Inbound): void }
  }
}

function post(message: Record<string, unknown>) {
  window.ReactNativeWebView?.postMessage(JSON.stringify(message))
}

const slashPalette = getSlashItems()
let editor: Editor | null = null
let placeholderText = ''

function parse(json: string | null) {
  if (!json) return undefined
  try {
    const doc = JSON.parse(json) as { type?: string }
    return doc?.type === 'doc' ? doc : undefined
  } catch {
    return undefined
  }
}

function applyTheme(theme: Theme) {
  const root = document.documentElement.style
  for (const [key, value] of Object.entries(theme)) root.setProperty(`--${key}`, value)
}

function slashState(ed: Editor) {
  const ctx = getSlashContext(ed.state)
  if (!ctx) return null
  return {
    query: ctx.query,
    items: filterSlashItems(slashPalette, ctx.query).map((item) => ({ title: item.title, description: item.description })),
  }
}

let lastState = ''
function postState(ed: Editor) {
  const state = {
    focused: ed.isFocused,
    canUndo: ed.can().undo(),
    canRedo: ed.can().redo(),
    link: (ed.getAttributes('link').href as string | undefined) ?? null,
    hasSelection: !ed.state.selection.empty,
    active: {
      bold: ed.isActive('bold'),
      italic: ed.isActive('italic'),
      strike: ed.isActive('strike'),
      code: ed.isActive('code'),
      link: ed.isActive('link'),
      paragraph: ed.isActive('paragraph'),
      heading2: ed.isActive('heading', { level: 2 }),
      heading3: ed.isActive('heading', { level: 3 }),
      bulletList: ed.isActive('bulletList'),
      orderedList: ed.isActive('orderedList'),
      blockquote: ed.isActive('blockquote'),
      codeBlock: ed.isActive('codeBlock'),
    },
    slash: slashState(ed),
  }
  const serialized = JSON.stringify(state)
  if (serialized === lastState) return
  lastState = serialized
  post({ type: 'state', state })
}

// TipTap's blur leaves a WKWebView contenteditable as first responder, so the
// iOS keyboard stays up. Moving focus through a plain input resigns it.
function releaseKeyboard(ed: Editor) {
  ed.commands.blur()
  const dom = ed.view.dom
  if (dom instanceof HTMLElement) dom.blur()
  window.getSelection()?.removeAllRanges()
  const active = document.activeElement
  if (active instanceof HTMLElement && active !== document.body) active.blur()

  const sink = document.createElement('input')
  sink.type = 'text'
  sink.tabIndex = -1
  sink.setAttribute('aria-hidden', 'true')
  sink.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;opacity:0;font-size:16px;'
  document.body.append(sink)
  sink.focus()
  sink.blur()
  sink.remove()
  postState(ed)
}

let lastKeyboard: boolean | null = null
let fullestViewport = 0
function reportViewportKeyboard() {
  const viewport = window.visualViewport
  if (!viewport) return
  fullestViewport = Math.max(fullestViewport, viewport.height)
  const covered = Math.max(fullestViewport - viewport.height, window.innerHeight - viewport.offsetTop - viewport.height)
  const open = covered > 80
  if (open === lastKeyboard) return
  lastKeyboard = open
  post({ type: 'keyboard', open })
}

function postChange(ed: Editor) {
  post({ type: 'change', json: JSON.stringify(ed.getJSON()), text: ed.getText({ blockSeparator: '\n' }) })
}

let lastHeight = 0
function postHeight() {
  const el = document.querySelector('.ProseMirror') as HTMLElement | null
  if (!el) return
  const height = Math.ceil(el.scrollHeight)
  if (height === lastHeight) return
  lastHeight = height
  post({ type: 'height', height })
}

function runCommand(ed: Editor, name: string, args: Record<string, unknown> = {}) {
  const chain = ed.chain().focus()
  switch (name) {
    case 'bold':
      return chain.toggleBold().run()
    case 'italic':
      return chain.toggleItalic().run()
    case 'strike':
      return chain.toggleStrike().run()
    case 'code':
      return chain.toggleCode().run()
    case 'paragraph':
      return chain.setParagraph().run()
    case 'heading2':
      return chain.toggleHeading({ level: 2 }).run()
    case 'heading3':
      return chain.toggleHeading({ level: 3 }).run()
    case 'bulletList':
      return chain.toggleBulletList().run()
    case 'orderedList':
      return chain.toggleOrderedList().run()
    case 'blockquote':
      return chain.toggleBlockquote().run()
    case 'codeBlock':
      return chain.toggleCodeBlock().run()
    case 'divider':
      return chain.setHorizontalRule().run()
    case 'undo':
      return chain.undo().run()
    case 'redo':
      return chain.redo().run()
    case 'link': {
      const href = typeof args.href === 'string' ? args.href.trim() : ''
      if (!href) return chain.extendMarkRange('link').unsetLink().run()
      const text = typeof args.text === 'string' ? args.text : ''
      // With nothing selected, insert the address (or the given text) as a linked run.
      if (ed.state.selection.empty && !ed.isActive('link')) {
        return chain
          .insertContent({ type: 'text', text: text || href, marks: [{ type: 'link', attrs: { href } }] })
          .unsetMark('link')
          .insertContent(' ')
          .run()
      }
      return chain.extendMarkRange('link').setLink({ href }).run()
    }
    default:
      return false
  }
}

function create(message: Extract<Inbound, { type: 'init' }>) {
  applyTheme(message.theme)
  placeholderText = message.placeholder
  editor = new Editor({
    element: document.getElementById('editor')!,
    extensions: [
      ...buildEntryExtensions({ openLinkOnClick: false }),
      Placeholder.configure({ placeholder: () => placeholderText }),
    ],
    content: parse(message.content),
    autofocus: message.autofocus ? 'end' : false,
    editorProps: {
      attributes: { autocapitalize: 'sentences', autocorrect: 'on', spellcheck: 'true' },
    },
    onCreate: ({ editor: ed }) => {
      post({ type: 'ready' })
      postState(ed)
      requestAnimationFrame(postHeight)
    },
    onUpdate: ({ editor: ed }) => {
      postChange(ed)
      postState(ed)
      postHeight()
    },
    onSelectionUpdate: ({ editor: ed }) => postState(ed),
    onFocus: ({ editor: ed }) => postState(ed),
    onBlur: ({ editor: ed }) => postState(ed),
  })
  new ResizeObserver(postHeight).observe(document.querySelector('.ProseMirror')!)
}

window.__editor = {
  receive(message) {
    try {
      handle(message)
    } catch (error) {
      post({ type: 'error', message: String((error as Error)?.stack ?? error) })
    }
  },
}

window.addEventListener('error', (event) => post({ type: 'error', message: String(event.message) }))

function handle(message: Inbound) {
  {
    if (message.type === 'init') {
      if (!editor) create(message)
      return
    }
    if (message.type === 'theme') return applyTheme(message.theme)
    if (!editor) return
    switch (message.type) {
      case 'placeholder':
        placeholderText = message.placeholder
        editor.view.dispatch(editor.state.tr)
        break
      case 'command':
        runCommand(editor, message.name, message.args)
        break
      case 'slash': {
        const ctx = getSlashContext(editor.state)
        const item = ctx ? filterSlashItems(slashPalette, ctx.query)[message.index] : undefined
        if (ctx && item) {
          editor.chain().focus().deleteRange({ from: ctx.from, to: ctx.to }).run()
          item.command(editor)
        }
        break
      }
      case 'focus':
        editor.commands.focus('end')
        break
      case 'blur':
        releaseKeyboard(editor)
        break
      case 'clear':
        editor.commands.clearContent(true)
        break
    }
  }
}

// Taps on the empty area below the text land on the page, not the document; send them to the end.
document.addEventListener('pointerdown', (event) => {
  if (!editor || (event.target as HTMLElement).closest('.ProseMirror')) return
  event.preventDefault()
  editor.commands.focus('end')
})

window.visualViewport?.addEventListener('resize', reportViewportKeyboard)
window.visualViewport?.addEventListener('scroll', reportViewportKeyboard)

post({ type: 'loaded' })
