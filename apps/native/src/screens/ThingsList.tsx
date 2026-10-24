import { useEffect, useState } from 'react'
import { Alert, FlatList, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter, type Href } from 'expo-router'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { THING_KINDS, thingKindLabel } from '@total-recall/domain/thingKinds'
import type { ThingView } from '@total-recall/domain/types/thing'
import { useAuth } from '@/state/auth'
import { useThings } from '@/state/things'
import { useTheme } from '@/theme/theme'
import { AccountBar } from '@/components/AccountBar'
import { useRegularWidth } from '@/components/Screen'
import { Button, Field } from '@/components/ui'

function SwipeRow({ thing, onOpen, onDelete }: { thing: ThingView; onOpen: () => void; onDelete: () => void }) {
  const { colors } = useTheme()
  const translateX = useSharedValue(0)
  const gesture = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .onUpdate((event) => {
      translateX.value = Math.min(0, event.translationX)
    })
    .onEnd(() => {
      if (translateX.value < -80) runOnJS(onDelete)()
      translateX.value = withSpring(0)
    })
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: translateX.value }] }))
  return (
    <View style={{ backgroundColor: colors.destructive, borderRadius: 14, overflow: 'hidden' }}>
      <GestureDetector gesture={gesture}>
        <Animated.View style={style}>
          <Pressable
            onPress={onOpen}
            style={{ backgroundColor: colors.card, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.border }}
          >
            <Text style={{ color: colors.foreground, fontSize: 17, fontWeight: '600' }}>{thing.name}</Text>
            <Text style={{ color: colors.mutedForeground }}>{thingKindLabel(thing.kind)}</Text>
          </Pressable>
        </Animated.View>
      </GestureDetector>
    </View>
  )
}

export function ThingsList() {
  const router = useRouter()
  const regular = useRegularWidth()
  const insets = useSafeAreaInsets()
  const { colors } = useTheme()
  const { signedIn } = useAuth()
  const { things, ready, loading, loadError, ensureThings, createThing, deleteThing, readLastKind } = useThings()
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('')
  const [name, setName] = useState('')
  const [newKind, setNewKind] = useState('other')
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (ready && signedIn) void ensureThings().catch(() => {})
  }, [ensureThings, ready, signedIn])

  useEffect(() => {
    void readLastKind().then(setNewKind)
    // The stored kind is only the initial choice; later renders must not reset it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filtered = things.filter((thing) => {
    if (kind && thing.kind !== kind) return false
    if (query.trim() && !thing.name.toLowerCase().includes(query.trim().toLowerCase())) return false
    return true
  })

  function confirmDelete(thing: ThingView) {
    Alert.alert('Delete this thing?', 'Entries stay, but they will no longer link to it.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void deleteThing(thing.id) },
    ])
  }

  return (
    <FlatList
      data={filtered}
      keyExtractor={(item) => item.id}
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
          <Text style={{ color: colors.foreground, fontSize: 28, fontWeight: '600' }}>Things</Text>
          <Field value={query} onChangeText={setQuery} placeholder="Search" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Pressable onPress={() => setKind('')}>
              <Text style={{ color: kind ? colors.mutedForeground : colors.foreground }}>All</Text>
            </Pressable>
            {THING_KINDS.map((item) => (
              <Pressable key={item.id} onPress={() => setKind(item.id)}>
                <Text style={{ color: kind === item.id ? colors.foreground : colors.mutedForeground }}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
          <Field label="New thing" value={name} onChangeText={setName} placeholder="Name" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {THING_KINDS.map((item) => (
              <Pressable key={item.id} onPress={() => setNewKind(item.id)}>
                <Text style={{ color: newKind === item.id ? colors.foreground : colors.mutedForeground }}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
          <Button
            label={adding ? 'Adding…' : 'Add thing'}
            disabled={adding || !signedIn}
            onPress={() => {
              setAdding(true)
              setError('')
              void createThing({ name, kind: newKind })
                .then((thing) => {
                  setName('')
                  router.push(`/things/${thing.id}` as Href)
                })
                .catch((err) => setError(err instanceof Error ? err.message : 'Could not add that thing.'))
                .finally(() => setAdding(false))
            }}
          />
          {error ? <Text style={{ color: colors.destructive }}>{error}</Text> : null}
          {loadError ? <Text style={{ color: colors.destructive }}>{loadError}</Text> : null}
          {loading ? <Text style={{ color: colors.mutedForeground }}>Loading…</Text> : null}
        </View>
      }
      renderItem={({ item }) => (
        <SwipeRow
          thing={item}
          onOpen={() => router.push(`/things/${item.id}` as Href)}
          onDelete={() => confirmDelete(item)}
        />
      )}
    />
  )
}
