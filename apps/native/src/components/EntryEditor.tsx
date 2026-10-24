import { Alert, Pressable, Text, TextInput, View } from 'react-native'
import { useEffect, useState } from 'react'
import {
  blockPlainText,
  blocksToTipTapDoc,
  emptyTipTapDoc,
  tiptapDocToBlocks,
  type TipTapBlock,
} from '@total-recall/domain/tiptapBlocks'
import { useTheme } from '@/theme/theme'

const tools = [
  { id: 'p', label: 'Text' },
  { id: 'h2', label: 'H2' },
  { id: 'h3', label: 'H3' },
  { id: 'ul', label: 'List' },
  { id: 'ol', label: '1.' },
  { id: 'quote', label: 'Quote' },
  { id: 'code', label: 'Code' },
  { id: 'hr', label: '—' },
  { id: 'bold', label: 'B' },
  { id: 'link', label: 'Link' },
] as const

function textOf(block: TipTapBlock): string {
  return blockPlainText(block)
}

function withText(block: TipTapBlock, text: string): TipTapBlock {
  if (block.type === 'horizontalRule') return block
  if (block.type === 'codeBlock') return { type: 'codeBlock', text }
  if (block.type === 'bulletList' || block.type === 'orderedList') {
    const items = text.split('\n').map((line) => [{ text: line, bold: block.items[0]?.[0]?.bold }])
    return { ...block, items }
  }
  const sample = block.runs[0]
  return {
    ...block,
    runs: text
      ? [{ text, bold: sample?.bold, italic: sample?.italic, strike: sample?.strike, code: sample?.code, href: sample?.href }]
      : [],
  }
}

function withHref(block: TipTapBlock, href: string | undefined): TipTapBlock {
  if (block.type === 'horizontalRule' || block.type === 'codeBlock') return block
  const next = href ? { href } : { href: undefined }
  if (block.type === 'bulletList' || block.type === 'orderedList') {
    return { ...block, items: block.items.map((item) => item.map((run) => ({ ...run, ...next }))) }
  }
  return { ...block, runs: block.runs.map((run) => ({ ...run, ...next })) }
}

function hrefOf(block: TipTapBlock | undefined): string | undefined {
  if (!block || block.type === 'horizontalRule' || block.type === 'codeBlock') return undefined
  if (block.type === 'bulletList' || block.type === 'orderedList') {
    return block.items.flat().find((run) => run.href)?.href
  }
  return block.runs.find((run) => run.href)?.href
}

function asKind(block: TipTapBlock, kind: Exclude<(typeof tools)[number]['id'], 'link'>): TipTapBlock {
  const text = textOf(block)
  const runs = text ? [{ text }] : []
  switch (kind) {
    case 'h2':
      return { type: 'heading', level: 2, runs }
    case 'h3':
      return { type: 'heading', level: 3, runs }
    case 'ul':
      return { type: 'bulletList', items: [runs.length ? runs : [{ text: '' }]] }
    case 'ol':
      return { type: 'orderedList', items: [runs.length ? runs : [{ text: '' }]] }
    case 'quote':
      return { type: 'blockquote', runs }
    case 'code':
      return { type: 'codeBlock', text }
    case 'hr':
      return { type: 'horizontalRule' }
    case 'bold':
      if (block.type === 'codeBlock' || block.type === 'horizontalRule') return block
      if (block.type === 'bulletList' || block.type === 'orderedList') {
        return {
          ...block,
          items: block.items.map((item) => item.map((run) => ({ ...run, bold: !run.bold }))),
        }
      }
      return { ...block, runs: block.runs.map((run) => ({ ...run, bold: !run.bold })) }
    default:
      return { type: 'paragraph', runs }
  }
}

/** Reads and writes the same TipTap JSON the web editor stores. */
export function EntryEditor({
  value,
  onChange,
}: {
  value?: string
  onChange: (content: { json: string; text: string }) => void
}) {
  const { colors } = useTheme()
  const [blocks, setBlocks] = useState<TipTapBlock[]>(() => tiptapDocToBlocks(value || emptyTipTapDoc()))
  const [active, setActive] = useState(0)

  useEffect(() => {
    if (!value) return
    setBlocks(tiptapDocToBlocks(value))
  }, [value])

  function commit(next: TipTapBlock[]) {
    setBlocks(next)
    const text = next.map((block) => textOf(block)).filter((line) => line.length).join('\n')
    onChange({ json: blocksToTipTapDoc(next), text })
  }

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {tools.map((tool) => (
          <Pressable
            key={tool.id}
            onPress={() => {
              if (tool.id === 'link') {
                const existing = hrefOf(blocks[active])
                Alert.prompt(
                  'Link',
                  'Address for the selected block',
                  (href) => {
                    const trimmed = href?.trim()
                    commit(blocks.map((block, index) => (index === active ? withHref(block, trimmed || undefined) : block)))
                  },
                  'plain-text',
                  existing,
                )
                return
              }
              const next = blocks.map((block, index) => (index === active ? asKind(block, tool.id) : block))
              if (tool.id === 'hr') next.splice(active + 1, 0, { type: 'paragraph', runs: [] })
              commit(next)
            }}
            style={{
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 999,
              backgroundColor: colors.muted,
            }}
          >
            <Text style={{ color: colors.foreground, fontWeight: '600' }}>{tool.label}</Text>
          </Pressable>
        ))}
      </View>
      {blocks.map((block, index) =>
        block.type === 'horizontalRule' ? (
          <View key={index} style={{ height: 1, backgroundColor: colors.border }} />
        ) : (
          <TextInput
            key={index}
            value={textOf(block)}
            onFocus={() => setActive(index)}
            onChangeText={(text) => commit(blocks.map((item, itemIndex) => (itemIndex === index ? withText(item, text) : item)))}
            placeholder={index === 0 ? 'What’s the deal?' : ''}
            placeholderTextColor={colors.mutedForeground}
            multiline
            style={{
              color: colors.foreground,
              fontSize: block.type === 'heading' ? 22 : 17,
              fontWeight: block.type === 'heading' ? '600' : '400',
              fontStyle: block.type === 'blockquote' ? 'italic' : 'normal',
              fontFamily: block.type === 'codeBlock' ? 'Menlo' : undefined,
              minHeight: 36,
            }}
          />
        ),
      )}
    </View>
  )
}
