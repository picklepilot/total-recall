import { Pressable, Text, View } from 'react-native'
import { useAuth } from '@/state/auth'
import { useTheme } from '@/theme/theme'
import { Button } from '@/components/ui'

export function AccountBar() {
  const { colors, scheme, toggle } = useTheme()
  const { configured, signedIn, user, signingIn, signInWithGoogle, logout } = useAuth()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: 14,
          backgroundColor: colors.foreground,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: colors.background, fontSize: 11, fontWeight: '700' }}>TR</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable accessibilityRole="button" onPress={toggle} style={{ padding: 8 }}>
          <Text style={{ color: colors.mutedForeground }}>{scheme === 'dark' ? 'Light' : 'Dark'}</Text>
        </Pressable>
        {signedIn ? (
          <Pressable accessibilityRole="button" onPress={() => void logout()} style={{ padding: 8 }}>
            <Text style={{ color: colors.foreground }} numberOfLines={1}>
              {user?.displayName || user?.email || 'Sign out'}
            </Text>
          </Pressable>
        ) : (
          <Button
            label={signingIn ? 'Signing in…' : 'Sign in'}
            disabled={!configured || signingIn}
            onPress={() => void signInWithGoogle().catch((error) => console.error(error))}
          />
        )}
      </View>
    </View>
  )
}

export function SignedOut({ message }: { message: string }) {
  const { colors, configured } = useAuthStatus()
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: colors, fontSize: 16 }}>{message}</Text>
      {!configured ? (
        <Text style={{ color: colors }}>Add the Firebase keys in apps/native/.env, then rebuild the development client.</Text>
      ) : null}
    </View>
  )
}

function useAuthStatus() {
  const { colors } = useTheme()
  const auth = useAuth()
  return { colors: colors.mutedForeground, configured: auth.configured, signedIn: auth.signedIn }
}
