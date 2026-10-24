import { useEffect, useState } from 'react'
import { Alert, Image, Pressable, Text, View } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import * as ImageManipulator from 'expo-image-manipulator'
import { useRouter, type Href } from 'expo-router'
import { THING_FIELD_TYPES, THING_KINDS, missingSuggestedFields, thingKindLabel, type ThingField, type ThingFieldType } from '@total-recall/domain/thingKinds'
import { formatThingDate } from '@total-recall/domain/thingDate'
import { THING_IMAGE_JPEG_QUALITY, thingImageSize } from '@total-recall/domain/thingImage'
import type { EntryView } from '@total-recall/domain/types/entry'
import { useThings } from '@/state/things'
import { useEntries } from '@/state/entries'
import { useTheme } from '@/theme/theme'
import { EntryCard } from '@/components/EntryCard'
import { Screen, useRegularWidth } from '@/components/Screen'
import { Button, Field } from '@/components/ui'

export function ThingDetail({ id }: { id: string }) {
  const router = useRouter()
  const regular = useRegularWidth()
  const { colors } = useTheme()
  const { byId, ready, coverBusyId, ensureThings, updateThing, setCover, removeCover, deleteThing } = useThings()
  const { loadEntriesForThing } = useEntries()
  const thing = byId[id]
  const [name, setName] = useState('')
  const [summary, setSummary] = useState('')
  const [kind, setKind] = useState('other')
  const [fields, setFields] = useState<ThingField[]>([])
  const [linked, setLinked] = useState<EntryView[]>([])
  const [hydrated, setHydrated] = useState<string | null>(null)
  const [newFieldType, setNewFieldType] = useState<ThingFieldType>('text')

  useEffect(() => {
    if (ready) void ensureThings().catch(() => {})
  }, [ensureThings, ready])

  useEffect(() => {
    if (!thing || hydrated === thing.id) return
    setHydrated(thing.id)
    setName(thing.name)
    setSummary(thing.summary)
    setKind(thing.kind)
    setFields(thing.fields.map((field) => ({ ...field })))
  }, [hydrated, thing])

  useEffect(() => {
    if (!ready) return
    void loadEntriesForThing(id).then(setLinked).catch(() => setLinked([]))
  }, [id, loadEntriesForThing, ready])

  useEffect(() => {
    if (!thing || hydrated !== thing.id) return
    if (
      name === thing.name &&
      summary === thing.summary &&
      kind === thing.kind &&
      JSON.stringify(fields) === JSON.stringify(thing.fields)
    ) {
      return
    }
    const timer = setTimeout(() => {
      void updateThing(thing.id, { name, kind, summary, fields }).catch(() => {})
    }, 400)
    return () => clearTimeout(timer)
  }, [fields, hydrated, kind, name, summary, thing, updateThing])

  async function pickCover() {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 })
    if (picked.canceled || !picked.assets[0]) return
    const asset = picked.assets[0]
    const size = thingImageSize(asset.width ?? 1600, asset.height ?? 1600)
    const manipulated = await ImageManipulator.manipulateAsync(asset.uri, [{ resize: size }], {
      compress: THING_IMAGE_JPEG_QUALITY,
      format: ImageManipulator.SaveFormat.JPEG,
    })
    const response = await fetch(manipulated.uri)
    const blob = await response.blob()
    await setCover(id, blob)
  }

  if (!thing) {
    return (
      <Screen edges={regular ? 'end' : 'both'}>
        <Text style={{ color: colors.mutedForeground }}>{ready ? 'That thing is gone.' : 'Loading…'}</Text>
      </Screen>
    )
  }

  const suggestions = missingSuggestedFields(kind, fields)

  return (
    <Screen maxWidth={760} edges={regular ? 'end' : 'both'}>
      <Pressable onPress={() => router.back()}>
        <Text style={{ color: colors.mutedForeground }}>Back</Text>
      </Pressable>
      {thing.imageUrl ? (
        <Image source={{ uri: thing.imageUrl }} style={{ width: '100%', height: 220, borderRadius: 16 }} />
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label={coverBusyId === id ? 'Working…' : 'Cover photo'} tone="ghost" onPress={() => void pickCover()} />
        {thing.imagePath ? <Button label="Remove photo" tone="ghost" onPress={() => void removeCover(id)} /> : null}
      </View>
      <Field label="Name" value={name} onChangeText={setName} />
      <Field label="Summary" value={summary} onChangeText={setSummary} multiline />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {THING_KINDS.map((item) => (
          <Pressable key={item.id} onPress={() => setKind(item.id)}>
            <Text style={{ color: kind === item.id ? colors.foreground : colors.mutedForeground }}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      {fields.map((field, index) => (
        <View key={field.id} style={{ gap: 4 }}>
          <Field
            label={`${field.label} (${field.type})`}
            value={field.value}
            placeholder={field.type === 'date' ? 'YYYY-MM-DD' : undefined}
            keyboardType={field.type === 'number' ? 'numeric' : field.type === 'url' ? 'url' : 'default'}
            onChangeText={(value) =>
              setFields((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, value } : item)))
            }
          />
          {field.type === 'date' && formatThingDate(field.value) !== field.value.trim() ? (
            <Text style={{ color: colors.mutedForeground }}>{formatThingDate(field.value)}</Text>
          ) : null}
        </View>
      ))}
      {suggestions.length ? (
        <Button
          label="Add suggested fields"
          tone="ghost"
          onPress={() =>
            setFields((current) => [
              ...current,
              ...suggestions.map((field) => ({
                id: crypto.randomUUID(),
                label: field.label,
                type: field.type,
                value: '',
              })),
            ])
          }
        />
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {THING_FIELD_TYPES.map((type) => (
          <Pressable key={type} onPress={() => setNewFieldType(type)}>
            <Text style={{ color: newFieldType === type ? colors.foreground : colors.mutedForeground }}>{type}</Text>
          </Pressable>
        ))}
      </View>
      <Button
        label="Add field"
        tone="ghost"
        onPress={() =>
          setFields((current) => [
            ...current,
            { id: crypto.randomUUID(), label: newFieldType === 'date' ? 'Date' : 'Note', type: newFieldType, value: '' },
          ])
        }
      />
      <Text style={{ color: colors.foreground, fontWeight: '600' }}>Linked entries</Text>
      {linked.map((entry) => (
        <EntryCard key={entry.id} entry={entry} onPress={() => router.push(`/timeline/${entry.id}` as Href)} />
      ))}
      <Button
        label="Write about this"
        tone="ghost"
        onPress={() => router.push({ pathname: '/', params: { thing: id } })}
      />
      <Button
        label={`Delete ${thingKindLabel(kind)}`}
        tone="danger"
        onPress={() =>
          Alert.alert('Delete this thing?', 'Entries stay, but they will no longer link to it.', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: () =>
                void deleteThing(id).then(() => router.back()),
            },
          ])
        }
      />
    </Screen>
  )
}
