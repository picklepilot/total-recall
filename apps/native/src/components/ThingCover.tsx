import { Pressable, Text, View } from 'react-native'
import { Image } from 'expo-image'
import { SymbolView } from 'expo-symbols'
import { useTheme } from '@/theme/theme'
import { thingKindSymbol } from '@/components/ThingKindChips'

/** The web `ThingCover`: tap to add or replace the photo, with a Remove pill once there is one. */
export function ThingCover({
  name,
  kind,
  imageUrl,
  busy,
  onPick,
  onRemove,
}: {
  name: string
  kind: string
  imageUrl: string | null
  busy: boolean
  onPick: () => void
  onRemove: () => void
}) {
  const { colors, scheme } = useTheme()
  const person = kind === 'person'
  return (
    <View style={person ? { width: '100%', maxWidth: 208, alignSelf: 'center' } : { width: '100%' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={imageUrl ? `Replace photo of ${name}` : `Add a photo of ${name}`}
        disabled={busy}
        onPress={onPick}
        style={({ pressed }) => ({
          width: '100%',
          aspectRatio: person ? 1 : 4 / 3,
          maxHeight: 320,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: colors.chipBorder,
          backgroundColor: colors.surface,
          boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
          overflow: 'hidden',
          opacity: pressed ? 0.85 : 1,
        })}
      >
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <SymbolView name={thingKindSymbol(kind)} size={30} weight="light" tintColor={colors.mutedForeground} />
            <Text style={{ color: colors.mutedForeground, fontSize: 14, fontWeight: '500' }}>Add photo</Text>
          </View>
        )}
        {busy ? (
          <View
            style={{
              position: 'absolute',
              inset: 0,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: scheme === 'dark' ? 'rgba(10, 10, 10, 0.7)' : 'rgba(255, 255, 255, 0.7)',
            }}
          >
            <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: '500' }}>Saving photo…</Text>
          </View>
        ) : null}
      </Pressable>
      {imageUrl && !busy ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove photo of ${name}`}
          onPress={onRemove}
          style={({ pressed }) => ({
            position: 'absolute',
            top: 12,
            right: 12,
            height: 32,
            paddingHorizontal: 12,
            borderRadius: 16,
            justifyContent: 'center',
            backgroundColor: scheme === 'dark' ? 'rgba(10, 10, 10, 0.85)' : 'rgba(255, 255, 255, 0.85)',
            boxShadow: '0 1px 2px rgba(0, 0, 0, 0.1)',
            opacity: pressed ? 0.75 : 1,
          })}
        >
          <Text style={{ color: colors.foreground, fontSize: 12, fontWeight: '500' }}>Remove</Text>
        </Pressable>
      ) : null}
    </View>
  )
}
