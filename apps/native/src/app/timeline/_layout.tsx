import { Stack } from 'expo-router'
import { AdaptiveSplit, Screen, useRegularWidth } from '@/components/Screen'
import { EntryDetail } from '@/screens/EntryDetail'
import { TimelineList } from '@/screens/TimelineList'
import { useDetailId } from '@/lib/detailId'
import { View } from 'react-native'
import { StatusCard } from '@/components/StatusCard'

export default function TimelineLayout() {
  const regular = useRegularWidth()
  const id = useDetailId('timeline')
  if (regular) {
    return (
      <AdaptiveSplit
        list={<TimelineList selectedId={id} />}
        detail={id ? <EntryDetail id={id} /> : (
          <Screen backdrop="mesh" edges="end" grow>
            <View style={{ flexGrow: 1, justifyContent: 'center' }}>
              <StatusCard
                tone="dashed"
                symbol="text.bubble"
                title="Select an entry"
                body="Its thread opens here. Folding the phone keeps this selection."
              />
            </View>
          </Screen>
        )}
      />
    )
  }
  return <Stack screenOptions={{ headerShown: false }} />
}
