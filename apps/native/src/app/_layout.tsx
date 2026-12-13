import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { ThemeProvider } from '@/theme/theme'
import { AuthProvider } from '@/state/auth'
import { EntriesProvider } from '@/state/entries'
import { ThingsProvider } from '@/state/things'
import AppTabs from '@/components/app-tabs'

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AuthProvider>
            <EntriesProvider>
              <ThingsProvider>
                <AppTabs />
              </ThingsProvider>
            </EntriesProvider>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
