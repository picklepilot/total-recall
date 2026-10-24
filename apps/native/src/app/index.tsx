import { useLocalSearchParams } from 'expo-router'
import { AccountBar } from '@/components/AccountBar'
import { ComposeForm } from '@/components/ComposeForm'
import { Screen } from '@/components/Screen'
import { Title } from '@/components/ui'
import { useAuth } from '@/state/auth'
import { BodyText } from '@/components/ui'

export default function AddScreen() {
  const { signedIn } = useAuth()
  const params = useLocalSearchParams<{ thing?: string }>()
  const thing = typeof params.thing === 'string' ? params.thing : null
  return (
    <Screen>
      <AccountBar />
      <Title>Add</Title>
      {signedIn ? <ComposeForm initialThingId={thing} /> : <BodyText dim>Sign in with Google to write.</BodyText>}
    </Screen>
  )
}
