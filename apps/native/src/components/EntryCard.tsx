import { Pressable, Text, View } from 'react-native'
import { entrySnippet } from '@total-recall/domain/entrySnippet'
import type { EntryView } from '@total-recall/domain/types/entry'
import { partitionEntryWidgets } from '@total-recall/domain/widgets'
import { useTheme } from '@/theme/theme'
import { EntryBodyView, LinkWidgetView, StarRow } from '@/components/EntryBodyView'
import { Card } from '@/components/ui'

export function EntryCard({
  entry,
  onPress,
  onReply,
  onDelete,
}: {
  entry: EntryView
  onPress?: () => void
  onReply?: () => void
  onDelete?: () => void
}) {
  const { colors } = useTheme()
  const { withoutLink, linksOnly } = partitionEntryWidgets(entry.widgets)
  const stars = withoutLink.find((widget) => widget.type === 'starRating')
  return (
    <Card>
      <Pressable onPress={onPress} disabled={!onPress}>
        <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>
          {entry.createdAt.toLocaleString()}
          {entry.replyCount ? ` · ${entry.replyCount} replies` : ''}
        </Text>
        <EntryBodyView contentJson={entry.contentJson} deleted={entry.deleted} />
        {entry.deleted ? null : (
          <Text style={{ color: colors.mutedForeground }} numberOfLines={2}>
            {entry.contentText ? '' : entrySnippet(entry)}
          </Text>
        )}
      </Pressable>
      {stars?.type === 'starRating' ? <StarRow value={stars.value} /> : null}
      <LinkWidgetView widgets={linksOnly} />
      {entry.tags.length ? (
        <Text style={{ color: colors.mutedForeground }}>{entry.tags.map((tag) => `#${tag}`).join(' ')}</Text>
      ) : null}
      {entry.deleted ? null : (
        <View style={{ flexDirection: 'row', gap: 16 }}>
          {onReply ? (
            <Pressable onPress={onReply}>
              <Text style={{ color: colors.foreground }}>Reply</Text>
            </Pressable>
          ) : null}
          {onDelete ? (
            <Pressable onPress={onDelete}>
              <Text style={{ color: colors.destructive }}>Delete</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </Card>
  )
}
