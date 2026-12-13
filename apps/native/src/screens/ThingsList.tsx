import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react'
import { ActivityIndicator, Alert, FlatList, Pressable, Text, TextInput, View } from 'react-native'
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter, type Href } from 'expo-router'
import { Image } from 'expo-image'
import { SymbolView } from 'expo-symbols'
import { DEFAULT_THING_KIND, thingKindLabel } from '@total-recall/domain/thingKinds'
import type { ThingView } from '@total-recall/domain/types/thing'
import { useAuth } from '@/state/auth'
import { useThings } from '@/state/things'
import { useTheme } from '@/theme/theme'
import { composeMaxWidth } from '@/theme/colors'
import { AccountBar } from '@/components/AccountBar'
import { MeshBackdrop } from '@/components/Glass'
import { useRegularWidth } from '@/components/Screen'
import { StatusAction, StatusCard } from '@/components/StatusCard'
import { ThingKindChips, thingKindSymbol } from '@/components/ThingKindChips'

const ACTION_WIDTH = 80
/** Horizontal speed, in points per second, that counts as a flick open or shut. */
const FLICK = 550
const SPRING = { damping: 26, stiffness: 260, mass: 0.9 }

function resist(distance: number) {
  'worklet'
  const limit = 40
  return (distance * limit) / (distance + limit)
}
const ROW_RADIUS = 24

