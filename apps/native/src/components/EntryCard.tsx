import { ActionSheetIOS, Pressable, Text, View } from 'react-native'
import type { ReactNode } from 'react'
import { useRouter, type Href } from 'expo-router'
import { SymbolView } from 'expo-symbols'
import type { EntryView } from '@total-recall/domain/types/entry'
import { partitionEntryWidgets } from '@total-recall/domain/widgets'
import { useThings } from '@/state/things'
import { useTheme } from '@/theme/theme'
import { EntryBodyView, LinkWidgetView, StarRow } from '@/components/EntryBodyView'

function timeLabel(date: Date, timeOnly: boolean) {
  if (timeOnly) return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/**
 * The web `EntryCard`: time and tags on one line with an actions menu, then linked
 * things, the body and widgets, and a Reply action with room for a footer.
 */
export function EntryCard({
  entry,
  flush = false,
  nested = false,
  timeOnly = false,
  highlighted = false,
  onPress,
  onReply,
  onDelete,
  footer,
  thingsSlot,
}: {
  entry: EntryView
  /** No card chrome; the parent supplies the surface and padding. */
  flush?: boolean
  /** Tighter padding for replies inside a thread. */
  nested?: boolean
  /** Show only the time of day (the parent already shows the date). */
  timeOnly?: boolean
  /** Emphasize the entry a thread page is focused on. */
  highlighted?: boolean
  /** Opens the entry's thread. */
  onPress?: () => void
  onReply?: () => void
  onDelete?: () => void
  footer?: ReactNode
  /** Replaces the linked-thing chips, e.g. with an editable picker. */
  thingsSlot?: ReactNode
}) {
  const router = useRouter()
  const { colors, scheme } = useTheme()
  const { byId: thingsById } = useThings()
  const { withoutLink, linksOnly } = partitionEntryWidgets(entry.widgets)
  const stars = withoutLink.find((widget) => widget.type === 'starRating')
  const things = entry.thingIds.flatMap((id) => (thingsById[id] ? [thingsById[id]] : []))
  const hasText = entry.contentText.trim().length > 0
  const canDelete = Boolean(onDelete) && !entry.deleted

  function openMenu() {
    const actions: { label: string; run: () => void; destructive?: boolean }[] = []
    if (onPress) actions.push({ label: 'Open thread', run: onPress })
    if (canDelete) actions.push({ label: 'Delete', run: onDelete!, destructive: true })
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: [...actions.map((action) => action.label), 'Cancel'],
        cancelButtonIndex: actions.length,
        destructiveButtonIndex: canDelete ? actions.length - 1 : undefined,
      },
      (index) => actions[index]?.run(),
    )
  }

  return (
    <View
      style={
        flush
          ? undefined
          : {
              borderRadius: 16,
              borderWidth: 1,
              // Web: border-primary/40 with a ring-primary/15.
              borderColor: highlighted
                ? scheme === 'dark'
                  ? 'rgba(229, 229, 229, 0.4)'
                  : 'rgba(23, 23, 23, 0.4)'
                : colors.border,
              boxShadow: highlighted
                ? `0 0 0 3px ${scheme === 'dark' ? 'rgba(229, 229, 229, 0.15)' : 'rgba(23, 23, 23, 0.15)'}`
                : undefined,
              backgroundColor: colors.surface,
              paddingHorizontal: 16,
              paddingVertical: nested ? 12 : 14,
            }
      }
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8, rowGap: 2, paddingTop: 2 }}>
          <Text
            onPress={onPress}
            style={{
              color: colors.foreground,
              opacity: 0.7,
              fontSize: 12,
              fontWeight: '500',
              fontVariant: ['tabular-nums'],
            }}
          >
            {timeLabel(entry.createdAt, timeOnly)}
          </Text>
          {entry.tags.map((tag) => (
            <Text key={tag} style={{ color: colors.mutedForeground, fontSize: 12 }} numberOfLines={1}>
              #{tag}
            </Text>
          ))}
        </View>
        {onPress || canDelete ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Entry actions"
            onPress={openMenu}
            hitSlop={6}
            style={({ pressed }) => ({
              width: 32,
              height: 32,
              marginTop: -6,
              marginRight: -8,
              borderRadius: 16,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: pressed ? colors.pillOn : 'transparent',
            })}
          >
            <SymbolView name="ellipsis" size={15} tintColor={colors.mutedForeground} />
          </Pressable>
        ) : null}
      </View>

      {!entry.deleted && thingsSlot ? (
        <View style={{ marginTop: 8 }}>{thingsSlot}</View>
      ) : !entry.deleted && things.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
          {things.map((thing) => (
            <Pressable
              key={thing.id}
              onPress={() => router.push(`/things/${thing.id}` as Href)}
              style={({ pressed }) => ({
                height: 28,
                maxWidth: '100%',
                justifyContent: 'center',
                paddingHorizontal: 10,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.chipBorder,
                backgroundColor: colors.chip,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Text style={{ color: colors.foreground, opacity: 0.8, fontSize: 12, fontWeight: '500' }} numberOfLines={1}>
                {thing.name}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {entry.deleted ? (
        <Text style={{ color: colors.mutedForeground, fontSize: 14, fontStyle: 'italic', marginTop: 4 }}>
          This entry was deleted.
        </Text>
      ) : (
        <Pressable onPress={onPress} disabled={!onPress} style={{ marginTop: 4, gap: 10 }}>
          {stars?.type === 'starRating' ? <StarRow value={stars.value} /> : null}
          {hasText ? <EntryBodyView contentJson={entry.contentJson} /> : null}
          <LinkWidgetView widgets={linksOnly} />
        </Pressable>
      )}

      {(!entry.deleted && onReply) || footer ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 8, marginBottom: -4, marginLeft: -10 }}>
          {!entry.deleted && onReply ? <FooterButton symbol="arrow.turn.down.right" label="Reply" onPress={onReply} /> : null}
          {footer}
        </View>
      ) : null}
    </View>
  )
}

/** Small muted pill used along the bottom of an entry. */
export function FooterButton({
  symbol,
  label,
  onPress,
  active = false,
  trailing,
}: {
  symbol?: Parameters<typeof SymbolView>[0]['name']
  label: string
  onPress: () => void
  active?: boolean
  trailing?: ReactNode
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        height: 32,
        paddingHorizontal: 10,
        borderRadius: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: active || pressed ? colors.pillOn : 'transparent',
      })}
    >
      {symbol ? <SymbolView name={symbol} size={12} tintColor={active ? colors.foreground : colors.mutedForeground} /> : null}
      <Text style={{ color: active ? colors.foreground : colors.mutedForeground, fontSize: 12, fontWeight: '500' }}>
        {label}
      </Text>
      {trailing}
    </Pressable>
  )
}
