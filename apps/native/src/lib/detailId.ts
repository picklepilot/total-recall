import { useSegments } from 'expo-router'

/** Selected timeline entry or thing from the route, so it survives a fold. */
export function useDetailId(section: 'timeline' | 'things') {
  const segments = useSegments()
  const index = segments.findIndex((segment) => segment === section)
  const next = index >= 0 ? segments[index + 1] : undefined
  if (!next || next === 'index') return undefined
  return String(next)
}
