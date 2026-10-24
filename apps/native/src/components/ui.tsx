import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native'
import type { ReactNode } from 'react'
import { useTheme } from '@/theme/theme'

export function Title({ children }: { children: ReactNode }) {
  const { colors } = useTheme()
  return <Text style={[styles.title, { color: colors.foreground }]}>{children}</Text>
}

export function BodyText({ children, dim }: { children: ReactNode; dim?: boolean }) {
  const { colors } = useTheme()
  return (
    <Text style={{ color: dim ? colors.mutedForeground : colors.foreground, fontSize: 16, lineHeight: 22 }}>
      {children}
    </Text>
  )
}

export function Button({
  label,
  onPress,
  disabled,
  tone = 'primary',
}: {
  label: string
  onPress: () => void
  disabled?: boolean
  tone?: 'primary' | 'ghost' | 'danger'
}) {
  const { colors } = useTheme()
  const background = tone === 'primary' ? colors.foreground : 'transparent'
  const color = tone === 'primary' ? colors.background : tone === 'danger' ? colors.destructive : colors.foreground
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, { backgroundColor: background, borderColor: colors.border, opacity: disabled ? 0.5 : 1 }]}
    >
      <Text style={{ color, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  )
}

export function Field({
  label,
  value,
  onChangeText,
  multiline,
  placeholder,
  keyboardType,
}: {
  label?: string
  value: string
  onChangeText: (value: string) => void
  multiline?: boolean
  placeholder?: string
  keyboardType?: TextInputProps['keyboardType']
}) {
  const { colors } = useTheme()
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>{label}</Text> : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedForeground}
        keyboardType={keyboardType}
        style={[
          styles.input,
          {
            color: colors.foreground,
            backgroundColor: colors.muted,
            borderColor: colors.border,
            minHeight: multiline ? 96 : 44,
            textAlignVertical: multiline ? 'top' : 'center',
          },
        ]}
      />
    </View>
  )
}

export function Card({ children }: { children: ReactNode }) {
  const { colors } = useTheme()
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>{children}</View>
  )
}

const styles = StyleSheet.create({
  title: { fontSize: 28, fontWeight: '600', letterSpacing: -0.4 },
  button: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 14,
    gap: 8,
  },
})
