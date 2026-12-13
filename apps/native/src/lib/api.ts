import { createApiClient, type ApiClient } from '@total-recall/api-client'
import { getFirebase } from '@/lib/firebase'

export function apiBaseUrl() {
  return (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000').replace(/\/$/, '')
}

export function createNativeApi(): ApiClient {
  return createApiClient({
    baseUrl: apiBaseUrl(),
    getIdToken: async () => {
      const { auth } = getFirebase()
      if (!auth?.currentUser) return null
      return auth.currentUser.getIdToken()
    },
  })
}
