import { Stack } from 'expo-router'
import { AdaptiveSplit, Screen, useRegularWidth } from '@/components/Screen'
import { BodyText } from '@/components/ui'
import { useDetailId } from '@/lib/detailId'
import { ThingDetail } from '@/screens/ThingDetail'
import { ThingsList } from '@/screens/ThingsList'

export default function ThingsLayout() {
  const regular = useRegularWidth()
  const id = useDetailId('things')
  if (regular) {
    return (
      <AdaptiveSplit
        list={<ThingsList />}
        detail={
          id ? (
            <ThingDetail id={id} />
          ) : (
            <Screen>
              <BodyText dim>Select a thing. The same thing stays open when the display changes size.</BodyText>
            </Screen>
          )
        }
      />
    )
  }
  return <Stack screenOptions={{ headerShown: false }} />
}
