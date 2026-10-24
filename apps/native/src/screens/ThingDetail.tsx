import { useEffect, useRef, useState } from 'react'
import { Alert, Pressable, Text, TextInput, View } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import * as ImageManipulator from 'expo-image-manipulator'
import { useRouter, type Href } from 'expo-router'
import { SymbolView } from 'expo-symbols'
import { missingSuggestedFields, newThingFieldId, thingKindLabel, type ThingField } from '@total-recall/domain/thingKinds'
import { THING_IMAGE_JPEG_QUALITY, thingImageSize } from '@total-recall/domain/thingImage'
import type { EntryView } from '@total-recall/domain/types/entry'
import { useAuth } from '@/state/auth'
import { useThings } from '@/state/things'
import { useEntries } from '@/state/entries'
import { useTheme } from '@/theme/theme'
import { composeMaxWidth } from '@/theme/colors'
import { EntryCard } from '@/components/EntryCard'
import { Screen, useRegularWidth } from '@/components/Screen'
import { ThingCover } from '@/components/ThingCover'
import { ThingFieldList } from '@/components/ThingFieldList'
import { ThingKindChips } from '@/components/ThingKindChips'
import { useEntryDeletion } from '@/hooks/use-entry-deletion'

type Draft = { name: string; kind: string; summary: string; fields: ThingField[] }

function Eyebrow({ children }: { children: string }) {
  const { colors } = useTheme()
  return (
    <Text style={{ color: colors.mutedForeground, fontSize: 12, fontWeight: '500', letterSpacing: 1.7, textTransform: 'uppercase' }}>
      {children}
    </Text>
  )
}

