import { Pressable, Text, View } from 'react-native'
import type { ReactNode } from 'react'
import { SymbolView, type SFSymbol } from 'expo-symbols'
import { useTheme } from '@/theme/theme'

/**
 * The centred card the web pages show for setup, signed-out and empty states:
 * an icon tile, a title, a line of help and an optional action.
 */
export function StatusCard({
  symbol,
  title,
  body,
  tone = 'default',
  children,
}: {
  symbol: SFSymbol
  title: string
  body: string
  /** `amber` for missing setup, `dashed` for an empty list. */
  tone?: 'default' | 'amber' | 'dashed'
  children?: ReactNode
}) {
  const { colors, scheme } = useTheme()
  const amber = tone === 'amber'
  const dashed = tone === 'dashed'
  return (
    <View
      style={{
        borderRadius: 24,
        borderWidth: 1,
        borderStyle: dashed ? 'dashed' : 'solid',
        borderColor: amber ? 'rgba(245, 158, 11, 0.3)' : dashed ? colors.chipBorder : colors.border,
        backgroundColor: amber
          ? scheme === 'dark'
            ? 'rgba(245, 158, 11, 0.1)'
            : 'rgba(255, 251, 235, 0.7)'
          : dashed
            ? 'transparent'
            : scheme === 'dark'
              ? 'rgba(23, 23, 23, 0.8)'
              : 'rgba(255, 255, 255, 0.8)',
        boxShadow: tone === 'default' ? '0 1px 2px rgba(0, 0, 0, 0.05)' : undefined,
        padding: 24,
      }}
    >
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 16,
          alignSelf: 'center',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: amber ? 'rgba(245, 158, 11, 0.15)' : colors.muted,
          marginBottom: 16,
        }}
      >
        <SymbolView name={symbol} size={20} tintColor={amber ? colors.amber : colors.mutedForeground} />
      </View>
      <Text style={{ color: colors.foreground, fontSize: 16, fontWeight: '600', textAlign: 'center' }}>{title}</Text>
      <Text
        style={{
          color: colors.mutedForeground,
          fontSize: 14,
          lineHeight: 22,
          textAlign: 'center',
          marginTop: 6,
          maxWidth: 320,
          alignSelf: 'center',
        }}
      >
        {body}
      </Text>
      {children}
    </View>
  )
}

/** Full-width pill button under a status card's text. */
export function StatusAction({
  label,
  symbol,
  onPress,
  disabled,
}: {
  label: string
  symbol?: SFSymbol
  onPress: () => void
  disabled?: boolean
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        height: 48,
        marginTop: 20,
        borderRadius: 24,
        flexDirection: 'row',
        gap: 8,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.foreground,
        opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      {symbol ? <SymbolView name={symbol} size={15} tintColor={colors.background} /> : null}
      <Text style={{ color: colors.background, fontSize: 16, fontWeight: '500' }}>{label}</Text>
    </Pressable>
  )
}
