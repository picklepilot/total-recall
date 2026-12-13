import { initializeApp, getApps, type FirebaseApp } from 'firebase/app'
import {
  getAuth,
  getReactNativePersistence,
  initializeAuth,
  type Auth,
  type Persistence,
} from 'firebase/auth'
import { getFirestore, type Firestore } from 'firebase/firestore'
import { getStorage, type FirebaseStorage } from 'firebase/storage'
import AsyncStorage from '@react-native-async-storage/async-storage'

declare module 'firebase/auth' {
  export function getReactNativePersistence(storage: typeof AsyncStorage): Persistence
}

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
}

export const firebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)

let app: FirebaseApp | null = null
let auth: Auth | null = null
let db: Firestore | null = null
let storage: FirebaseStorage | null = null

export function getFirebase() {
  if (!firebaseConfigured) return { app: null, auth: null, db: null, storage: null }
  if (!getApps().length) {
    app = initializeApp({
      apiKey: firebaseConfig.apiKey,
      authDomain: firebaseConfig.authDomain,
      projectId: firebaseConfig.projectId,
      storageBucket: firebaseConfig.storageBucket || undefined,
      messagingSenderId: firebaseConfig.messagingSenderId || undefined,
      appId: firebaseConfig.appId || undefined,
    })
    auth = initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    })
    db = getFirestore(app)
    storage = firebaseConfig.storageBucket ? getStorage(app) : null
  } else {
    app = getApps()[0]!
    auth = auth ?? getAuth(app)
    db = db ?? getFirestore(app)
    storage = storage ?? (firebaseConfig.storageBucket ? getStorage(app) : null)
  }
  return { app, auth, db, storage }
}
