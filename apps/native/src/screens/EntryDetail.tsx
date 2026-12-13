import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useRouter, type Href } from 'expo-router'
import { SymbolView } from 'expo-symbols'
import { buildThreadIndex, resolveAncestors } from '@total-recall/domain/entryThreads'
import { entrySnippet } from '@total-recall/domain/entrySnippet'
import type { EntryView } from '@total-recall/domain/types/entry'
import { useAuth } from '@/state/auth'
import { useEntries } from '@/state/entries'
import { useThings } from '@/state/things'
import { useTheme } from '@/theme/theme'
import { composeMaxWidth } from '@/theme/colors'
import { EntryCard } from '@/components/EntryCard'
import { ReplySheet } from '@/components/ReplySheet'
import { Screen, useRegularWidth } from '@/components/Screen'
import { StatusCard } from '@/components/StatusCard'
import { ThreadBranch } from '@/components/ThreadBranch'
import { ThingPicker } from '@/components/compose/ThingPicker'
import { useEntryDeletion } from '@/hooks/use-entry-deletion'

/** The web `entries/[id]` page: breadcrumbs, the focused entry with its things, and the replies below. */
export function EntryDetail({ id }: { id: string }) {
  const router = useRouter()
  const regular = useRegularWidth()
  const { colors } = useTheme()
  const { configured, signedIn } = useAuth()
  const { byId, ready, fetchEntry, loadThread, updateEntryThingIds } = useEntries()
  const { ensureThings, ready: thingsReady } = useThings()
  const confirmAndDelete = useEntryDeletion()
  const [pageReady, setPageReady] = useState(false)
  const [missing, setMissing] = useState(false)
  const [replyingTo, setReplyingTo] = useState<EntryView | null>(null)
  const [thingIds, setThingIds] = useState<string[]>([])
  const [thingError, setThingError] = useState('')

  // Through refs so the page loads once per entry, not on every cache update these cause.
  const loaders = useRef({ fetchEntry, loadThread })
  loaders.current = { fetchEntry, loadThread }

  useEffect(() => {
    if (!ready || !signedIn) return
    let cancelled = false
    setPageReady(false)
    setMissing(false)
    void loaders.current.fetchEntry(id).then(async (found) => {
      if (!found) {
        if (!cancelled) {
          setMissing(true)
          setPageReady(true)
        }
        return
      }
      await loaders.current.loadThread(found.rootId)
      if (!cancelled) setPageReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [id, ready, signedIn])

  useEffect(() => {
    if (thingsReady) void ensureThings().catch(() => {})
  }, [ensureThings, thingsReady])

  const threads = useMemo(() => buildThreadIndex(Object.values(byId)), [byId])
  const entry = threads.byId.get(id)
  const ancestors = entry ? resolveAncestors(entry.ancestorIds, threads.byId) : []
  const entryThingKey = entry?.thingIds.join('\0')

  useEffect(() => {
    if (entry) setThingIds(entry.thingIds)
    // Only re-sync when the stored list itself changes, not on every cache update.
  }, [entryThingKey])

  function open(target: string) {
    router.push(`/timeline/${target}` as Href)
  }

  /** Like the web link, always lands on the timeline, however deep the breadcrumbs went. */
  function back() {
    if (router.canDismiss()) router.dismissAll()
    else router.navigate('/timeline' as Href)
  }

  async function onDelete(target: EntryView) {
    const hasReplies = Boolean(threads.childrenOf.get(target.id)?.length)
    const result = await confirmAndDelete(target, hasReplies)
    if (result === 'deleted' && target.id === id) {
      router.replace((target.parentId ? `/timeline/${target.parentId}` : '/timeline') as Href)
    }
  }

  async function onThingIds(ids: string[]) {
    if (!entry) return
    const previous = thingIds
    setThingIds(ids)
    setThingError('')
    try {
      await updateEntryThingIds(entry.id, ids)
    } catch (e) {
      setThingIds(previous)
      setThingError(e instanceof Error ? e.message : 'Could not update things.')
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <Screen backdrop="mesh" maxWidth={composeMaxWidth + 32} edges={regular ? 'end' : 'both'}>
        <View style={{ gap: 24, paddingBottom: 72 }}>
          {regular ? null : (
            <Pressable
              accessibilityRole="link"
              onPress={back}
              hitSlop={8}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', opacity: pressed ? 0.6 : 1 })}
            >
              <SymbolView name="arrow.left" size={14} tintColor={colors.mutedForeground} />
              <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>Timeline</Text>
            </Pressable>
          )}

          {!configured ? (
            <StatusCard tone="amber" symbol="key" title="Connect Firebase" body="Configure Firestore to view threads." />
          ) : !signedIn ? (
            <StatusCard symbol="lock" title="Sign in" body="Sign in with Google from the top bar to view this thread." />
          ) : !pageReady && !entry ? (
            <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>Loading…</Text>
          ) : missing || !entry ? (
            <View
              style={{
                borderRadius: 12,
                borderWidth: 1,
                borderStyle: 'dashed',
                borderColor: colors.border,
                paddingVertical: 64,
                paddingHorizontal: 16,
              }}
            >
              <Text style={{ color: colors.mutedForeground, fontSize: 14, textAlign: 'center' }}>
                This entry doesn’t exist or was deleted.
              </Text>
            </View>
          ) : (
            <>
              {ancestors.length ? (
                <View
                  accessibilityLabel="Thread breadcrumbs"
                  style={{ borderLeftWidth: 1, borderLeftColor: colors.border, paddingLeft: 16, gap: 4 }}
                >
                  {ancestors.map((ancestor) => (
                    <Pressable key={ancestor.id} accessibilityRole="link" onPress={() => open(ancestor.id)} hitSlop={{ top: 2, bottom: 2 }}>
                      {({ pressed }) => (
                        <Text
                          numberOfLines={1}
                          style={{
                            color: pressed ? colors.foreground : colors.mutedForeground,
                            fontSize: 14,
                            lineHeight: 20,
                            fontStyle: ancestor.deleted ? 'italic' : 'normal',
                          }}
                        >
                          {entrySnippet(ancestor)}
                        </Text>
                      )}
                    </Pressable>
                  ))}
                </View>
              ) : null}

              <EntryCard
                entry={entry}
                highlighted
                onReply={() => setReplyingTo(entry)}
                onDelete={() => void onDelete(entry)}
                thingsSlot={
                  entry.deleted ? undefined : (
                    <View>
                      <ThingPicker bare value={thingIds} onChange={(ids) => void onThingIds(ids)} />
                      {thingError ? (
                        <Text style={{ color: colors.destructive, fontSize: 12, marginTop: 4 }}>{thingError}</Text>
                      ) : null}
                    </View>
                  )
                }
              />

              <View style={{ marginLeft: 12 }}>
                <ThreadBranch
                  parentId={entry.id}
                  childrenOf={threads.childrenOf}
                  maxLevel={6}
                  onOpen={open}
                  onReply={setReplyingTo}
                  onDelete={(target) => void onDelete(target)}
                />
              </View>
            </>
          )}
        </View>
      </Screen>
      <ReplySheet entry={replyingTo} onClose={() => setReplyingTo(null)} onSaved={() => setReplyingTo(null)} />
    </View>
  )
}
