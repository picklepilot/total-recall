import { useEffect } from 'react'
import { ActivityIndicator, Alert, FlatList, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter, type Href } from 'expo-router'
import { buildThreadIndex, countDescendants } from '@total-recall/domain/entryThreads'
import { groupEntriesByDay } from '@total-recall/domain/timelineDays'
import type { EntryView } from '@total-recall/domain/types/entry'
import { useAuth } from '@/state/auth'
import { useEntries } from '@/state/entries'
import { useTheme } from '@/theme/theme'
import { AccountBar } from '@/components/AccountBar'
import { EntryCard } from '@/components/EntryCard'
import { useRegularWidth } from '@/components/Screen'

export function TimelineList({ selectedId }: { selectedId?: string }) {
  const router = useRouter()
  const regular = useRegularWidth()
  const insets = useSafeAreaInsets()
  const { colors } = useTheme()
  const { signedIn } = useAuth()
  const {
    byId,
    roots,
    ready,
    hasMoreRoots,
    timelineLoaded,
    timelineLoading,
    loadingMore,
    loadedThreads,
    ensureTimeline,
    loadMoreRoots,
    loadThread,
    deleteEntry,
  } = useEntries()

  useEffect(() => {
    if (ready && signedIn) void ensureTimeline()
  }, [ensureTimeline, ready, signedIn])

  const threads = buildThreadIndex(Object.values(byId))
  const days = groupEntriesByDay(roots)

  function open(id: string) {
    router.push(`/timeline/${id}` as Href)
  }

  function confirmDelete(entry: EntryView) {
    Alert.alert('Delete entry', 'Entries with replies stay as a deleted placeholder.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void deleteEntry(entry.id) },
    ])
  }

  const rows = days.flatMap((day) => [
    { type: 'day' as const, key: day.key, label: day.label },
    ...day.entries.map((entry) => ({ type: 'entry' as const, key: entry.id, entry })),
  ])

  return (
    <FlatList
      data={rows}
      keyExtractor={(item) => item.key}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{
        paddingTop: 16,
        paddingBottom: insets.bottom + 28,
        paddingLeft: insets.left + 16,
        paddingRight: (regular ? 12 : insets.right + 16),
        gap: 12,
      }}
      ListHeaderComponent={
        <View style={{ gap: 12, marginBottom: 8 }}>
          <AccountBar />
          <Text style={{ color: colors.foreground, fontSize: 28, fontWeight: '600' }}>Timeline</Text>
          {!signedIn ? <Text style={{ color: colors.mutedForeground }}>Sign in to see your log.</Text> : null}
          {timelineLoading ? <ActivityIndicator /> : null}
        </View>
      }
      renderItem={({ item }) => {
        if (item.type === 'day') {
          return <Text style={{ color: colors.mutedForeground, fontWeight: '600' }}>{item.label}</Text>
        }
        const entry = item.entry
        const children = threads.childrenOf.get(entry.id) ?? []
        return (
          <View style={{ gap: 8, opacity: selectedId === entry.id ? 1 : 0.96 }}>
            <EntryCard
              entry={entry}
              onPress={() => open(entry.id)}
              onReply={() => open(entry.id)}
              onDelete={() => confirmDelete(entry)}
            />
            {entry.replyCount > 0 ? (
              <Pressable onPress={() => void loadThread(entry.id)}>
                <Text style={{ color: colors.foreground }}>
                  {loadedThreads[entry.id]
                    ? `${children.length} replies`
                    : `Show ${entry.replyCount} replies`}
                </Text>
              </Pressable>
            ) : null}
            {loadedThreads[entry.id]
              ? children.map((reply) => (
                  <View key={reply.id} style={{ marginLeft: 12 }}>
                    <EntryCard entry={reply} onPress={() => open(reply.id)} onDelete={() => confirmDelete(reply)} />
                    {(threads.childrenOf.get(reply.id)?.length ?? 0) > 0 ? (
                      <Pressable onPress={() => open(reply.id)}>
                        <Text style={{ color: colors.mutedForeground }}>
                          Continue this thread ({countDescendants(reply.id, threads.childrenOf)} more)
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ))
              : null}
          </View>
        )
      }}
      ListFooterComponent={
        hasMoreRoots ? (
          <Pressable onPress={() => void loadMoreRoots()} style={{ paddingVertical: 16 }}>
            <Text style={{ color: colors.foreground }}>{loadingMore ? 'Loading…' : 'Load more'}</Text>
          </Pressable>
        ) : timelineLoaded ? (
          <Text style={{ color: colors.mutedForeground, paddingVertical: 16 }}>
            {regular ? 'Newest first' : 'That’s the log'}
          </Text>
        ) : undefined
      }
    />
  )
}