/** The web `things/[id]` page: cover, name, kind, summary, fields, then the entries that mention it. */
export function ThingDetail({ id }: { id: string }) {
  const router = useRouter()
  const regular = useRegularWidth()
  const { colors } = useTheme()
  const { configured, signedIn } = useAuth()
  const { byId, ready, loaded, coverBusyId, ensureThings, updateThing, setCover, removeCover, deleteThing } = useThings()
  const { loadEntriesForThing } = useEntries()
  const confirmAndDelete = useEntryDeletion()
  const thing = byId[id] ?? null
  const [draft, setDraft] = useState<Draft>({ name: '', kind: 'other', summary: '', fields: [] })
  const [hydratedId, setHydratedId] = useState<string | null>(null)
  const [linked, setLinked] = useState<EntryView[] | null>(null)
  const [linkedError, setLinkedError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const saveTail = useRef<Promise<void>>(Promise.resolve())
  const latest = useRef(draft)
  latest.current = draft

  useEffect(() => {
    if (ready) void ensureThings().catch(() => {})
  }, [ensureThings, ready])

  useEffect(() => {
    if (!thing || hydratedId === thing.id) return
    setHydratedId(thing.id)
    setDraft({ name: thing.name, kind: thing.kind, summary: thing.summary, fields: thing.fields.map((field) => ({ ...field })) })
  }, [hydratedId, thing])

  // Called through a ref: the loader stores what it fetches, which rebuilds the entries
  // context and the function with it, so depending on it would refetch forever.
  const loadLinked = useRef(loadEntriesForThing)
  loadLinked.current = loadEntriesForThing

  useEffect(() => {
    if (!ready) return
    let cancelled = false
    setLinked(null)
    setLinkedError('')
    loadLinked.current(id)
      .then((entries) => {
        if (!cancelled) setLinked(entries)
      })
      .catch((e: unknown) => {
        if (!cancelled) setLinkedError(e instanceof Error ? e.message : 'Could not load linked entries.')
      })
    return () => {
      cancelled = true
    }
  }, [id, ready])

  useEffect(() => () => clearTimeout(saveTimer.current), [])

  // Same cadence as the web page: kind saves at once, typing saves after a pause or on blur.
  function persistNow() {
    clearTimeout(saveTimer.current)
    saveTail.current = saveTail.current.then(async () => {
      const current = byId[id]
      const next = latest.current
      if (!current) return
      const name = next.name.trim()
      if (!name) {
        setSaveError('Give it a name.')
        return
      }
      setSaveError('')
      try {
        await updateThing(current.id, { name, kind: next.kind, summary: next.summary, fields: next.fields })
      } catch (e) {
        setSaveError(e instanceof Error ? e.message : 'Could not save.')
      }
    })
  }

  function scheduleSave() {
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(persistNow, 400)
  }

  function edit(partial: Partial<Draft>, when: 'now' | 'soon' | 'later') {
    const next = { ...latest.current, ...partial }
    latest.current = next
    setDraft(next)
    if (when === 'now') persistNow()
    else if (when === 'soon') scheduleSave()
  }

  async function pickCover() {
    setPhotoError('')
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 })
      if (picked.canceled || !picked.assets[0]) return
      const asset = picked.assets[0]
      const size = thingImageSize(asset.width ?? 1600, asset.height ?? 1600)
      const manipulated = await ImageManipulator.manipulateAsync(asset.uri, [{ resize: size }], {
        compress: THING_IMAGE_JPEG_QUALITY,
        format: ImageManipulator.SaveFormat.JPEG,
      })
      const blob = await (await fetch(manipulated.uri)).blob()
      await setCover(id, blob)
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : 'Could not save that photo.')
    }
  }

  async function onRemovePhoto() {
    setPhotoError('')
    try {
      await removeCover(id)
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : 'Could not remove that photo.')
    }
  }

  function onDelete() {
    if (deleting) return
    Alert.alert('Delete this thing?', 'Entries stay, but they will no longer link to it.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          setDeleting(true)
          deleteThing(id)
            .then(() => router.replace('/things' as Href))
            .catch((e: unknown) => {
              setSaveError(e instanceof Error ? e.message : 'Could not delete this thing.')
              setDeleting(false)
            })
        },
      },
    ])
  }

  async function onDeleteEntry(entry: EntryView) {
    const result = await confirmAndDelete(entry, entry.replyCount > 0)
    if (result) setLinked((current) => current?.filter((item) => item.id !== entry.id) ?? current)
  }

  function back() {
    if (router.canDismiss()) router.dismissAll()
    else router.navigate('/things' as Href)
  }

  const suggestions = missingSuggestedFields(draft.kind, draft.fields)
  const signedInOk = configured && signedIn
  const loadingThing = signedInOk && !thing && (!ready || !loaded)

  return (
    <Screen backdrop="mesh" maxWidth={composeMaxWidth + 32} edges={regular ? 'end' : 'both'}>
      <View style={{ paddingBottom: 72 }}>
        {regular ? null : (
          <Pressable
            accessibilityRole="link"
            onPress={back}
            hitSlop={8}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              alignSelf: 'flex-start',
              marginBottom: 20,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <SymbolView name="arrow.left" size={14} tintColor={colors.mutedForeground} />
            <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>Things</Text>
          </Pressable>
        )}

        {loadingThing ? (
          <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>Loading…</Text>
        ) : !signedInOk || !thing ? (
          <View
            style={{
              borderRadius: 24,
              borderWidth: 1,
              borderStyle: 'dashed',
              borderColor: colors.chipBorder,
              paddingVertical: 64,
              paddingHorizontal: 24,
            }}
          >
            <Text style={{ color: colors.mutedForeground, fontSize: 14, textAlign: 'center' }}>
              {signedIn ? 'This thing doesn’t exist or was deleted.' : 'Sign in to view this thing.'}
            </Text>
          </View>
        ) : (
          <>
            <ThingCover
              name={draft.name || thing.name}
              kind={draft.kind}
              imageUrl={thing.imageUrl}
              busy={coverBusyId === thing.id}
              onPick={() => void pickCover()}
              onRemove={() => void onRemovePhoto()}
            />
            {photoError ? <Text style={{ color: colors.destructive, fontSize: 14, marginTop: 8 }}>{photoError}</Text> : null}

            <TextInput
              value={draft.name}
              onChangeText={(name) => edit({ name }, 'later')}
              onBlur={persistNow}
              placeholder="Name"
              placeholderTextColor={colors.mutedForeground}
              selectionColor={colors.foreground}
              returnKeyType="done"
              accessibilityLabel="Name"
              style={{
                marginTop: 20,
                color: colors.foreground,
                fontSize: 27,
                fontWeight: '600',
                letterSpacing: -0.6,
                paddingVertical: 0,
              }}
            />
            <View style={{ marginTop: 4 }}>
              <Eyebrow>{thingKindLabel(draft.kind)}</Eyebrow>
            </View>
            <View style={{ marginTop: 12 }}>
              <ThingKindChips value={draft.kind} onChange={(kind) => edit({ kind }, 'now')} />
            </View>
            {suggestions.length ? (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  edit(
                    {
                      fields: [
                        ...latest.current.fields,
                        ...suggestions.map((field) => ({ id: newThingFieldId(), label: field.label, type: field.type, value: '' })),
                      ],
                    },
                    'now',
                  )
                }
                hitSlop={6}
                style={({ pressed }) => ({ marginTop: 10, alignSelf: 'flex-start', opacity: pressed ? 0.6 : 1 })}
              >
                <Text style={{ color: colors.mutedForeground, fontSize: 14, fontWeight: '500' }}>
                  Add {suggestions.map((field) => field.label).join(', ')}
                </Text>
              </Pressable>
            ) : null}

            <View style={{ marginTop: 24, gap: 8 }}>
              <Eyebrow>Summary</Eyebrow>
              <TextInput
                value={draft.summary}
                onChangeText={(summary) => edit({ summary }, 'later')}
                onBlur={persistNow}
                multiline
                scrollEnabled={false}
                placeholder="A short line about it"
                placeholderTextColor={colors.mutedForeground}
                selectionColor={colors.foreground}
                accessibilityLabel="Summary"
                style={{ color: colors.foreground, fontSize: 15, lineHeight: 23, minHeight: 46, paddingVertical: 0 }}
              />
            </View>

            <View style={{ marginTop: 24, gap: 12 }}>
              <Eyebrow>Fields</Eyebrow>
              <ThingFieldList fields={draft.fields} onChange={(fields) => edit({ fields }, 'soon')} />
            </View>

            {saveError ? <Text style={{ color: colors.destructive, fontSize: 14, marginTop: 12 }}>{saveError}</Text> : null}

            <View style={{ marginTop: 40 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
                <Eyebrow>Entries</Eyebrow>
                <Pressable
                  accessibilityRole="link"
                  onPress={() => router.navigate({ pathname: '/', params: { thing: thing.id } })}
                  style={({ pressed }) => ({
                    height: 32,
                    paddingHorizontal: 10,
                    marginRight: -10,
                    borderRadius: 16,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    backgroundColor: pressed ? colors.pillOn : 'transparent',
                  })}
                >
                  <SymbolView name="square.and.pencil" size={13} tintColor={colors.mutedForeground} />
                  <Text style={{ color: colors.mutedForeground, fontSize: 14, fontWeight: '500' }}>Write about this</Text>
                </Pressable>
              </View>
              {linkedError ? (
                <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>{linkedError}</Text>
              ) : linked === null ? (
                <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>Loading…</Text>
              ) : !linked.length ? (
                <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>No entries linked yet.</Text>
              ) : (
                <View style={{ borderRadius: 24, borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.surface, overflow: 'hidden' }}>
                  {linked.map((entry, index) => (
                    <View
                      key={entry.id}
                      style={{ paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: index ? 1 : 0, borderTopColor: colors.divider }}
                    >
                      <EntryCard
                        entry={entry}
                        flush
                        onPress={() => router.push(`/timeline/${entry.id}` as Href)}
                        onDelete={() => void onDeleteEntry(entry)}
                      />
                    </View>
                  ))}
                </View>
              )}
            </View>

            <Pressable
              accessibilityRole="button"
              disabled={deleting}
              onPress={onDelete}
              hitSlop={8}
              style={({ pressed }) => ({ marginTop: 40, alignSelf: 'flex-start', opacity: deleting ? 0.5 : pressed ? 0.6 : 1 })}
            >
              <Text style={{ color: colors.destructive, fontSize: 14, fontWeight: '500' }}>{deleting ? 'Deleting…' : 'Delete thing'}</Text>
            </Pressable>
          </>
        )}
      </View>
    </Screen>
  )
}
