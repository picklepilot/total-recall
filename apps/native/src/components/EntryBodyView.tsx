import { Linking, Text, View, type TextStyle } from 'react-native'
import { SymbolView } from 'expo-symbols'
import { tiptapDocToBlocks, type TipTapBlock, type TipTapTextRun } from '@total-recall/domain/tiptapBlocks'
import type { EntryWidget } from '@total-recall/domain/types/entry'
import { useTheme } from '@/theme/theme'
import { LinkAttachment } from '@/components/LinkAttachment'

// Type scale follows the web `.entry-body-tiptap` styles, one point up for the phone.
const BODY = 15
const LEADING = 24

function Runs({ runs, style }: { runs: TipTapTextRun[]; style?: TextStyle }) {
  const { colors } = useTheme()
  if (!runs.length) return null
  return (
    <Text style={[{ color: colors.foreground, fontSize: BODY, lineHeight: LEADING }, style]}>
      {runs.map((run, index) => (
        <Text
          key={index}
          style={{
            fontWeight: run.bold ? '600' : undefined,
            fontStyle: run.italic ? 'italic' : undefined,
            textDecorationLine: run.strike ? 'line-through' : run.href ? 'underline' : 'none',
            fontFamily: run.code ? 'Menlo' : undefined,
            fontSize: run.code ? BODY * 0.9 : undefined,
            backgroundColor: run.code ? colors.muted : undefined,
          }}
          onPress={run.href ? () => void Linking.openURL(run.href!) : undefined}
        >
          {run.text}
        </Text>
      ))}
    </Text>
  )
}

function BlockView({ block }: { block: TipTapBlock }) {
  const { colors } = useTheme()
  switch (block.type) {
    case 'horizontalRule':
      return <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 6 }} />
    case 'codeBlock':
      return (
        <View style={{ backgroundColor: colors.muted, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 12 }}>
          <Text style={{ color: colors.foreground, fontFamily: 'Menlo', fontSize: BODY * 0.9, lineHeight: 20 }}>
            {block.text}
          </Text>
        </View>
      )
    case 'bulletList':
    case 'orderedList':
      return (
        <View style={{ gap: 2, paddingLeft: 4 }}>
          {block.items.map((runs, index) => (
            <View key={index} style={{ flexDirection: 'row', gap: 8 }}>
              <Text
                style={{
                  color: colors.mutedForeground,
                  fontSize: BODY,
                  lineHeight: LEADING,
                  minWidth: 14,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {block.type === 'orderedList' ? `${index + 1}.` : '•'}
              </Text>
              <View style={{ flex: 1 }}>
                <Runs runs={runs} />
              </View>
            </View>
          ))}
        </View>
      )
    case 'blockquote':
      return (
        <View style={{ borderLeftWidth: 3, borderLeftColor: colors.border, paddingLeft: 14 }}>
          <Runs runs={block.runs} style={{ color: colors.mutedForeground }} />
        </View>
      )
    case 'heading': {
      const h2 = block.level <= 2
      return (
        <Runs
          runs={block.runs}
          style={{
            fontSize: h2 ? 19 : 17,
            lineHeight: h2 ? 24 : 22,
            fontWeight: '600',
            letterSpacing: h2 ? -0.3 : 0,
            marginTop: 4,
          }}
        />
      )
    }
    default:
      return block.runs.length ? <Runs runs={block.runs} /> : null
  }
}

export function EntryBodyView({ contentJson }: { contentJson: string }) {
  const blocks = tiptapDocToBlocks(contentJson)
  return (
    <View style={{ gap: 7 }}>
      {blocks.map((block, index) => (
        <BlockView key={index} block={block} />
      ))}
    </View>
  )
}

export function LinkWidgetView({ widgets }: { widgets: EntryWidget[] | undefined }) {
  const links = widgets?.filter((widget) => widget.type === 'link') ?? []
  if (!links.length) return null
  return (
    <View style={{ gap: 12 }}>
      {links.map((link) => (
        <LinkAttachment key={link.url} url={link.url} preview={link.preview} />
      ))}
    </View>
  )
}

/** Read-only version of the compose star control. */
export function StarRow({ value }: { value: number }) {
  const { colors } = useTheme()
  return (
    <View
      accessible
      accessibilityLabel={`Rating ${value} out of 5`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
    >
      <View style={{ flexDirection: 'row', gap: 5 }}>
        {[1, 2, 3, 4, 5].map((star) => (
          <SymbolView
            key={star}
            name={value >= star ? 'star.fill' : value >= star - 0.5 ? 'star.leadinghalf.filled' : 'star'}
            size={20}
            weight="light"
            tintColor={value >= star - 0.5 ? '#f59e0b' : colors.mutedForeground}
          />
        ))}
      </View>
      <Text style={{ color: colors.mutedForeground, fontSize: 13, fontVariant: ['tabular-nums'] }}>{value} / 5</Text>
    </View>
  )
}

export { Runs }
