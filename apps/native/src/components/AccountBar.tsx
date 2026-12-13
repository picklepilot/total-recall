import { ActionSheetIOS, Pressable, Text, View } from 'react-native'
import { Image } from 'expo-image'
import { SymbolView } from 'expo-symbols'
import { useAuth } from '@/state/auth'
import { useTheme } from '@/theme/theme'

/** Mirrors the web header: TR mark on the left, theme toggle and account on the right. */
export function AccountBar() {
  const { colors, scheme, toggle } = useTheme()
  const { configured, signedIn, user, signingIn, signInWithGoogle, logout } = useAuth()
  const initial = (user?.displayName || user?.email || '?').charAt(0).toUpperCase()

  function openAccountMenu() {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: user?.displayName || undefined,
        message: user?.email || undefined,
        options: ['Sign out', 'Cancel'],
        destructiveButtonIndex: 0,
        cancelButtonIndex: 1,
      },
      (index) => {
        if (index === 0) void logout()
      },
    )
  }

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <View
        accessibilityLabel="Total Recall"
        style={{
          width: 28,
          height: 28,
          borderRadius: 14,
          backgroundColor: colors.foreground,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: colors.background, fontSize: 11, fontWeight: '700', letterSpacing: -0.2 }}>TR</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={scheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          onPress={toggle}
          hitSlop={6}
          style={({ pressed }) => ({
            width: 32,
            height: 32,
            borderRadius: 16,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: pressed ? colors.muted : 'transparent',
          })}
        >
          <SymbolView name={scheme === 'dark' ? 'sun.max' : 'moon'} size={17} tintColor={colors.mutedForeground} />
        </Pressable>
        {signedIn && user ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Account menu"
            onPress={openAccountMenu}
            style={({ pressed }) => ({
              width: 32,
              height: 32,
              borderRadius: 16,
              overflow: 'hidden',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.muted,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            {user.photoURL ? (
              <Image source={{ uri: user.photoURL }} style={{ width: 32, height: 32 }} contentFit="cover" />
            ) : (
              <Text style={{ color: colors.mutedForeground, fontSize: 12, fontWeight: '600' }}>{initial}</Text>
            )}
          </Pressable>
        ) : configured ? (
          <Pressable
            accessibilityRole="button"
            disabled={signingIn}
            onPress={() => void signInWithGoogle().catch((error) => console.error(error))}
            style={({ pressed }) => ({
              height: 32,
              paddingHorizontal: 14,
              borderRadius: 16,
              justifyContent: 'center',
              backgroundColor: colors.foreground,
              opacity: signingIn ? 0.5 : pressed ? 0.85 : 1,
            })}
          >
            <Text style={{ color: colors.background, fontSize: 12, fontWeight: '600' }}>
              {signingIn ? 'Signing in…' : 'Sign in'}
            </Text>
          </Pressable>
        ) : null}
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
