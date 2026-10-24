import { Stack } from 'expo-router'
import { AdaptiveSplit, Screen, useRegularWidth } from '@/components/Screen'
import { EntryDetail } from '@/screens/EntryDetail'
import { TimelineList } from '@/screens/TimelineList'
import { useDetailId } from '@/lib/detailId'
import { BodyText } from '@/components/ui'

export default function TimelineLayout() {
  const regular = useRegularWidth()
  const id = useDetailId('timeline')
  if (regular) {
    return (
      <AdaptiveSplit
        list={<TimelineList selectedId={id} />}
        detail={id ? <EntryDetail id={id} /> : (
          <Screen>
            <BodyText dim>Select an entry. Folding the phone keeps this selection.</BodyText>
          </Screen>
        )}
      />
    )
  }
  return <Stack screenOptions={{ headerShown: false }} />
}
