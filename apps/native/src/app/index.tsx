import { useMemo } from 'react'
import { Text, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { AccountBar } from '@/components/AccountBar'
import { ComposeForm } from '@/components/ComposeForm'
import { Screen } from '@/components/Screen'
import { StatusAction, StatusCard } from '@/components/StatusCard'
import { useAuth } from '@/state/auth'
import { useTheme } from '@/theme/theme'
import { composeMaxWidth } from '@/theme/colors'

export default function AddScreen() {
  const { colors } = useTheme()
  const { configured, signedIn } = useAuth()
  const params = useLocalSearchParams<{ thing?: string }>()
  const thing = typeof params.thing === 'string' && params.thing ? params.thing : null
  const today = useMemo(
    () => new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }),
    [],
  )

  return (
    <Screen backdrop="mesh" grow>
      <AccountBar />
      <View style={{ width: '100%', maxWidth: composeMaxWidth, alignSelf: 'center', flexGrow: 1, gap: 20 }}>
        <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
          <Text
            style={{
              color: colors.mutedForeground,
              fontSize: 12,
              fontWeight: '500',
              letterSpacing: 1.7,
              textTransform: 'uppercase',
            }}
          >
            {today}
          </Text>
          <Text
            accessibilityRole="header"
            style={{ color: colors.foreground, fontSize: 27, fontWeight: '600', letterSpacing: -0.6, marginTop: 8 }}
          >
            What’s the deal?
          </Text>
        </View>
        <View style={{ flexGrow: 1, justifyContent: 'center', paddingBottom: 24 }}>
          {!configured ? (
            <NotConfigured />
          ) : !signedIn ? (
            <SignInCard />
          ) : (
            <ComposeForm initialThingId={thing} onClearThing={() => router.setParams({ thing: undefined })} />
          )}
        </View>
      </View>
    </Screen>
  )
}

function SignInCard() {
  const { signingIn, signInWithGoogle } = useAuth()
  return (
    <StatusCard
      symbol="lock"
      title="Your private log"
      body="Sign in so your notes, links and ratings stay tied to your account."
    >
      <StatusAction
        label={signingIn ? 'Signing in…' : 'Continue with Google'}
        disabled={signingIn}
        onPress={() => void signInWithGoogle().catch((error) => console.error(error))}
      />
    </StatusCard>
  )
}

function NotConfigured() {
  return (
    <StatusCard
      tone="amber"
      symbol="key"
      title="Connect Firebase"
      body="Add the EXPO_PUBLIC_FIREBASE_* keys to apps/native/.env, then rebuild the development client."
    />
  )
}
