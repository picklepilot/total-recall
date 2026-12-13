import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ActivityIndicator, Pressable, SectionList, Text, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter, type Href } from 'expo-router'
import { SymbolView } from 'expo-symbols'
import { buildThreadIndex } from '@total-recall/domain/entryThreads'
import { groupEntriesByDay } from '@total-recall/domain/timelineDays'
import type { EntryView } from '@total-recall/domain/types/entry'
import { useAuth } from '@/state/auth'
import { useEntries } from '@/state/entries'
import { useTheme } from '@/theme/theme'
import { composeMaxWidth } from '@/theme/colors'
import { AccountBar } from '@/components/AccountBar'
import { EntryCard, FooterButton } from '@/components/EntryCard'
import { MeshBackdrop } from '@/components/Glass'
import { ReplySheet } from '@/components/ReplySheet'
import { ThreadBranch } from '@/components/ThreadBranch'
import { useEntryDeletion } from '@/hooks/use-entry-deletion'
import { useRegularWidth } from '@/components/Screen'
import { StatusAction, StatusCard } from '@/components/StatusCard'

export function TimelineList({ selectedId }: { selectedId?: string }) {
  const router = useRouter()
  const regular = useRegularWidth()
  const insets = useSafeAreaInsets()
  const { colors } = useTheme()
  const { configured, signedIn } = useAuth()
  const {
    byId,
    roots,
    ready,
    hasMoreRoots,
    timelineLoaded,
    timelineLoading,
    loadingMore,
    loadedThreads,
    threadLoading,
    ensureTimeline,
    loadMoreRoots,
    loadThread,
  } = useEntries()
  const confirmAndDelete = useEntryDeletion()
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const [replyingTo, setReplyingTo] = useState<EntryView | null>(null)

  useEffect(() => {
    if (ready && signedIn) void ensureTimeline()
  }, [ensureTimeline, ready, signedIn])

  const threads = useMemo(() => buildThreadIndex(Object.values(byId)), [byId])
  const sections = useMemo(
    () => groupEntriesByDay(roots).map((day) => ({ key: day.key, label: day.label, data: day.entries })),
    [roots],
  )

  function open(id: string) {
    router.push(`/timeline/${id}` as Href)
  }

  function toggleThread(id: string) {
    const next = new Set(expanded)
    if (next.has(id)) next.delete(id)
    else {
      next.add(id)
      void loadThread(id)
    }
    setExpanded(next)
  }

  function confirmDelete(entry: EntryView) {
    const hasReplies = entry.parentId
      ? Boolean(threads.childrenOf.get(entry.id)?.length)
      : entry.replyCount > 0
    void confirmAndDelete(entry, hasReplies)
  }

  function onReplySaved() {
    const entry = replyingTo
    if (entry) {
      setExpanded((current) => new Set(current).add(entry.rootId))
      void loadThread(entry.rootId)
    }
    setReplyingTo(null)
  }

  const loading = configured && signedIn && (!timelineLoaded || timelineLoading)
  const showList = configured && signedIn && !loading && roots.length > 0

  return (
    <View style={{ flex: 1 }}>
      <MeshBackdrop />
      <SectionList
        sections={showList ? sections : []}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        onEndReachedThreshold={0.6}
        onEndReached={() => {
          if (showList && hasMoreRoots && !loadingMore) void loadMoreRoots()
        }}
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: 12,
          paddingBottom: insets.bottom + 28,
          paddingLeft: insets.left + 16,
          paddingRight: regular ? 12 : insets.right + 16,
          width: '100%',
          maxWidth: composeMaxWidth + 32,
          alignSelf: 'center',
          flexGrow: 1,
        }}
        ListHeaderComponent={
          <View style={{ gap: 16, marginBottom: 20 }}>
            <AccountBar />
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                gap: 16,
                paddingHorizontal: regular ? 4 : 16,
                paddingTop: 12,
              }}
            >
              <Text accessibilityRole="header" style={{ color: colors.foreground, fontSize: 27, fontWeight: '600', letterSpacing: -0.6 }}>
                Timeline
              </Text>
              {configured && signedIn ? <AskPill onPress={() => router.navigate('/ask' as Href)} /> : null}
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={{ flexGrow: 1, justifyContent: loading ? 'flex-start' : 'center', paddingBottom: 24 }}>
            {!configured ? (
              <StatusCard
                tone="amber"
                symbol="key"
                title="Connect Firebase"
                body="Once Firestore is configured, your entries will show up here in real time."
              />
            ) : !signedIn ? (
              <StatusCard
                symbol="lock"
                title="Sign in to see your timeline"
                body="Use the Sign in button above to load your entries."
              />
            ) : loading ? (
              <TimelineSkeleton />
            ) : (
              <StatusCard
                tone="dashed"
                symbol="clock.arrow.circlepath"
                title="Nothing here yet"
                body="Everything you add shows up here, newest first."
              >
                <StatusAction symbol="square.and.pencil" label="Write your first entry" onPress={() => router.navigate('/')} />
              </StatusCard>
            )}
          </View>
        }
        renderSectionHeader={({ section }) => <DayPill label={section.label} />}
        renderSectionFooter={() => <View style={{ height: 24 }} />}
        renderItem={({ item: entry, index, section }) => {
          const first = index === 0
          const last = index === section.data.length - 1
          const isExpanded = expanded.has(entry.id)
          return (
            <DayRow first={first} last={last} selected={selectedId === entry.id}>
              <EntryCard
                entry={entry}
                flush
                timeOnly
                onPress={() => open(entry.id)}
                onReply={() => setReplyingTo(entry)}
                onDelete={() => confirmDelete(entry)}
                footer={
                  entry.replyCount ? (
                    <FooterButton
                      label={`${entry.replyCount} ${entry.replyCount === 1 ? 'reply' : 'replies'}`}
                      active={isExpanded}
                      onPress={() => toggleThread(entry.id)}
                      trailing={
                        threadLoading[entry.id] ? (
                          <ActivityIndicator size="small" style={{ transform: [{ scale: 0.6 }], marginHorizontal: -4 }} />
                        ) : (
                          <SymbolView
                            name={isExpanded ? 'chevron.up' : 'chevron.down'}
                            size={10}
                            weight="semibold"
                            tintColor={isExpanded ? colors.foreground : colors.mutedForeground}
                          />
                        )
                      }
                    />
                  ) : undefined
                }
              />
              {isExpanded && threadLoading[entry.id] && !loadedThreads[entry.id] ? (
                <Text style={{ color: colors.mutedForeground, fontSize: 12, marginTop: 12 }}>Loading replies…</Text>
              ) : isExpanded && loadedThreads[entry.id] ? (
                <View style={{ marginTop: 12, marginLeft: 4 }}>
                  <ThreadBranch
                    flush
                    parentId={entry.id}
                    parentCreatedAt={entry.createdAt}
                    childrenOf={threads.childrenOf}
                    onOpen={open}
                    onReply={setReplyingTo}
                    onDelete={confirmDelete}
                  />
                </View>
              ) : null}
            </DayRow>
          )
        }}
        ListFooterComponent={
          showList && hasMoreRoots ? (
            <View style={{ alignItems: 'center', paddingTop: 4 }}>
              <Pressable
                accessibilityRole="button"
                disabled={loadingMore}
                onPress={() => void loadMoreRoots()}
                style={({ pressed }) => ({
                  height: 40,
                  paddingHorizontal: 20,
                  borderRadius: 20,
                  justifyContent: 'center',
                  backgroundColor: colors.muted,
                  opacity: loadingMore ? 0.5 : pressed ? 0.8 : 1,
                })}
              >
                <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: '500' }}>
                  {loadingMore ? 'Loading…' : 'Load more'}
                </Text>
              </Pressable>
            </View>
          ) : undefined
        }
      />
      <ReplySheet entry={replyingTo} onClose={() => setReplyingTo(null)} onSaved={onReplySaved} />
    </View>
  )
}

