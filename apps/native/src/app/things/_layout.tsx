import { Stack } from 'expo-router'
import { AdaptiveSplit, Screen, useRegularWidth } from '@/components/Screen'
import { View } from 'react-native'
import { StatusCard } from '@/components/StatusCard'
import { useDetailId } from '@/lib/detailId'
import { ThingDetail } from '@/screens/ThingDetail'
import { ThingsList } from '@/screens/ThingsList'

export default function ThingsLayout() {
  const regular = useRegularWidth()
  const id = useDetailId('things')
  if (regular) {
    return (
      <AdaptiveSplit
        list={<ThingsList selectedId={id} />}
        detail={
          id ? (
            <ThingDetail id={id} />
          ) : (
            <Screen backdrop="mesh" edges="end" grow>
              <View style={{ flexGrow: 1, justifyContent: 'center' }}>
                <StatusCard
                  tone="dashed"
                  symbol="shippingbox"
                  title="Select a thing"
                  body="It opens here, and stays open when the display changes size."
                />
              </View>
            </Screen>
          )
        }
      />
    )
  }
  return <Stack screenOptions={{ headerShown: false }} />
}