/** The web `things` page: search, kind filter, and one card of rows that swipe left to delete. */
export function ThingsList({ selectedId }: { selectedId?: string }) {
  const router = useRouter()
  const regular = useRegularWidth()
  const insets = useSafeAreaInsets()
  const { colors } = useTheme()
  const { configured, signedIn } = useAuth()
  const { things, ready, loaded, loading, loadError, ensureThings, createThing, deleteThing } = useThings()
  const [search, setSearch] = useState('')
  const [kindFilter, setKindFilter] = useState('')
  const [composing, setComposing] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const openRow = useRef<RowHandle | null>(null)

  useEffect(() => {
    if (ready && signedIn) void ensureThings().catch(() => {})
  }, [ensureThings, ready, signedIn])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return things.filter((thing) => {
      if (kindFilter && thing.kind !== kindFilter) return false
      if (q && !thing.name.toLowerCase().includes(q)) return false
      return true
    })
  }, [kindFilter, search, things])

  function open(id: string) {
    router.push(`/things/${id}` as Href)
  }

  function confirmDelete(thing: ThingView, row: RowHandle) {
    Alert.alert('Delete this thing?', 'Entries stay, but they will no longer link to it.', [
      { text: 'Cancel', style: 'cancel', onPress: () => row.close() },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          setDeletingId(thing.id)
          setDeleteError('')
          deleteThing(thing.id)
            .catch((e: unknown) => {
              setDeleteError(e instanceof Error ? e.message : 'Could not delete that thing.')
              row.close()
            })
            .finally(() => setDeletingId(null))
        },
      },
    ])
  }

  const canUse = configured && signedIn
  const showList = canUse && !loadError && loaded && !loading && things.length > 0

  return (
    <View style={{ flex: 1 }}>
      <MeshBackdrop />
      <FlatList
        data={showList ? filtered : []}
        keyExtractor={(item) => item.id}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScrollBeginDrag={() => openRow.current?.close()}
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
          <View style={{ gap: 16, marginBottom: showList ? 16 : 20 }}>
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
                Things
              </Text>
              {canUse ? <HeaderPill symbol="plus" label="Add" onPress={() => setComposing(true)} /> : null}
            </View>
            {canUse && composing ? (
              <AddThingForm
                onCancel={() => setComposing(false)}
                onCreate={async (input) => {
                  const thing = await createThing(input)
                  setComposing(false)
                  open(thing.id)
                }}
              />
            ) : null}
            {showList ? (
              <View style={{ gap: 12, paddingHorizontal: 4 }}>
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search things"
                  placeholderTextColor={colors.mutedForeground}
                  selectionColor={colors.foreground}
                  clearButtonMode="while-editing"
                  returnKeyType="search"
                  autoCorrect={false}
                  style={{
                    height: 40,
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: colors.chipBorder,
                    backgroundColor: colors.surface,
                    paddingHorizontal: 16,
                    fontSize: 15,
                    color: colors.foreground,
                  }}
                />
                <ThingKindChips value={kindFilter} onChange={setKindFilter} allowAll />
                {deleteError ? (
                  <Text style={{ color: colors.destructive, fontSize: 14, textAlign: 'center' }}>{deleteError}</Text>
                ) : null}
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          !canUse ? (
            <Centered>
              {!configured ? (
                <StatusCard
                  tone="amber"
                  symbol="key"
                  title="Connect Firebase"
                  body="Once Firestore is configured, your things will show up here."
                />
              ) : (
                <StatusCard
                  symbol="lock"
                  title="Sign in to see your things"
                  body="Use the Sign in button above to load your inventory."
                />
              )}
            </Centered>
          ) : loadError && !loading ? (
            <View
              style={{
                borderRadius: 24,
                borderWidth: 1,
                borderColor: 'rgba(231, 0, 11, 0.3)',
                backgroundColor: 'rgba(231, 0, 11, 0.05)',
                padding: 24,
              }}
            >
              <Text style={{ color: colors.foreground, fontSize: 16, fontWeight: '600', textAlign: 'center' }}>
                Could not load things
              </Text>
              <Text style={{ color: colors.mutedForeground, fontSize: 14, lineHeight: 22, textAlign: 'center', marginTop: 6 }}>
                {loadError}
              </Text>
            </View>
          ) : !loaded || loading ? (
            <ThingsSkeleton />
          ) : !things.length ? (
            <Centered>
              <StatusCard
                tone="dashed"
                symbol="shippingbox"
                title="Nothing in your inventory yet"
                body="Books, movies, people, places, tools — add the first one."
              >
                {composing ? null : <StatusAction symbol="plus" label="Add a thing" onPress={() => setComposing(true)} />}
              </StatusCard>
            </Centered>
          ) : (
            <Text style={{ color: colors.mutedForeground, fontSize: 14, textAlign: 'center', paddingVertical: 40 }}>
              No things match.
            </Text>
          )
        }
        renderItem={({ item, index }) => {
          const first = index === 0
          const last = index === filtered.length - 1
          return (
            <View
              style={{
                borderColor: colors.chipBorder,
                borderLeftWidth: 1,
                borderRightWidth: 1,
                borderTopWidth: first ? 1 : 0,
                borderBottomWidth: 1,
                borderBottomColor: last ? colors.chipBorder : colors.divider,
                borderTopLeftRadius: first ? ROW_RADIUS : 0,
                borderTopRightRadius: first ? ROW_RADIUS : 0,
                borderBottomLeftRadius: last ? ROW_RADIUS : 0,
                borderBottomRightRadius: last ? ROW_RADIUS : 0,
                backgroundColor: colors.surface,
                overflow: 'hidden',
              }}
            >
              <SwipeThing
                thing={item}
                openRow={openRow}
                selected={selectedId === item.id}
                busy={deletingId === item.id}
                onOpen={() => open(item.id)}
                onDelete={(row) => confirmDelete(item, row)}
              />
            </View>
          )
        }}
      />
    </View>
  )
}

function Centered({ children }: { children: ReactNode }) {
  return <View style={{ flexGrow: 1, justifyContent: 'center', paddingBottom: 24 }}>{children}</View>
}

function HeaderPill({ symbol, label, onPress }: { symbol: 'plus' | 'sparkles'; label: string; onPress: () => void }) {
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
      <SymbolView name={symbol} size={14} tintColor={colors.mutedForeground} />
      <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: '500' }}>{label}</Text>
    </Pressable>
  )
}

