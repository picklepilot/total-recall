import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { Alert, Keyboard, Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native'
import { WebView, type WebViewMessageEvent } from 'react-native-webview'
import { SymbolView, type SFSymbol } from 'expo-symbols'
import { useTheme } from '@/theme/theme'
import { editorHtml } from '@/components/editor/editorBundle'

/** Imperative handle the compose form uses to focus, blur, or reset the editor. */
export type EditorController = { focus: () => void; blur: () => void; clear: () => void }

type Active = Record<
  | 'bold'
  | 'italic'
  | 'strike'
  | 'code'
  | 'link'
  | 'paragraph'
  | 'heading2'
  | 'heading3'
  | 'bulletList'
  | 'orderedList'
  | 'blockquote'
  | 'codeBlock',
  boolean
>

type EditorState = {
  focused: boolean
  canUndo: boolean
  canRedo: boolean
  link: string | null
  hasSelection: boolean
  active: Active
  slash: { query: string; items: { title: string; description: string }[] } | null
}

type Tool = { id: keyof Active | 'divider' | 'undo' | 'redo'; label: string; symbol?: SFSymbol; text?: string }

const INLINE: Tool[] = [
  { id: 'bold', label: 'Bold', symbol: 'bold' },
  { id: 'italic', label: 'Italic', symbol: 'italic' },
  { id: 'strike', label: 'Strikethrough', symbol: 'strikethrough' },
  { id: 'code', label: 'Inline code', symbol: 'chevron.left.forwardslash.chevron.right' },
  { id: 'link', label: 'Link', symbol: 'link' },
]

const BLOCKS: Tool[] = [
  { id: 'heading2', label: 'Heading 2', text: 'H2' },
  { id: 'heading3', label: 'Heading 3', text: 'H3' },
  { id: 'bulletList', label: 'Bulleted list', symbol: 'list.bullet' },
  { id: 'orderedList', label: 'Numbered list', symbol: 'list.number' },
  { id: 'blockquote', label: 'Quote', symbol: 'text.quote' },
  { id: 'codeBlock', label: 'Code block', symbol: 'curlybraces' },
  { id: 'divider', label: 'Divider', symbol: 'minus' },
]

const HISTORY: Tool[] = [
  { id: 'undo', label: 'Undo', symbol: 'arrow.uturn.backward' },
  { id: 'redo', label: 'Redo', symbol: 'arrow.uturn.forward' },
]

const MIN_HEIGHT = 176

/**
 * The web editor itself — TipTap with the web app's extensions — running in a WebView,
 * with a native formatting row. Writes the same TipTap JSON the web stores.
 */
export function EntryEditor({
  value,
  onChange,
  placeholder = 'Write it down…',
  autoFocus = false,
  grow = false,
  controllerRef,
  onFocusChange,
}: {
  /** TipTap JSON to start from. Read once, when the editor loads. */
  value?: string
  onChange: (content: { json: string; text: string }) => void
  placeholder?: string
  autoFocus?: boolean
  /** Fill the parent's height and scroll inside, instead of growing with the text. */
  grow?: boolean
  controllerRef?: { current: EditorController | null }
  onFocusChange?: (focused: boolean) => void
}) {
  const { colors, scheme } = useTheme()
  const { height: windowHeight } = useWindowDimensions()
  const web = useRef<ComponentRef<typeof WebView>>(null)
  const sink = useRef<ComponentRef<typeof TextInput>>(null)
  const [ready, setReady] = useState(false)
  const [contentHeight, setContentHeight] = useState(0)
  const [state, setState] = useState<EditorState | null>(null)
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const latest = useRef({ onChange, onFocusChange })
  latest.current = { onChange, onFocusChange }
  const initial = useRef({ value, placeholder, autoFocus })
  const wasFocused = useRef(false)
  const keyboardOpenRef = useRef(false)
  const dismissTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pendingHide = useRef<{ remove: () => void } | null>(null)
  const dismissing = useRef(false)

  useEffect(
    () => () => {
      clearTimeout(dismissTimer.current)
      pendingHide.current?.remove()
    },
    [],
  )

  const theme = {
    foreground: colors.foreground,
    'muted-foreground': colors.mutedForeground,
    border: colors.border,
    muted: colors.muted,
    selection: scheme === 'dark' ? 'rgba(250, 250, 250, 0.22)' : 'rgba(10, 10, 10, 0.14)',
  }

  function send(message: Record<string, unknown>) {
    web.current?.injectJavaScript(`window.__editor&&window.__editor.receive(${JSON.stringify(message)});true;`)
  }

  function dismissKeyboard() {
    const active = wasFocused.current || keyboardOpenRef.current || Keyboard.isVisible()
    if (!active || dismissing.current) return
    dismissing.current = true
    setTimeout(() => {
      dismissing.current = false
    }, 350)
    send({ type: 'blur' })
    if (Platform.OS !== 'ios') return
    // Keyboard.dismiss() only resigns a React Native text input. If the web blur
    // didn't close the keyboard, focus this one and dismiss that.
    clearTimeout(dismissTimer.current)
    pendingHide.current?.remove()
    pendingHide.current = null
    const steal = () => sink.current?.focus()
    const sawViewport = keyboardOpenRef.current
    if (!Keyboard.isVisible()) {
      dismissTimer.current = setTimeout(() => {
        if (sawViewport && !keyboardOpenRef.current) return
        steal()
      }, 120)
      return
    }
    const sub = Keyboard.addListener('keyboardWillHide', () => {
      clearTimeout(dismissTimer.current)
      sub.remove()
      if (pendingHide.current === sub) pendingHide.current = null
    })
    pendingHide.current = sub
    dismissTimer.current = setTimeout(() => {
      sub.remove()
      if (pendingHide.current === sub) pendingHide.current = null
      steal()
    }, 200)
  }

  if (controllerRef) {
    controllerRef.current = {
      focus: () => send({ type: 'focus' }),
      clear: () => send({ type: 'clear' }),
      blur: dismissKeyboard,
    }
  }

  useEffect(() => {
    if (ready) send({ type: 'theme', theme })
    // Re-send only when the scheme flips; every token value follows from it.
  }, [ready, scheme])

  useEffect(() => {
    if (ready) send({ type: 'placeholder', placeholder })
  }, [ready, placeholder])

  function onMessage(event: WebViewMessageEvent) {
    let message: { type: string; [key: string]: unknown }
    try {
      message = JSON.parse(event.nativeEvent.data)
    } catch {
      return
    }
    switch (message.type) {
      case 'loaded':
        send({
          type: 'init',
          content: initial.current.value ?? null,
          placeholder: initial.current.placeholder,
          autofocus: initial.current.autoFocus,
          theme,
        })
        break
      case 'ready':
        setReady(true)
        break
      case 'error':
        console.warn(`Editor: ${message.message as string}`)
        break
      case 'change':
        latest.current.onChange({ json: message.json as string, text: message.text as string })
        break
      case 'height':
        setContentHeight(message.height as number)
        break
      case 'keyboard':
        keyboardOpenRef.current = Boolean(message.open)
        setKeyboardOpen(keyboardOpenRef.current)
        break
      case 'state': {
        const next = message.state as EditorState
        if (wasFocused.current !== next.focused) {
          wasFocused.current = next.focused
          latest.current.onFocusChange?.(next.focused)
        }
        setState(next)
        break
      }
    }
  }

  function promptLink() {
    const current = state?.link ?? ''
    const buttons = [
      { text: 'Cancel', style: 'cancel' as const },
      ...(current ? [{ text: 'Remove', style: 'destructive' as const, onPress: () => send({ type: 'command', name: 'link', args: { href: '' } }) }] : []),
      {
        text: current ? 'Update' : 'Add',
        onPress: (href?: string) => {
          const trimmed = href?.trim()
          if (trimmed) send({ type: 'command', name: 'link', args: { href: /^[a-z]+:/i.test(trimmed) ? trimmed : `https://${trimmed}` } })
        },
      },
    ]
    Alert.prompt(
      current ? 'Edit link' : 'Add link',
      state?.hasSelection || current ? undefined : 'The address is inserted at the cursor.',
      buttons,
      'plain-text',
      current,
      'url',
    )
  }

  function run(tool: Tool) {
    if (tool.id === 'link') return promptLink()
    send({ type: 'command', name: tool.id })
  }

  const maxHeight = Math.round(windowHeight * 0.45)
  const autoHeight = Math.min(maxHeight, Math.max(MIN_HEIGHT, contentHeight))
  const focused = Boolean(state?.focused)
  const showDismiss = focused || keyboardOpen
  const slash = state?.slash && state.slash.items.length ? state.slash : null

  return (
    <View style={grow ? { flexGrow: 1, flexShrink: 1, minHeight: 96 } : undefined}>
      <TextInput
        ref={sink}
        pointerEvents="none"
        caretHidden
        accessible={false}
        onFocus={() => Keyboard.dismiss()}
        style={{ position: 'absolute', top: -40, left: 0, width: 40, height: 40, opacity: 0 }}
      />
      {showDismiss ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: 4, paddingBottom: 2, paddingRight: 6 }}>
          {focused ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="always"
              contentContainerStyle={{ paddingHorizontal: 12, gap: 2, alignItems: 'center' }}
              style={{ flex: 1 }}
            >
              {slash ? (
                slash.items.map((item, index) => (
                  <Pressable
                    key={item.title}
                    accessibilityRole="button"
                    accessibilityHint={item.description}
                    onPress={() => send({ type: 'slash', index })}
                    style={({ pressed }) => ({
                      height: 32,
                      paddingHorizontal: 12,
                      borderRadius: 16,
                      justifyContent: 'center',
                      backgroundColor: index === 0 || pressed ? colors.pillOn : 'transparent',
                    })}
                  >
                    <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: '500' }}>{item.title}</Text>
                  </Pressable>
                ))
              ) : (
                <>
                  {INLINE.map((tool) => (
                    <ToolButton key={tool.id} tool={tool} on={Boolean(state?.active[tool.id as keyof Active])} onPress={() => run(tool)} />
                  ))}
                  <Separator />
                  {BLOCKS.map((tool) => (
                    <ToolButton key={tool.id} tool={tool} on={Boolean(state?.active[tool.id as keyof Active])} onPress={() => run(tool)} />
                  ))}
                  <Separator />
                  {HISTORY.map((tool) => (
                    <ToolButton
                      key={tool.id}
                      tool={tool}
                      on={false}
                      disabled={tool.id === 'undo' ? !state?.canUndo : !state?.canRedo}
                      onPress={() => run(tool)}
                    />
                  ))}
                </>
              )}
            </ScrollView>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          <DoneButton onPress={dismissKeyboard} />
        </View>
      ) : null}
      <View style={grow ? { flex: 1 } : { height: autoHeight }}>
        <WebView
          ref={web}
          source={{ html: editorHtml }}
          originWhitelist={['about:blank', 'about:srcdoc']}
          onShouldStartLoadWithRequest={(request: { url: string }) => request.url === 'about:blank' || request.url.startsWith('about:')}
          onMessage={onMessage}
          scrollEnabled={grow || contentHeight > maxHeight}
          hideKeyboardAccessoryView
          keyboardDisplayRequiresUserAction={false}
          automaticallyAdjustContentInsets={false}
          contentInsetAdjustmentBehavior="never"
          bounces={false}
          showsVerticalScrollIndicator={false}
          dataDetectorTypes="none"
          allowsLinkPreview={false}
          style={{ backgroundColor: 'transparent', opacity: ready ? 1 : 0 }}
          containerStyle={{ backgroundColor: 'transparent' }}
        />
      </View>
    </View>
  )
}

