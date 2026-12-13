import { Pressable, Text, View } from 'react-native'
import type { SFSymbol } from 'expo-symbols'
import { THING_KINDS } from '@total-recall/domain/thingKinds'
import { useTheme } from '@/theme/theme'

/** SF Symbol for a kind, matching the web `ThingKindGlyph` icons. */
export function thingKindSymbol(kind: string): SFSymbol {
  switch (kind) {
    case 'book':
      return 'book'
    case 'movie':
      return 'film'
    case 'person':
      return 'person'
    case 'place':
      return 'mappin.and.ellipse'
    case 'tool':
      return 'wrench.adjustable'
    case 'vehicle':
      return 'car'
    default:
      return 'shippingbox'
  }
}

/** The web `ThingKindChips`: one pill per kind, the chosen one filled. */
export function ThingKindChips({
  value,
  onChange,
  allowAll = false,
  disabled = false,
  labelPrefix,
}: {
  value: string
  onChange: (id: string) => void
  /** Adds an "All" chip with an empty id, for the inventory filter. */
  allowAll?: boolean
  disabled?: boolean
  /** Spoken before each label, e.g. "Create as". */
  labelPrefix?: string
}) {
  const { colors } = useTheme()
  const options = [...(allowAll ? [{ id: '', label: 'All' }] : []), ...THING_KINDS]
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Kind" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {options.map((option) => {
        const on = value === option.id
        return (
          <Pressable
            key={option.id || 'all'}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={labelPrefix ? `${labelPrefix} ${option.label}` : option.label}
            disabled={disabled}
            onPress={() => onChange(option.id)}
            style={({ pressed }) => ({
              height: 32,
              paddingHorizontal: 12,
              borderRadius: 16,
              justifyContent: 'center',
              backgroundColor: on ? colors.foreground : colors.pillOn,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            })}
          >
            <Text style={{ color: on ? colors.background : colors.mutedForeground, fontSize: 14, fontWeight: '500' }}>
              {option.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
