import { Linking, Pressable, Text, View } from 'react-native'
import Constants from 'expo-constants'
import { Image } from 'expo-image'
import { WebView } from 'react-native-webview'
import { parseLinkEmbed } from '@total-recall/domain/linkEmbeds/index'
import type { LinkPreview } from '@total-recall/domain/types/entry'
import { useTheme } from '@/theme/theme'

const PROVIDER_NAMES: Record<string, string> = { youtube: 'YouTube', spotify: 'Spotify' }

// YouTube refuses embeds that arrive without a referrer (error 153), so the player sits in an
// iframe on a page whose origin is the app's bundle ID, which is what YouTube asks apps to send.
const EMBED_ORIGIN = `https://${Constants.expoConfig?.ios?.bundleIdentifier ?? 'com.totalrecall.app'}`

function embedHtml(src: string) {
  const escaped = src.replace(/&/g, '&amp;').replace(/"/g, '&quot;')
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:transparent}iframe{border:0;width:100%;height:100%}</style></head>
<body><iframe src="${escaped}" referrerpolicy="strict-origin-when-cross-origin"
allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe></body></html>`
}

/**
 * The web `LinkAttachment`: a framed player for YouTube and Spotify, a preview card
 * when the page had metadata, or an underlined title otherwise.
 */
export function LinkAttachment({ url, preview }: { url: string; preview: LinkPreview | null }) {
  const { colors, scheme } = useTheme()
  const embed = parseLinkEmbed(url)

  if (embed) {
    const video = embed.kind === 'video'
    return (
      <View style={{ gap: 8 }}>
        <View
          style={{
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
            overflow: 'hidden',
            backgroundColor: scheme === 'dark' ? 'rgba(0, 0, 0, 0.2)' : 'rgba(0, 0, 0, 0.03)',
            ...(video || embed.iframeHeightPx == null ? { aspectRatio: 16 / 9 } : { height: embed.iframeHeightPx }),
          }}
        >
          <WebView
            source={{ html: embedHtml(embed.embedSrc), baseUrl: EMBED_ORIGIN }}
            originWhitelist={['*']}
            allowsInlineMediaPlayback
            allowsFullscreenVideo
            scrollEnabled={false}
            style={{ backgroundColor: 'transparent' }}
            containerStyle={{ backgroundColor: 'transparent' }}
          />
        </View>
        <Text
          onPress={() => void Linking.openURL(embed.canonicalUrl)}
          style={{ color: colors.foreground, fontSize: 12, fontWeight: '500', textDecorationLine: 'underline' }}
        >
          Open on {PROVIDER_NAMES[embed.providerId] ?? embed.providerId}
        </Text>
      </View>
    )
  }

  if (preview && (preview.title || preview.description || preview.image)) {
    return (
      <Pressable
        accessibilityRole="link"
        onPress={() => void Linking.openURL(url)}
        style={({ pressed }) => ({
          flexDirection: 'row',
          gap: 14,
          padding: 14,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: scheme === 'dark' ? 'rgba(23, 23, 23, 0.6)' : 'rgba(255, 255, 255, 0.6)',
          opacity: pressed ? 0.8 : 1,
        })}
      >
        {preview.image ? (
          <Image
            source={{ uri: preview.image }}
            style={{ width: 88, height: 64, borderRadius: 6, backgroundColor: colors.muted }}
            contentFit="cover"
          />
        ) : null}
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: '500' }} numberOfLines={2}>
            {preview.title || preview.siteName || 'Link'}
          </Text>
          {preview.description ? (
            <Text style={{ color: colors.mutedForeground, fontSize: 12, lineHeight: 16 }} numberOfLines={3}>
              {preview.description}
            </Text>
          ) : null}
          <Text style={{ color: colors.mutedForeground, fontSize: 12, opacity: 0.8 }} numberOfLines={1}>
            {url}
          </Text>
        </View>
      </Pressable>
    )
  }

  return (
    <Text
      accessibilityRole="link"
      onPress={() => void Linking.openURL(url)}
      style={{ color: colors.foreground, fontSize: 14, fontWeight: '500', textDecorationLine: 'underline' }}
    >
      {preview?.title || url}
    </Text>
  )
}
