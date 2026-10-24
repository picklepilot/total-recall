import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { Image } from 'expo-image'
import { SymbolView } from 'expo-symbols'
import { thingKindLabel } from '@total-recall/domain/thingKinds'
import { useThings } from '@/state/things'
import { useTheme } from '@/theme/theme'
import { Chip } from '@/components/compose/Chip'
import { ThingKindChips, thingKindSymbol } from '@/components/ThingKindChips'

/**
 * Type to find a thing, or create one by picking its kind — the web `ThingPicker`,
 * with the suggestions inline under the row instead of in a floating panel.
 */
export function ThingPicker({
  value,
  onChange,
  bare = false,
}: {
  value: string[]
  onChange: (ids: string[]) => void
  /** No side padding, for use inside a card that already has it. */
  bare?: boolean
}) {
  const { colors } = useTheme()
  const { byId, things, createThing, readLastKind } = useThings()
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('other')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const input = useRef<ComponentRef<typeof TextInput>>(null)
  const q = query.trim()

  // Once on mount: `readLastKind` is recreated with the things context value.
  useEffect(() => {
    void readLastKind().then(setKind)
  }, [])

  const matches = useMemo(() => {
    const needle = q.toLowerCase()
    if (!needle) return []
    return things
      .filter((thing) => !value.includes(thing.id) && thing.name.toLowerCase().includes(needle))
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .slice(0, 6)
  }, [q, things, value])

  function select(id: string) {
    if (!value.includes(id)) onChange([...value, id])
    setQuery('')
    setError(null)
  }

  async function create(nextKind: string) {
    if (!q || creating) return
    setKind(nextKind)
    setCreating(true)
    setError(null)
    try {
      const thing = await createThing({ name: q, kind: nextKind })
      onChange([...value, thing.id])
      setQuery('')
      input.current?.focus()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create that thing.')
    } finally {
      setCreating(false)
    }
  }

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: bare ? 0 : 20, paddingVertical: bare ? 0 : 6 }}>
        <SymbolView name="shippingbox" size={15} tintColor={colors.mutedForeground} style={{ marginTop: 14.5 }} />
        <View style={{ flex: 1, minHeight: 44, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingVertical: 6 }}>
          {value.map((id) => {
            const thing = byId[id]
            return (
              <Chip
                key={id}
                label={thing?.name ?? 'Thing'}
                detail={thingKindLabel(thing?.kind ?? 'other')}
                onRemove={() => onChange(value.filter((item) => item !== id))}
              />
            )
          })}
          <TextInput
            ref={input}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => (matches[0] ? select(matches[0].id) : void create(kind))}
            submitBehavior="submit"
            returnKeyType="done"
            autoCorrect={false}
            accessibilityLabel="Things"
            placeholder={value.length ? 'Add another' : 'Add a thing'}
            placeholderTextColor={colors.mutedForeground}
            selectionColor={colors.foreground}
            style={{ flexGrow: 1, minWidth: 110, minHeight: 28, fontSize: 16, color: colors.foreground, paddingVertical: 0 }}
          />
        </View>
      </View>
      {error ? (
        <Text style={{ color: colors.destructive, fontSize: 12, paddingHorizontal: bare ? 0 : 20, paddingBottom: 8 }}>{error}</Text>
      ) : null}
      {q ? (
        <View
          style={{
            marginHorizontal: bare ? 0 : 12,
            marginTop: bare ? 4 : 0,
            marginBottom: bare ? 4 : 12,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: colors.wellBorder,
            backgroundColor: colors.well,
            overflow: 'hidden',
          }}
        >
          {matches.map((thing) => (
            <Pressable
              key={thing.id}
              onPress={() => select(thing.id)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                paddingHorizontal: 12,
                paddingVertical: 8,
                backgroundColor: pressed ? colors.pillOn : 'transparent',
              })}
            >
              {thing.imageUrl ? (
                <Image source={{ uri: thing.imageUrl }} style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: colors.muted }} contentFit="cover" />
              ) : (
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: colors.muted,
                  }}
                >
                  <SymbolView name={thingKindSymbol(thing.kind)} size={15} tintColor={colors.mutedForeground} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: '500' }} numberOfLines={1}>
                  {thing.name}
                </Text>
                <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>{thingKindLabel(thing.kind)}</Text>
              </View>
            </Pressable>
          ))}
          <View
            style={{
              paddingHorizontal: 12,
              paddingVertical: 10,
              borderTopWidth: matches.length ? 1 : 0,
              borderTopColor: colors.divider,
              gap: 8,
            }}
          >
            <Text style={{ color: colors.foreground, fontSize: 14 }} numberOfLines={1}>
              <Text style={{ color: colors.mutedForeground }}>Create </Text>“{q}”
            </Text>
            <ThingKindChips value={kind} disabled={creating} labelPrefix="Create as" onChange={(id) => void create(id)} />
            {creating ? <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>Creating…</Text> : null}
          </View>
        </View>
      ) : null}
    </View>
  )
}
