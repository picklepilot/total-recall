import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import type { ReactNode } from 'react'
import { useTheme } from '@/theme/theme'

/** Same stops as the web `.mesh-bg`. Each fades to its own color at zero alpha so the edges stay clean. */
function meshGradient(mesh: string[]) {
  const spots: [string, string][] = [
    ['8% 6%', '45%'],
    ['92% 2%', '45%'],
    ['85% 55%', '50%'],
    ['4% 70%', '45%'],
    ['50% 100%', '50%'],
  ]
  return spots
    .map(([at, stop], index) => {
      const color = mesh[index]!
      const clear = color.replace(/[\d.]+\)$/, '0)')
      return `radial-gradient(at ${at}, ${color} 0%, ${clear} ${stop})`
    })
    .join(', ')
}

/** Soft pastel wash behind a screen, matching the web layout's background. */
export function MeshBackdrop() {
  const { colors } = useTheme()
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: colors.background, experimental_backgroundImage: meshGradient(colors.mesh) },
      ]}
    />
  )
}

/** The web `.glass-panel`: a frosted card with a bright top edge and a long soft shadow. */
export function GlassPanel({
  children,
  style,
  sheet = false,
  grow = false,
}: {
  children: ReactNode
  style?: StyleProp<ViewStyle>
  /** Near-opaque variant for a panel floating over a scrim. */
  sheet?: boolean
  /** Stretch to the height of the parent, letting children grow into it. */
  grow?: boolean
}) {
  const { colors } = useTheme()
  const fill = sheet ? colors.sheet : colors.glass
  return (
    <View
      style={[
        {
          borderRadius: 24,
          borderWidth: sheet ? 0 : 1,
          backgroundColor: sheet ? colors.sheet.base : undefined,
          borderColor: colors.glass.border,
          experimental_backgroundImage: `linear-gradient(145deg, ${fill.from}, ${fill.to})`,
          boxShadow: fill.shadow,
          flexGrow: grow ? 1 : undefined,
        },
        style,
      ]}
    >
      <View style={{ borderRadius: sheet ? 24 : 23, overflow: 'hidden', flexGrow: grow ? 1 : undefined }}>{children}</View>
    </View>
  )
}

/** A row inside a glass panel, separated from the one above by a hairline. */
export function PanelRow({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme()
  return (
    <View style={[{ borderTopWidth: 1, borderTopColor: colors.divider }, style]}>
      {children}
    </View>
  )
}
