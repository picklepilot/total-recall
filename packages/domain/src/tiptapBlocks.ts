export interface TipTapTextRun {
  text: string
  bold?: boolean
  italic?: boolean
  strike?: boolean
  code?: boolean
  href?: string
}

export type TipTapBlock =
  | { type: 'paragraph'; runs: TipTapTextRun[] }
  | { type: 'heading'; level: number; runs: TipTapTextRun[] }
  | { type: 'blockquote'; runs: TipTapTextRun[] }
  | { type: 'codeBlock'; text: string }
  | { type: 'bulletList'; items: TipTapTextRun[][] }
  | { type: 'orderedList'; items: TipTapTextRun[][] }
  | { type: 'horizontalRule' }

const EMPTY_DOC = { type: 'doc', content: [{ type: 'paragraph' }] }

export function emptyTipTapDoc(): string {
  return JSON.stringify(EMPTY_DOC)
}

type Mark = { type?: string; attrs?: { href?: string } }
type Node = {
  type?: string
  text?: string
  attrs?: { level?: number }
  marks?: Mark[]
  content?: Node[]
}

function runsFromInline(nodes: Node[] | undefined): TipTapTextRun[] {
  const runs: TipTapTextRun[] = []
  for (const node of nodes ?? []) {
    if (node.type !== 'text' || !node.text) continue
    const run: TipTapTextRun = { text: node.text }
    for (const mark of node.marks ?? []) {
      if (mark.type === 'bold') run.bold = true
      if (mark.type === 'italic') run.italic = true
      if (mark.type === 'strike') run.strike = true
      if (mark.type === 'code') run.code = true
      if (mark.type === 'link' && mark.attrs?.href) run.href = mark.attrs.href
    }
    runs.push(run)
  }
  return runs
}

function paragraphRuns(node: Node): TipTapTextRun[] {
  return runsFromInline(node.content)
}

function listItems(node: Node): TipTapTextRun[][] {
  const items: TipTapTextRun[][] = []
  for (const item of node.content ?? []) {
    const runs: TipTapTextRun[] = []
    for (const child of item.content ?? []) {
      if (child.type === 'paragraph') runs.push(...paragraphRuns(child))
      else if (child.type === 'text' && child.text) runs.push(...runsFromInline([child]))
    }
    items.push(runs.length ? runs : [{ text: '' }])
  }
  return items
}

function blockFromNode(node: Node): TipTapBlock | null {
  switch (node.type) {
    case 'paragraph':
      return { type: 'paragraph', runs: paragraphRuns(node) }
    case 'heading':
      return { type: 'heading', level: node.attrs?.level ?? 2, runs: paragraphRuns(node) }
    case 'blockquote': {
      const runs: TipTapTextRun[] = []
      for (const child of node.content ?? []) {
        if (child.type === 'paragraph') runs.push(...paragraphRuns(child))
      }
      return { type: 'blockquote', runs }
    }
    case 'codeBlock': {
      const text = (node.content ?? [])
        .map((child) => child.text ?? '')
        .join('')
      return { type: 'codeBlock', text }
    }
    case 'bulletList':
      return { type: 'bulletList', items: listItems(node) }
    case 'orderedList':
      return { type: 'orderedList', items: listItems(node) }
    case 'horizontalRule':
      return { type: 'horizontalRule' }
    default:
      return null
  }
}

/** Read a stored TipTap document into blocks the native UI can render. */
export function tiptapDocToBlocks(json: string): TipTapBlock[] {
  try {
    const doc = JSON.parse(json) as Node
    if (doc?.type !== 'doc' || !Array.isArray(doc.content)) return [{ type: 'paragraph', runs: [] }]
    const blocks = doc.content.map(blockFromNode).filter((block): block is TipTapBlock => Boolean(block))
    return blocks.length ? blocks : [{ type: 'paragraph', runs: [] }]
  } catch {
    return [{ type: 'paragraph', runs: [] }]
  }
}

function marksFor(run: TipTapTextRun): Mark[] | undefined {
  const marks: Mark[] = []
  if (run.bold) marks.push({ type: 'bold' })
  if (run.italic) marks.push({ type: 'italic' })
  if (run.strike) marks.push({ type: 'strike' })
  if (run.code) marks.push({ type: 'code' })
  if (run.href) marks.push({ type: 'link', attrs: { href: run.href } })
  return marks.length ? marks : undefined
}

function textNodes(runs: TipTapTextRun[]) {
  return runs
    .filter((run) => run.text.length > 0)
    .map((run) => {
      const marks = marksFor(run)
      return marks ? { type: 'text', text: run.text, marks } : { type: 'text', text: run.text }
    })
}

function paragraphNode(runs: TipTapTextRun[]) {
  const content = textNodes(runs)
  return content.length ? { type: 'paragraph', content } : { type: 'paragraph' }
}

function listNode(type: 'bulletList' | 'orderedList', items: TipTapTextRun[][]) {
  return {
    type,
    content: (items.length ? items : [[]]).map((runs) => ({
      type: 'listItem',
      content: [paragraphNode(runs)],
    })),
  }
}

/** Write blocks back to the TipTap JSON the web editor stores. */
export function blocksToTipTapDoc(blocks: TipTapBlock[]): string {
  const content = (blocks.length ? blocks : [{ type: 'paragraph' as const, runs: [] }]).map((block) => {
    switch (block.type) {
      case 'paragraph':
        return paragraphNode(block.runs)
      case 'heading':
        return {
          type: 'heading',
          attrs: { level: block.level },
          ...(textNodes(block.runs).length ? { content: textNodes(block.runs) } : {}),
        }
      case 'blockquote':
        return { type: 'blockquote', content: [paragraphNode(block.runs)] }
      case 'codeBlock':
        return block.text
          ? { type: 'codeBlock', content: [{ type: 'text', text: block.text }] }
          : { type: 'codeBlock' }
      case 'bulletList':
        return listNode('bulletList', block.items)
      case 'orderedList':
        return listNode('orderedList', block.items)
      case 'horizontalRule':
        return { type: 'horizontalRule' }
    }
  })
  return JSON.stringify({ type: 'doc', content })
}

export function blockPlainText(block: TipTapBlock): string {
  if (block.type === 'horizontalRule') return ''
  if (block.type === 'codeBlock') return block.text
  if (block.type === 'bulletList' || block.type === 'orderedList') {
    return block.items.map((runs) => runs.map((run) => run.text).join('')).join('\n')
  }
  return block.runs.map((run) => run.text).join('')
}
