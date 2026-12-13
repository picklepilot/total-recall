import { useLocalSearchParams } from 'expo-router'
import { EntryDetail } from '@/screens/EntryDetail'

export default function TimelineEntry() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <EntryDetail id={id} />
}
