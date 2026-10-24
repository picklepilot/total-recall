import { Linking, Pressable, Text, View, type TextStyle } from 'react-native'
import { WebView } from 'react-native-webview'
import { parseLinkEmbed } from '@total-recall/domain/linkEmbeds/index'
import { tiptapDocToBlocks, type TipTapBlock, type TipTapTextRun } from '@total-recall/domain/tiptapBlocks'
import type { EntryWidget } from '@total-recall/domain/types/entry'
import { useTheme } from '@/theme/theme'

function Runs({ runs, style }: { runs: TipTapTextRun[]; style?: TextStyle }) {
  const { colors } = useTheme()
  if (!runs.length) return null
  return (
    <Text style={[{ color: colors.foreground, fontSize: 16, lineHeight: 24 }, style]}>
      {runs.map((run, index) => (
        <Text
          key={index}
          style={{
            fontWeight: run.bold ? '700' : '400',
            fontStyle: run.italic ? 'italic' : 'normal',
            textDecorationLine: run.strike ? 'line-through' : run.href ? 'underline' : 'none',
            fontFamily: run.code ? 'Menlo' : undefined,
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
  if (block.type === 'horizontalRule') {
    return <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 8 }} />
  }
  if (block.type === 'codeBlock') {
    return (
      <Text style={{ color: colors.foreground, fontFamily: 'Menlo', fontSize: 14, lineHeight: 20 }}>{block.text}</Text>
    )
  }
  if (block.type === 'bulletList' || block.type === 'orderedList') {
    return (
      <View style={{ gap: 4 }}>
        {block.items.map((runs, index) => (
          <View key={index} style={{ flexDirection: 'row', gap: 6 }}>
            <Text style={{ color: colors.foreground, fontSize: 16, lineHeight: 24 }}>
              {block.type === 'orderedList' ? `${index + 1}.` : '•'}
            </Text>
            <View style={{ flex: 1 }}>
              <Runs runs={runs} />
            </View>
          </View>
        ))}
      </View>
    )
  }
  const size = block.type === 'heading' ? (block.level <= 2 ? 22 : 18) : 16
  if (!block.runs.length) return <Text style={{ color: colors.foreground }}> </Text>
  return (
    <Runs
      runs={block.runs}
      style={{
        fontSize: size,
        fontWeight: block.type === 'heading' ? '600' : '400',
        fontStyle: block.type === 'blockquote' ? 'italic' : 'normal',
        lineHeight: size + 8,
      }}
    />
  )
}

export function EntryBodyView({ contentJson, deleted }: { contentJson: string; deleted?: boolean }) {
  const { colors } = useTheme()
  if (deleted) return <Text style={{ color: colors.mutedForeground }}>Deleted entry</Text>
  const blocks = tiptapDocToBlocks(contentJson)
  return (
    <View style={{ gap: 8 }}>
      {blocks.map((block, index) => (
        <BlockView key={index} block={block} />
      ))}
    </View>
  )
}

export function LinkWidgetView({ widgets }: { widgets: EntryWidget[] | undefined }) {
  const { colors } = useTheme()
  const links = widgets?.filter((widget) => widget.type === 'link') ?? []
  if (!links.length) return null
  return (
    <View style={{ gap: 8 }}>
      {links.map((link) => {
        const embed = parseLinkEmbed(link.url)
        return (
          <View key={link.url} style={{ gap: 6 }}>
            <Pressable onPress={() => void Linking.openURL(link.url)}>
              <Text style={{ color: colors.foreground, fontWeight: '600' }}>
                {link.preview?.title || link.url}
              </Text>
              {link.preview?.description ? (
                <Text style={{ color: colors.mutedForeground }} numberOfLines={2}>
                  {link.preview.description}
                </Text>
              ) : null}
            </Pressable>
            {embed ? (
              <View style={{ height: embed.iframeHeightPx ?? 200, borderRadius: 12, overflow: 'hidden' }}>
                <WebView source={{ uri: embed.embedSrc }} allowsInlineMediaPlayback />
              </View>
            ) : null}
          </View>
        )
      })}
    </View>
  )
}

export function StarRow({ value }: { value: number }) {
  const { colors } = useTheme()
  return <Text style={{ color: colors.foreground }}>{value.toFixed(1)} ★</Text>
}

export { Runs }