function AskPill({ onPress }: { onPress: () => void }) {
  const { colors, scheme } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        height: 36,
        paddingHorizontal: 14,
        borderRadius: 18,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderWidth: 1,
        borderColor: colors.chipBorder,
        backgroundColor: scheme === 'dark' ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 255, 255, 0.7)',
        boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <SymbolView name="sparkles" size={14} tintColor={colors.mutedForeground} />
      <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: '500' }}>Ask</Text>
    </Pressable>
  )
}

/** Sticky day label; only the pill is opaque so the list shows around it. */
function DayPill({ label }: { label: string }) {
  const { colors, scheme } = useTheme()
  return (
    <View pointerEvents="none" style={{ flexDirection: 'row', paddingHorizontal: 4, paddingBottom: 8 }}>
      <View
        style={{
          borderRadius: 999,
          borderWidth: 1,
          borderColor: colors.chipBorder,
          backgroundColor: scheme === 'dark' ? 'rgba(10, 10, 10, 0.8)' : 'rgba(255, 255, 255, 0.85)',
          boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
          paddingHorizontal: 12,
          paddingVertical: 4,
        }}
      >
        <Text accessibilityRole="header" style={{ color: colors.foreground, fontSize: 12, fontWeight: '600', letterSpacing: -0.2 }}>
          {label}
        </Text>
      </View>
    </View>
  )
}

