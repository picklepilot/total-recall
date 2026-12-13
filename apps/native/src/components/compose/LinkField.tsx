import { useEffect, useState } from 'react'
import { Text, TextInput, View } from 'react-native'
import { parseLinkEmbed } from '@total-recall/domain/linkEmbeds/index'
import type { LinkPreview } from '@total-recall/domain/types/entry'
import { createNativeApi } from '@/lib/api'
import { useAuth } from '@/state/auth'
import { useTheme } from '@/theme/theme'
import { LinkAttachment } from '@/components/LinkAttachment'

/** URL input plus the fetched preview or player, as in the web `ComposeLinkField`. */
export function LinkField({
  url,
  onChangeUrl,
  preview,
  onChangePreview,
}: {
  url: string
  onChangeUrl: (url: string) => void
  preview: LinkPreview | null
  onChangePreview: (preview: LinkPreview | null) => void
}) {
  const { colors, scheme } = useTheme()
  const { signedIn } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const trimmed = url.trim()

  useEffect(() => {
    setError('')
    onChangePreview(null)
    if (!trimmed || !signedIn) {
      setLoading(false)
      return
    }
    let cancelled = false
    const timer = setTimeout(() => {
      setLoading(true)
      void createNativeApi()
        .linkPreview(trimmed)
        .then((next) => {
          if (!cancelled) onChangePreview(next)
        })
        .catch((e: unknown) => {
          if (!cancelled) setError(e instanceof Error ? e.message : 'Could not load a preview for this URL.')
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }, 420)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
    // onChangePreview is a state setter from the parent, so it is left out of the deps.
  }, [trimmed, signedIn])

  return (
    <View style={{ gap: 8 }}>
      <TextInput
        value={url}
        onChangeText={onChangeUrl}
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        textContentType="URL"
        placeholder="Paste a link"
        placeholderTextColor={colors.mutedForeground}
        selectionColor={colors.foreground}
        style={{
          height: 44,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: scheme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(10, 10, 10, 0.1)',
          backgroundColor: scheme === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.8)',
          paddingHorizontal: 12,
          fontSize: 16,
          color: colors.foreground,
        }}
      />
      {loading ? <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>Fetching preview…</Text> : null}
      {!loading && error ? <Text style={{ color: colors.destructive, fontSize: 12 }}>{error}</Text> : null}
      {trimmed && (parseLinkEmbed(trimmed) || (!loading && preview)) ? (
        <LinkAttachment url={trimmed} preview={preview} />
      ) : null}
    </View>
  )
}