function AddThingForm({
  onCreate,
  onCancel,
}: {
  onCreate: (input: { name: string; kind: string }) => Promise<void>
  onCancel: () => void
}) {
  const { colors } = useTheme()
  const [name, setName] = useState('')
  const [kind, setKind] = useState(DEFAULT_THING_KIND)
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<ComponentRef<typeof TextInput>>(null)

  async function submit() {
    if (adding || !name.trim()) return
    setAdding(true)
    setError('')
    try {
      await onCreate({ name, kind })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add that thing.')
      setAdding(false)
    }
  }

  return (
    <View
      style={{
        borderRadius: 24,
        borderWidth: 1,
        borderColor: colors.chipBorder,
        backgroundColor: colors.surface,
        boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
        padding: 16,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <TextInput
          ref={input}
          value={name}
          onChangeText={setName}
          autoFocus
          placeholder="Name"
          placeholderTextColor={colors.mutedForeground}
          selectionColor={colors.foreground}
          returnKeyType="done"
          submitBehavior="submit"
          onSubmitEditing={() => void submit()}
          accessibilityLabel="Name"
          style={{ flex: 1, fontSize: 18, fontWeight: '500', color: colors.foreground, paddingVertical: 2 }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel"
          onPress={onCancel}
          hitSlop={6}
          style={({ pressed }) => ({
            width: 32,
            height: 32,
            marginRight: -6,
            borderRadius: 16,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: pressed ? colors.pillOn : 'transparent',
          })}
        >
          <SymbolView name="xmark" size={13} weight="medium" tintColor={colors.mutedForeground} />
        </Pressable>
      </View>
      <ThingKindChips value={kind} onChange={setKind} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        {error ? (
          <Text style={{ flex: 1, color: colors.destructive, fontSize: 12 }}>{error}</Text>
        ) : (
          <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>Return to add</Text>
        )}
        <Pressable
          accessibilityRole="button"
          disabled={adding || !name.trim()}
          onPress={() => void submit()}
          style={({ pressed }) => ({
            height: 36,
            paddingHorizontal: 16,
            borderRadius: 18,
            justifyContent: 'center',
            backgroundColor: colors.foreground,
            opacity: adding || !name.trim() ? 0.5 : pressed ? 0.85 : 1,
          })}
        >
          <Text style={{ color: colors.background, fontSize: 14, fontWeight: '500' }}>{adding ? 'Adding…' : 'Add thing'}</Text>
        </Pressable>
      </View>
    </View>
  )
}

type RowHandle = { close: () => void }

/**
 * One row: the face slides left to show a delete button, like the web `ThingSwipeRow`.
 * Snaps open past half the button or on a flick, with a rubber band beyond either end.
 */
function SwipeThing({
  thing,
  openRow,
  selected,
  busy,
  onOpen,
  onDelete,
}: {
  thing: ThingView
  openRow: { current: RowHandle | null }
  selected: boolean
  busy: boolean
  onOpen: () => void
  onDelete: (row: RowHandle) => void
}) {
  const { colors, scheme } = useTheme()
  const offset = useSharedValue(0)
  const start = useSharedValue(0)
  const isOpen = useRef(false)
  const handle = useRef<RowHandle>({ close: () => {} }).current

  function setOpen(open: boolean) {
    isOpen.current = open
    if (open) {
      if (openRow.current && openRow.current !== handle) openRow.current.close()
      openRow.current = handle
    } else if (openRow.current === handle) {
      openRow.current = null
    }
  }

  handle.close = () => {
    offset.value = withSpring(0, SPRING)
    setOpen(false)
  }

  const pan = Gesture.Pan()
    .enabled(!busy)
    .activeOffsetX([-10, 10])
    .failOffsetY([-10, 10])
    .onBegin(() => {
      start.value = offset.value
    })
    .onUpdate((event) => {
      const raw = start.value + event.translationX
      offset.value = raw > 0 ? resist(raw) : raw < -ACTION_WIDTH ? -ACTION_WIDTH - resist(-raw - ACTION_WIDTH) : raw
    })
    .onEnd((event) => {
      const open =
        event.velocityX <= -FLICK ? true : event.velocityX >= FLICK ? false : offset.value <= -ACTION_WIDTH / 2
      offset.value = withSpring(open ? -ACTION_WIDTH : 0, SPRING)
      runOnJS(setOpen)(open)
    })

  const face = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }))
  // Hidden at rest so it can't read through the face's edge.
  const action = useAnimatedStyle(() => ({ opacity: offset.value < -0.5 ? 1 : 0 }))
  const progress = useDerivedValue(() => Math.min(1, -offset.value / ACTION_WIDTH))

  return (
    <View>
      <Animated.View style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, width: ACTION_WIDTH }, action]}>
        <DeleteAction progress={progress} busy={busy} label={`Delete ${thing.name}`} onPress={() => onDelete(handle)} />
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={face}>
          <Pressable
            accessibilityRole="link"
            accessibilityHint="Swipe left to delete"
            accessibilityActions={[{ name: 'delete', label: `Delete ${thing.name}` }]}
            onAccessibilityAction={(event) => {
              if (event.nativeEvent.actionName === 'delete') onDelete(handle)
            }}
            onPress={() => {
              // A tap on an open row closes it instead of navigating.
              if (isOpen.current) handle.close()
              else onOpen()
            }}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingHorizontal: 16,
              paddingVertical: 12,
              // Solid face so the delete button never reads through the translucent card.
              backgroundColor:
                selected || pressed ? (scheme === 'dark' ? '#1d1d1d' : '#f1f0f4') : scheme === 'dark' ? '#121212' : '#fdfcff',
            })}
          >
            {thing.imageUrl ? (
              <Image
                source={{ uri: thing.imageUrl }}
                style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: colors.muted }}
                contentFit="cover"
              />
            ) : (
              <View style={{ width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.muted }}>
                <SymbolView name={thingKindSymbol(thing.kind)} size={19} tintColor={colors.mutedForeground} />
              </View>
            )}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ color: colors.foreground, fontSize: 16, fontWeight: '500' }} numberOfLines={1}>
                {thing.name}
              </Text>
              <Text style={{ color: colors.mutedForeground, fontSize: 12, marginTop: 1 }} numberOfLines={1}>
                {thingKindLabel(thing.kind)}
                {thing.summary ? ` · ${thing.summary}` : ''}
              </Text>
            </View>
          </Pressable>
        </Animated.View>
      </GestureDetector>
    </View>
  )
}

