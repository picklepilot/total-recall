import { KeyboardAvoidingView, ScrollView, View, useWindowDimensions } from 'react-native'
import type { ReactNode } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { columnMaxWidth, regularWidth } from '@/theme/colors'
import { useTheme } from '@/theme/theme'
import { MeshBackdrop } from '@/components/Glass'
import { useKeyboardVisible } from '@/hooks/use-keyboard-visible'

export function useRegularWidth() {
  const { width } = useWindowDimensions()
  return width >= regularWidth
}

/** Pads scrolling content clear of the iPhone Duo rail on either edge. */
export function Screen({
  children,
  scroll = true,
  maxWidth = columnMaxWidth,
  edges = 'both',
  backdrop = 'plain',
  grow = false,
  avoidKeyboard = false,
}: {
  children: ReactNode
  scroll?: boolean
  maxWidth?: number | null
  /** Which window edges this column sits against. Split detail uses `end`. */
  edges?: 'both' | 'start' | 'end'
  /** `mesh` paints the web layout's pastel wash behind the column. */
  backdrop?: 'plain' | 'mesh'
  /** Stretch the column to at least the window height, so children can centre in it. */
  grow?: boolean
  /** Shrink the screen above the keyboard, so a `grow` column ends where the keyboard starts. */
  avoidKeyboard?: boolean
}) {
  const insets = useSafeAreaInsets()
  // Above the keyboard the home-indicator inset no longer applies.
  const keyboardUp = useKeyboardVisible() && avoidKeyboard
  const { colors } = useTheme()
  const content = (
    <View
      style={{
        paddingLeft: (edges === 'end' ? 0 : insets.left) + 16,
        paddingRight: (edges === 'start' ? 0 : insets.right) + 16,
        paddingTop: 12,
        // A stretched column ends level with the floating tab bar, which dips ~10pt into the home-indicator inset.
        paddingBottom: keyboardUp ? 12 : grow ? Math.max(12, insets.bottom - 10) : insets.bottom + 28,
        width: '100%',
        maxWidth: maxWidth ?? undefined,
        alignSelf: 'center',
        gap: 16,
        flexGrow: grow ? 1 : undefined,
      }}
    >
      {children}
    </View>
  )
  const mesh = backdrop === 'mesh'
  const wrap = (node: ReactNode) =>
    avoidKeyboard ? (
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        {node}
      </KeyboardAvoidingView>
    ) : (
      node
    )
  const background = mesh ? 'transparent' : colors.background
  const body = scroll ? (
    <ScrollView
      style={{ flex: 1, backgroundColor: background }}
      contentContainerStyle={grow ? { flexGrow: 1 } : undefined}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
    >
      {content}
    </ScrollView>
  ) : (
    <View style={{ flex: 1, backgroundColor: background }}>{content}</View>
  )
  if (!mesh) return wrap(body)
  return (
    <View style={{ flex: 1 }}>
      <MeshBackdrop />
      {wrap(body)}
    </View>
  )
}

/**
 * List beside detail when the window is wide enough for the open Duo display.
 * Expo Router's SplitView cannot sit inside NativeTabs, so this stays in the tab
 * and follows window width rather than the device model.
 */
export function AdaptiveSplit({ list, detail }: { list: ReactNode; detail: ReactNode }) {
  const { colors } = useTheme()
  const { width } = useWindowDimensions()
  const listWidth = Math.min(380, Math.round(width * 0.38))
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.background }}>
      <View style={{ width: listWidth, borderRightWidth: 1, borderRightColor: colors.border }}>
        {list}
      </View>
      <View style={{ flex: 1 }}>{detail}</View>
    </View>
  )
}
