import { Pressable, Text, View } from 'react-native'
import { SymbolView } from 'expo-symbols'
import { useTheme } from '@/theme/theme'

/** The small rounded token used for tags and attached things. */
export function Chip({ label, detail, onRemove }: { label: string; detail?: string; onRemove: () => void }) {
  const { colors } = useTheme()
  return (
    <View
      style={{
        height: 28,
        maxWidth: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingLeft: 10,
        paddingRight: 2,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.chipBorder,
        backgroundColor: colors.chip,
      }}
    >
      <Text style={{ color: colors.foreground, fontSize: 13, fontWeight: detail ? '500' : '400', flexShrink: 1 }} numberOfLines={1}>
        {label}
      </Text>
      {detail ? <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>{detail}</Text> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove ${label}`}
        onPress={onRemove}
        hitSlop={6}
        style={{ width: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}
      >
        <SymbolView name="xmark" size={10} weight="semibold" tintColor={colors.mutedForeground} />
      </Pressable>
    </View>
  )
}
