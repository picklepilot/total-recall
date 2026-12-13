import { useMemo, useRef, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { AccountBar } from '@/components/AccountBar'
import { ComposeForm, type ComposeController } from '@/components/ComposeForm'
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
  // While typing with the keyboard up, the heading makes way for the text.
  const [compact, setCompact] = useState(false)
  const compose = useRef<ComposeController>(null)
  const today = useMemo(
    () => new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }),
    [],
  )

  return (
    <Screen backdrop="mesh" grow avoidKeyboard>
      <AccountBar />
      <View style={{ width: '100%', maxWidth: composeMaxWidth, alignSelf: 'center', flexGrow: 1, gap: 20 }}>
        <Pressable
          accessible={false}
          onPress={() => compose.current?.dismissKeyboard()}
          onPressIn={() => compose.current?.dismissKeyboard()}
          style={{ paddingHorizontal: 16, paddingTop: 12, display: compact ? 'none' : 'flex' }}
        >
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
        </Pressable>
        <View style={{ flexGrow: 1, justifyContent: configured && signedIn ? 'flex-start' : 'center' }}>
          {!configured ? (
            <NotConfigured />
          ) : !signedIn ? (
            <SignInCard />
          ) : (
            <ComposeForm
              grow
              controllerRef={compose}
              initialThingId={thing}
              onClearThing={() => router.setParams({ thing: undefined })}
              onCompactChange={setCompact}
            />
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
