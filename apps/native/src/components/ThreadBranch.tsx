import { View } from 'react-native'
import { SymbolView } from 'expo-symbols'
import { countDescendants } from '@total-recall/domain/entryThreads'
import type { EntryView } from '@total-recall/domain/types/entry'
import { useTheme } from '@/theme/theme'
import { EntryCard, FooterButton } from '@/components/EntryCard'

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

/**
 * The web `EntryThreadBranch`: replies under a rule, a few levels deep, then a link onward.
 * `flush` drops the card chrome for use inside a timeline day.
 */
export function ThreadBranch({
  parentId,
  childrenOf,
  parentCreatedAt,
  level = 1,
  maxLevel = 4,
  flush = false,
  highlightId,
  onOpen,
  onReply,
  onDelete,
}: {
  parentId: string
  childrenOf: Map<string, EntryView[]>
  /** When set, replies on the same day as their parent show only the time. */
  parentCreatedAt?: Date
  level?: number
  maxLevel?: number
  flush?: boolean
  highlightId?: string
  onOpen: (id: string) => void
  onReply: (entry: EntryView) => void
  onDelete: (entry: EntryView) => void
}) {
  const { colors, scheme } = useTheme()
  const replies = childrenOf.get(parentId) ?? []
  if (!replies.length) return null
  const gap = flush ? 16 : 12
  return (
    <View
      style={{
        borderLeftWidth: 2,
        borderLeftColor: scheme === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(10, 10, 10, 0.07)',
        paddingLeft: flush ? 14 : 12,
        gap,
      }}
    >
      {replies.map((reply) => {
        const deeper = childrenOf.get(reply.id)?.length ?? 0
        return (
          <View key={reply.id} style={{ gap }}>
            <EntryCard
              entry={reply}
              flush={flush}
              nested
              highlighted={reply.id === highlightId}
              timeOnly={parentCreatedAt ? sameDay(reply.createdAt, parentCreatedAt) : false}
              onPress={() => onOpen(reply.id)}
              onReply={() => onReply(reply)}
              onDelete={() => onDelete(reply)}
            />
            {level < maxLevel ? (
              <ThreadBranch
                parentId={reply.id}
                childrenOf={childrenOf}
                parentCreatedAt={parentCreatedAt && reply.createdAt}
                level={level + 1}
                maxLevel={maxLevel}
                flush={flush}
                highlightId={highlightId}
                onOpen={onOpen}
                onReply={onReply}
                onDelete={onDelete}
              />
            ) : deeper ? (
              <View style={{ flexDirection: 'row', marginLeft: flush ? -10 : 4 }}>
                <FooterButton
                  label={`Continue this thread (${countDescendants(reply.id, childrenOf)} more)`}
                  onPress={() => onOpen(reply.id)}
                  trailing={<SymbolView name="chevron.right" size={10} weight="semibold" tintColor={colors.mutedForeground} />}
                />
              </View>
            ) : null}
          </View>
        )
      })}
    </View>
  )
}
