import { useEffect, useState } from 'react'
import { Alert, Modal, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter, type Href } from 'expo-router'
import { buildThreadIndex, resolveAncestors } from '@total-recall/domain/entryThreads'
import type { EntryView } from '@total-recall/domain/types/entry'
import { useEntries } from '@/state/entries'
import { useThings } from '@/state/things'
import { useTheme } from '@/theme/theme'
import { ComposeForm } from '@/components/ComposeForm'
import { EntryCard } from '@/components/EntryCard'
import { Screen, useRegularWidth } from '@/components/Screen'
import { Button } from '@/components/ui'

export function EntryDetail({ id }: { id: string }) {
  const router = useRouter()
  const regular = useRegularWidth()
  const insets = useSafeAreaInsets()
  const { colors } = useTheme()
  const { byId, ready, fetchEntry, loadThread, deleteEntry, updateEntryThingIds } = useEntries()
  const { things, ensureThings, ready: thingsReady } = useThings()
  const [replyTo, setReplyTo] = useState<EntryView | null>(null)
  const entry = byId[id]

  useEffect(() => {
    if (!ready) return
    void fetchEntry(id).then((view) => {
      if (view) void loadThread(view.rootId)
    })
  }, [fetchEntry, id, loadThread, ready])

  useEffect(() => {
    if (thingsReady) void ensureThings().catch(() => {})
  }, [ensureThings, thingsReady])

  if (!entry) {
    return (
      <Screen edges={regular ? 'end' : 'both'}>
        <Text style={{ color: colors.mutedForeground }}>Loading entry…</Text>
      </Screen>
    )
  }

  const index = buildThreadIndex(Object.values(byId))
  const ancestors = resolveAncestors(entry.ancestorIds, index.byId)
  const replies = index.childrenOf.get(entry.id) ?? []

  function confirmDelete(target: EntryView) {
    Alert.alert('Delete entry', 'Entries with replies stay as a deleted placeholder.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => void deleteEntry(target.id),
      },
    ])
  }

  return (
    <Screen maxWidth={760} edges={regular ? 'end' : 'both'}>
      <Pressable onPress={() => router.back()}>
        <Text style={{ color: colors.mutedForeground }}>Back</Text>
      </Pressable>
      {ancestors.map((ancestor) => (
        <Pressable key={ancestor.id} onPress={() => router.push(`/timeline/${ancestor.id}` as Href)}>
          <Text style={{ color: colors.mutedForeground }}>{ancestor.contentText || 'Earlier entry'}</Text>
        </Pressable>
      ))}
      <EntryCard entry={entry} onReply={() => setReplyTo(entry)} onDelete={() => confirmDelete(entry)} />
      <View style={{ gap: 8 }}>
        <Text style={{ color: colors.foreground, fontWeight: '600' }}>Things</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {things.map((thing) => {
            const on = entry.thingIds.includes(thing.id)
            return (
              <Pressable
                key={thing.id}
                onPress={() => {
                  const next = on
                    ? entry.thingIds.filter((item) => item !== thing.id)
                    : [...entry.thingIds, thing.id]
                  void updateEntryThingIds(entry.id, next)
                }}
              >
                <Text style={{ color: on ? colors.foreground : colors.mutedForeground }}>{thing.name}</Text>
              </Pressable>
            )
          })}
        </View>
      </View>
      {replies.map((reply) => (
        <EntryCard key={reply.id} entry={reply} onPress={() => router.push(`/timeline/${reply.id}` as Href)} onDelete={() => confirmDelete(reply)} />
      ))}
      <Modal visible={Boolean(replyTo)} animationType="slide" transparent onRequestClose={() => setReplyTo(null)}>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' }}>
          <View
            style={{
              backgroundColor: colors.background,
              borderTopLeftRadius: 16,
              borderTopRightRadius: 16,
              paddingTop: 16,
              paddingBottom: insets.bottom + 16,
              paddingLeft: insets.left + 16,
              paddingRight: insets.right + 16,
              gap: 8,
              maxHeight: '80%',
            }}
          >
            {replyTo ? <ComposeForm parent={replyTo} onSaved={() => setReplyTo(null)} /> : null}
            <Button label="Close" tone="ghost" onPress={() => setReplyTo(null)} />
          </View>
        </View>
      </Modal>
    </Screen>
  )
}
