import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { onAuthStateChanged, GoogleAuthProvider, signInWithCredential, signOut, type User } from 'firebase/auth'
import { GoogleSignin } from '@react-native-google-signin/google-signin'
import { firebaseConfigured, getFirebase } from '@/lib/firebase'

type AuthValue = {
  user: User | null
  ready: boolean
  configured: boolean
  signedIn: boolean
  signingIn: boolean
  signInWithGoogle: () => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(!firebaseConfigured)
  const [signingIn, setSigningIn] = useState(false)
  const { auth } = getFirebase()

  useEffect(() => {
    GoogleSignin.configure({
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
      iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    })
    if (!auth) return
    return onAuthStateChanged(auth, (next) => {
      setUser(next)
      setReady(true)
    })
  }, [auth])

  const value = useMemo<AuthValue>(
    () => ({
      user,
      ready,
      configured: firebaseConfigured,
      signedIn: Boolean(user),
      signingIn,
      async signInWithGoogle() {
        if (!auth) throw new Error('Firebase is not configured. Add EXPO_PUBLIC_FIREBASE_* to apps/native/.env.')
        if (!process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID) {
          throw new Error('Add EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID from the Firebase Google provider.')
        }
        setSigningIn(true)
        try {
          await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true })
          const result = await GoogleSignin.signIn()
          const idToken = result.data?.idToken
          if (!idToken) throw new Error('Google did not return an ID token.')
          await signInWithCredential(auth, GoogleAuthProvider.credential(idToken))
        } finally {
          setSigningIn(false)
        }
      },
      async logout() {
        if (auth) await signOut(auth)
        try {
          await GoogleSignin.signOut()
        } catch {
          /* already signed out of Google */
        }
      },
    }),
    [auth, signingIn, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used within AuthProvider')
  return value
}