function DeleteAction({
  progress,
  busy,
  label,
  onPress,
}: {
  progress: SharedValue<number>
  busy: boolean
  label: string
  onPress: () => void
}) {
  const { colors } = useTheme()
  const icon = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, progress.value))
    return { opacity: 0.35 + p * 0.65, transform: [{ scale: 0.6 + p * 0.4 }] }
  })
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        width: ACTION_WIDTH,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.destructive,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      {busy ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <Animated.View style={icon}>
          <SymbolView name="trash" size={20} weight="semibold" tintColor="#fff" />
        </Animated.View>
      )}
    </Pressable>
  )
}

/** Pulsing placeholder rows while the inventory loads. */
function ThingsSkeleton() {
  const { colors } = useTheme()
  const pulse = useSharedValue(1)
  useEffect(() => {
    pulse.value = withRepeat(withTiming(0.45, { duration: 900 }), -1, true)
  }, [pulse])
  const fade = useAnimatedStyle(() => ({ opacity: pulse.value }))
  return (
    <Animated.View accessibilityLabel="Loading things" style={[{ alignSelf: 'stretch' }, fade]}>
      <View style={{ height: 36, borderRadius: 999, backgroundColor: colors.divider, marginBottom: 12 }} />
      <View style={{ borderRadius: 24, borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.surface, overflow: 'hidden' }}>
        {[0, 1, 2].map((row) => (
          <View
            key={row}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingHorizontal: 16,
              paddingVertical: 14,
              borderTopWidth: row ? 1 : 0,
              borderTopColor: colors.divider,
            }}
          >
            <View style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: colors.pillOn }} />
            <View style={{ gap: 8 }}>
              <View style={{ width: 128, height: 14, borderRadius: 999, backgroundColor: colors.pillOn }} />
              <View style={{ width: 64, height: 12, borderRadius: 999, backgroundColor: colors.pillOn }} />
            </View>
          </View>
        ))}
      </View>
    </Animated.View>
  )
}
