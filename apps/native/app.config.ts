import type { ExpoConfig } from 'expo/config'

const iosUrlScheme = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME || 'com.googleusercontent.apps.totalrecall'

const config: ExpoConfig = {
  name: 'Total Recall',
  slug: 'total-recall',
  version: '1.0.0',
  orientation: 'default',
  icon: './assets/images/icon.png',
  scheme: 'totalrecall',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'com.totalrecall.app',
    appleTeamId: 'T297M4H494',
    supportsTablet: true,
    requireFullScreen: false,
    icon: './assets/expo.icon',
    infoPlist: {
      NSPhotoLibraryUsageDescription: 'Total Recall uses photos you choose as covers for Things.',
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#111111',
        image: './assets/images/splash-icon.png',
        imageWidth: 76,
      },
    ],
    [
      '@react-native-google-signin/google-signin',
      { iosUrlScheme },
    ],
    'expo-image-picker',
    'expo-document-picker',
  ],
  experiments: {
    typedRoutes: true,
  },
}

export default config
