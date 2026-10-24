import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { useEffect, useRef, useState } from 'react'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { SymbolView, type SFSymbol } from 'expo-symbols'
import {
  blockPlainText,
  blocksToTipTapDoc,
  emptyTipTapDoc,
  tiptapDocToBlocks,
  type TipTapBlock,
} from '@total-recall/domain/tiptapBlocks'
import { useTheme } from '@/theme/theme'

const tools: readonly { id: ToolId; label: string; symbol?: SFSymbol }[] = [
  { id: 'p', label: 'Text', symbol: 'textformat' },
  { id: 'h2', label: 'H2' },
  { id: 'h3', label: 'H3' },
  { id: 'bold', label: 'Bold', symbol: 'bold' },
  { id: 'ul', label: 'Bulleted list', symbol: 'list.bullet' },
  { id: 'ol', label: 'Numbered list', symbol: 'list.number' },
  { id: 'quote', label: 'Quote', symbol: 'text.quote' },
  { id: 'code', label: 'Code', symbol: 'chevron.left.forwardslash.chevron.right' },
  { id: 'hr', label: 'Divider', symbol: 'minus' },
  { id: 'link', label: 'Link', symbol: 'link' },
]

type ToolId = 'p' | 'h2' | 'h3' | 'ul' | 'ol' | 'quote' | 'code' | 'hr' | 'bold' | 'link'

function kindOf(block: TipTapBlock | undefined): ToolId | null {
  switch (block?.type) {
    case 'paragraph':
      return 'p'
    case 'heading':
      return block.level === 2 ? 'h2' : 'h3'
    case 'bulletList':
      return 'ul'
    case 'orderedList':
      return 'ol'
    case 'blockquote':
      return 'quote'
    case 'codeBlock':
      return 'code'
    default:
      return null
  }
}

function isBold(block: TipTapBlock | undefined): boolean {
  if (!block || block.type === 'horizontalRule' || block.type === 'codeBlock') return false
  const runs = block.type === 'bulletList' || block.type === 'orderedList' ? block.items.flat() : block.runs
  return runs.length > 0 && runs.every((run) => run.bold)
}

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

function asKind(block: TipTapBlock, kind: Exclude<ToolId, 'link'>): TipTapBlock {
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

/**
 * Reads and writes the same TipTap JSON the web editor stores. Sits bare inside the
 * compose panel; the formatting row only shows while a block has focus.
 */
export function EntryEditor({
  value,
  onChange,
  placeholder = 'Write it down…',
  autoFocus = false,
}: {
  value?: string
  onChange: (content: { json: string; text: string }) => void
  placeholder?: string
  autoFocus?: boolean
}) {
  const { colors } = useTheme()
  const [blocks, setBlocks] = useState<TipTapBlock[]>(() => tiptapDocToBlocks(value || emptyTipTapDoc()))
  const [active, setActive] = useState(0)
  const [focused, setFocused] = useState(false)
  const blurTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    if (!value) return
    setBlocks(tiptapDocToBlocks(value))
  }, [value])

  useEffect(() => () => clearTimeout(blurTimer.current), [])

  function commit(next: TipTapBlock[]) {
    setBlocks(next)
    const text = next.map((block) => textOf(block)).filter((line) => line.length).join('\n')
    onChange({ json: blocksToTipTapDoc(next), text })
  }

  function apply(id: ToolId) {
    if (id === 'link') {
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
    const next = blocks.map((block, index) => (index === active ? asKind(block, id) : block))
    if (id === 'hr') next.splice(active + 1, 0, { type: 'paragraph', runs: [] })
    commit(next)
  }

  const activeKind = kindOf(blocks[active])
  const activeBold = isBold(blocks[active])

  return (
    <View style={{ minHeight: 176, paddingTop: 16, paddingBottom: 8 }}>
      <View style={{ paddingHorizontal: 20, gap: 4, flexGrow: 1 }}>
        {blocks.map((block, index) => {
          if (block.type === 'horizontalRule') {
            return <View key={index} style={{ height: 1, marginVertical: 12, backgroundColor: colors.border }} />
          }
          const heading = block.type === 'heading'
          const quote = block.type === 'blockquote'
          const code = block.type === 'codeBlock'
          const list = block.type === 'bulletList' || block.type === 'orderedList'
          return (
            <TextInput
              key={index}
              value={textOf(block)}
              onFocus={() => {
                clearTimeout(blurTimer.current)
                setActive(index)
                setFocused(true)
              }}
              onBlur={() => {
                blurTimer.current = setTimeout(() => setFocused(false), 120)
              }}
              onChangeText={(text) =>
                commit(blocks.map((item, itemIndex) => (itemIndex === index ? withText(item, text) : item)))
              }
              placeholder={index === 0 ? placeholder : ''}
              autoFocus={autoFocus && index === 0}
              placeholderTextColor={colors.mutedForeground}
              multiline
              scrollEnabled={false}
              selectionColor={colors.foreground}
              style={{
                color: colors.foreground,
                fontSize: heading ? (block.level === 2 ? 22 : 19) : code ? 14 : 17,
                lineHeight: heading ? 28 : code ? 20 : 26,
                fontWeight: heading || isBold(block) ? '600' : '400',
                letterSpacing: heading ? -0.3 : 0,
                fontStyle: quote ? 'italic' : 'normal',
                fontFamily: code ? 'Menlo' : undefined,
                paddingVertical: code ? 10 : 2,
                paddingHorizontal: code ? 12 : list ? 4 : 0,
                paddingLeft: quote ? 14 : list ? 16 : undefined,
                borderLeftWidth: quote || list ? 2 : 0,
                borderLeftColor: colors.border,
                borderRadius: code ? 10 : 0,
                backgroundColor: code ? colors.well : 'transparent',
              }}
            />
          )
        })}
      </View>
      {focused ? (
        <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="always"
            contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 10, gap: 2 }}
          >
            {tools.map((tool) => {
              const on = tool.id === 'bold' ? activeBold : tool.id === activeKind && tool.id !== 'p'
              return (
                <Pressable
                  key={tool.id}
                  accessibilityRole="button"
                  accessibilityLabel={tool.label}
                  accessibilityState={{ selected: on }}
                  onPress={() => apply(tool.id)}
                  style={({ pressed }) => ({
                    minWidth: 36,
                    height: 32,
                    paddingHorizontal: 8,
                    borderRadius: 16,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: on || pressed ? colors.pillOn : 'transparent',
                  })}
                >
                  {tool.symbol ? (
                    <SymbolView
                      name={tool.symbol}
                      size={15}
                      weight={on ? 'semibold' : 'regular'}
                      tintColor={on ? colors.foreground : colors.mutedForeground}
                    />
                  ) : (
                    <Text
                      style={{
                        color: on ? colors.foreground : colors.mutedForeground,
                        fontSize: 14,
                        fontWeight: '600',
                      }}
                    >
                      {tool.label}
                    </Text>
                  )}
                </Pressable>
              )
            })}
          </ScrollView>
        </Animated.View>
      ) : null}
    </View>
  )
}
