import { Pressable, Text, View } from 'react-native'
import { SymbolView } from 'expo-symbols'
import { useTheme } from '@/theme/theme'

const STAR = 30
const FILLED = '#f59e0b'

/** Five stars in half steps, like the web control: tap the left half of a star for a half. */
export function StarRatingField({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const { colors } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View
        accessibilityRole="adjustable"
        accessibilityLabel="Star rating"
        accessibilityValue={{ min: 0, max: 5, now: value, text: `${value} of 5` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => {
          const step = event.nativeEvent.actionName === 'increment' ? 0.5 : -0.5
          onChange(Math.min(5, Math.max(0, value + step)))
        }}
        style={{ flexDirection: 'row', gap: 6 }}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const name = value >= star ? 'star.fill' : value >= star - 0.5 ? 'star.leadinghalf.filled' : 'star'
          return (
            <Pressable
              key={star}
              hitSlop={{ top: 8, bottom: 8 }}
              onPress={(event) => {
                const next = event.nativeEvent.locationX < STAR / 2 ? star - 0.5 : star
                onChange(next === value ? 0 : next)
              }}
            >
              <SymbolView
                name={name}
                size={STAR}
                tintColor={value >= star - 0.5 ? FILLED : colors.mutedForeground}
                weight="light"
              />
            </Pressable>
          )
        })}
      </View>
      <Text style={{ color: colors.mutedForeground, fontSize: 13, fontVariant: ['tabular-nums'] }}>
        {value} / 5
      </Text>
    </View>
  )
}
