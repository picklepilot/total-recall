import { useLocalSearchParams } from 'expo-router'
import { ThingDetail } from '@/screens/ThingDetail'

export default function ThingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <ThingDetail id={id} />
}