/** One entry in a day's card. The rows stack into a single rounded surface with hairlines between. */
function DayRow({
  first,
  last,
  selected,
  children,
}: {
  first: boolean
  last: boolean
  selected: boolean
  children: ReactNode
}) {
  const { colors } = useTheme()
  const radius = 24
  return (
    <View
      style={{
        backgroundColor: selected ? colors.pillOn : colors.surface,
        borderColor: colors.chipBorder,
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderTopWidth: 1,
        borderTopColor: first ? colors.chipBorder : colors.divider,
        borderBottomWidth: last ? 1 : 0,
        borderTopLeftRadius: first ? radius : 0,
        borderTopRightRadius: first ? radius : 0,
        borderBottomLeftRadius: last ? radius : 0,
        borderBottomRightRadius: last ? radius : 0,
        paddingHorizontal: 16,
        paddingVertical: 14,
      }}
    >
      {children}
    </View>
  )
}

/** Pulsing placeholder for a day of entries while the timeline loads. */
function TimelineSkeleton() {
  const { colors } = useTheme()
  const pulse = useSharedValue(1)
  useEffect(() => {
    pulse.value = withRepeat(withTiming(0.45, { duration: 900 }), -1, true)
  }, [pulse])
  const fade = useAnimatedStyle(() => ({ opacity: pulse.value }))
  const bar = (width: `${number}%` | number, height = 12) => (
    <View style={{ width, height, borderRadius: 999, backgroundColor: colors.pillOn }} />
  )
  return (
    <Animated.View accessibilityLabel="Loading entries" style={[{ alignSelf: 'stretch' }, fade]}>
      <View style={{ width: 80, height: 28, borderRadius: 999, backgroundColor: colors.divider, marginBottom: 8 }} />
      <View
        style={{
          borderRadius: 24,
          borderWidth: 1,
          borderColor: colors.chipBorder,
          backgroundColor: colors.surface,
          overflow: 'hidden',
        }}
      >
        {[0, 1, 2].map((row) => (
          <View
            key={row}
            style={{ gap: 10, paddingHorizontal: 16, paddingVertical: 16, borderTopWidth: row ? 1 : 0, borderTopColor: colors.divider }}
          >
            {bar(64)}
            {bar('92%', 14)}
            {bar('60%', 14)}
          </View>
        ))}
      </View>
    </Animated.View>
  )
}
