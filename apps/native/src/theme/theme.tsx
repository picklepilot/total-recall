import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useColorScheme } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { darkColors, lightColors, type ThemeColors } from '@/theme/colors'

const STORAGE_KEY = 'total-recall-color-scheme'

type Scheme = 'light' | 'dark'

type ThemeValue = {
  colors: ThemeColors
  scheme: Scheme
  toggle: () => void
}

const ThemeContext = createContext<ThemeValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme()
  const [stored, setStored] = useState<Scheme | 'system' | null>(null)

  useEffect(() => {
    void AsyncStorage.getItem(STORAGE_KEY).then((value) => {
      if (value === 'light' || value === 'dark' || value === 'system') setStored(value)
      else setStored('system')
    })
  }, [])

  const scheme: Scheme =
    stored === 'light' || stored === 'dark' ? stored : system === 'dark' ? 'dark' : 'light'

  const value = useMemo<ThemeValue>(
    () => ({
      colors: scheme === 'dark' ? darkColors : lightColors,
      scheme,
      toggle: () => {
        const next: Scheme = scheme === 'dark' ? 'light' : 'dark'
        setStored(next)
        void AsyncStorage.setItem(STORAGE_KEY, next)
      },
    }),
    [scheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used within ThemeProvider')
  return value
}
