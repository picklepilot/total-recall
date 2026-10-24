import { NativeTabs } from 'expo-router/native-tabs'
import { useTheme } from '@/theme/theme'

export default function AppTabs() {
  const { colors } = useTheme()
  return (
    <NativeTabs
      preferredPlacement="automatic"
      backgroundColor={colors.background}
      iconColor={colors.mutedForeground}
      labelStyle={{ color: colors.mutedForeground, selected: { color: colors.foreground } }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Add</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="square.and.pencil" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="timeline">
        <NativeTabs.Trigger.Label>Timeline</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="clock" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="things">
        <NativeTabs.Trigger.Label>Things</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="shippingbox" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="ask">
        <NativeTabs.Trigger.Label>Ask</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="sparkles" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="import">
        <NativeTabs.Trigger.Label>Import</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="square.and.arrow.down" />
      </NativeTabs.Trigger>
    </NativeTabs>
  )
}