function DoneButton({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Hide keyboard"
      onPress={onPress}
      onPressIn={onPress}
      hitSlop={8}
      style={({ pressed }) => ({
        height: 32,
        paddingHorizontal: 12,
        borderRadius: 16,
        justifyContent: 'center',
        backgroundColor: pressed ? colors.pillOn : 'transparent',
      })}
    >
      <Text style={{ color: colors.foreground, fontSize: 15, fontWeight: '600' }}>Done</Text>
    </Pressable>
  )
}

function Separator() {
  const { colors } = useTheme()
  return <View style={{ width: 1, height: 18, marginHorizontal: 6, backgroundColor: colors.border }} />
}

function ToolButton({ tool, on, disabled, onPress }: { tool: Tool; on: boolean; disabled?: boolean; onPress: () => void }) {
  const { colors } = useTheme()
  const tint = on ? colors.foreground : colors.mutedForeground
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tool.label}
      accessibilityState={{ selected: on, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minWidth: 36,
        height: 32,
        paddingHorizontal: 8,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.35 : 1,
        backgroundColor: on || pressed ? colors.pillOn : 'transparent',
      })}
    >
      {tool.symbol ? (
        <SymbolView name={tool.symbol} size={15} weight={on ? 'semibold' : 'regular'} tintColor={tint} />
      ) : (
        <Text style={{ color: tint, fontSize: 14, fontWeight: '600' }}>{tool.text}</Text>
      )}
    </Pressable>
  )
}
