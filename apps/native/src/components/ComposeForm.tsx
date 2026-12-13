import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated'
import { SymbolView, type SFSymbol } from 'expo-symbols'
import { buildWidgetsFromComposeForm } from '@total-recall/domain/widgets'
import { tagsFromStrings } from '@total-recall/domain/import/tags'
import { entrySnippet } from '@total-recall/domain/entrySnippet'
import type { EntryView, LinkPreview } from '@total-recall/domain/types/entry'
import { emptyTipTapDoc } from '@total-recall/domain/tiptapBlocks'
import { useAuth } from '@/state/auth'
import { useEntries } from '@/state/entries'
import { useThings } from '@/state/things'
import { useTheme } from '@/theme/theme'
import { EntryEditor, type EditorController } from '@/components/EntryEditor'
import { useKeyboardVisible } from '@/hooks/use-keyboard-visible'
import { GlassPanel, PanelRow } from '@/components/Glass'
import { LinkField } from '@/components/compose/LinkField'
import { StarRatingField } from '@/components/compose/StarRatingField'
import { TagsField } from '@/components/compose/TagsField'
import { ThingPicker } from '@/components/compose/ThingPicker'

type Feedback = { type: 'ok' | 'err'; text: string }

export type ComposeController = { dismissKeyboard: () => void }

/** The web `EntryComposeForm`: one glass panel with the editor, attachments, things, tags and save. */
export function ComposeForm({
  parent,
  initialThingId,
  onClearThing,
  onClearParent,
  onSaved,
  sheet = false,
  grow = false,
  onCompactChange,
  controllerRef,
}: {
  parent?: EntryView | null
  initialThingId?: string | null
  onClearThing?: () => void
  /** Shows a close button on the "Continuing" row. */
  onClearParent?: () => void
  onSaved?: (id: string) => void
  /** Floating over a scrim: the opaque panel, and the editor takes focus. */
  sheet?: boolean
  /** Stretch to the parent's height, keeping things, tags and Save at the bottom. */
  grow?: boolean
  /** Told when the full-height composer collapses around the keyboard, so the page can too. */
  onCompactChange?: (compact: boolean) => void
  /** Lets the page dismiss the editor keyboard from outside the form. */
  controllerRef?: { current: ComposeController | null }
}) {
  const { colors } = useTheme()
  const { signedIn } = useAuth()
  const { addEntry } = useEntries()
  const { byId, ensureThings, ready } = useThings()
  const [json, setJson] = useState(emptyTipTapDoc())
  const [text, setText] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [tagDraft, setTagDraft] = useState('')
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const [preview, setPreview] = useState<LinkPreview | null>(null)
  const [starOpen, setStarOpen] = useState(false)
  const [stars, setStars] = useState(0)
  const [thingIds, setThingIds] = useState<string[]>(initialThingId ? [initialThingId] : [])
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState(false)
  const editor = useRef<EditorController | null>(null)
  const keyboardUp = useKeyboardVisible()
  // In the full-height composer the text gets the room above the keyboard while typing;
  // things and tags come back once the keyboard goes away.
  const compact = grow && editing && keyboardUp

  useEffect(() => {
    onCompactChange?.(compact)
    // Only the flag matters; the callback is a state setter on the page.
  }, [compact])

  useEffect(() => {
    if (!controllerRef) return
    controllerRef.current = { dismissKeyboard: () => editor.current?.blur() }
    return () => {
      controllerRef.current = null
    }
  }, [controllerRef])
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    if (ready) void ensureThings().catch(() => {})
  }, [ensureThings, ready])

  useEffect(() => {
    if (initialThingId) setThingIds((current) => (current.includes(initialThingId) ? current : [initialThingId, ...current]))
  }, [initialThingId])

  useEffect(() => () => clearTimeout(feedbackTimer.current), [])

  function showFeedback(next: Feedback) {
    clearTimeout(feedbackTimer.current)
    setFeedback(next)
    if (next.type === 'ok') feedbackTimer.current = setTimeout(() => setFeedback(null), 3000)
  }

  const aboutThing =
    initialThingId && thingIds.includes(initialThingId)
      ? (byId[initialThingId] ?? { id: initialThingId, name: 'this thing' })
      : null

  function dismissThing() {
    if (initialThingId) setThingIds((current) => current.filter((id) => id !== initialThingId))
    onClearThing?.()
  }

  function toggleLink() {
    if (linkOpen) {
      setLinkUrl('')
      setPreview(null)
    }
    setLinkOpen(!linkOpen)
  }

  function toggleStar() {
    if (starOpen) setStars(0)
    setStarOpen(!starOpen)
  }

  const linkTrimmed = linkUrl.trim()
  const canSave = text.trim().length > 0 || linkTrimmed.length > 0

  async function save() {
    if (!signedIn) {
      showFeedback({ type: 'err', text: 'Sign in with Google first.' })
      return
    }
    if (!canSave) {
      showFeedback({ type: 'err', text: 'Add a note, a link, or both.' })
      return
    }
    setSaving(true)
    setFeedback(null)
    try {
      const id = await addEntry({
        parentId: parent?.id ?? null,
        contentJson: json,
        contentText: text,
        tags: tagsFromStrings([...tags, tagDraft]),
        thingIds,
        widgets: buildWidgetsFromComposeForm({
          starRating: stars,
          link: linkTrimmed ? { url: linkTrimmed, preview } : null,
        }),
      })
      onSaved?.(id)
      if (!parent) {
        setJson(emptyTipTapDoc())
        setText('')
        setTags([])
        setTagDraft('')
        setLinkOpen(false)
        setLinkUrl('')
        setPreview(null)
        setStarOpen(false)
        setStars(0)
        setThingIds(initialThingId ? [initialThingId] : [])
        editor.current?.clear()
        showFeedback({ type: 'ok', text: 'Saved to your log' })
      }
    } catch (error) {
      showFeedback({ type: 'err', text: error instanceof Error ? error.message : 'Could not save entry.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <View style={grow ? { flexGrow: 1 } : undefined}>
      <GlassPanel sheet={sheet} grow={grow}>
        {parent ? (
          <ContextRow
            symbol="arrow.turn.down.right"
            label="Continuing"
            value={entrySnippet(parent)}
            onDismiss={onClearParent}
            dismissLabel="Close reply"
          />
        ) : null}
        {aboutThing ? (
          <ContextRow symbol="shippingbox" label="About" value={aboutThing.name} onDismiss={dismissThing} />
        ) : null}

        <EntryEditor
          placeholder={parent ? 'Write a reply…  Type / for formatting' : 'Write it down…  Type / for formatting'}
          autoFocus={sheet}
          grow={grow}
          controllerRef={editor}
          onFocusChange={setEditing}
          onChange={({ json: nextJson, text: nextText }) => {
            setJson(nextJson)
            setText(nextText)
          }}
        />

        {(linkOpen || starOpen) && !compact ? (
          <View style={{ gap: 10, paddingHorizontal: 12, paddingBottom: 12 }}>
            {linkOpen ? (
              <AttachmentWell symbol="link" label="Link" onRemove={toggleLink}>
                <LinkField url={linkUrl} onChangeUrl={setLinkUrl} preview={preview} onChangePreview={setPreview} />
              </AttachmentWell>
            ) : null}
            {starOpen ? (
              <AttachmentWell symbol="star" label="Rating" onRemove={toggleStar}>
                <StarRatingField value={stars} onChange={setStars} />
              </AttachmentWell>
            ) : null}
          </View>
        ) : null}

        {compact ? null : (
          <>
            <PanelRow>
              <ThingPicker value={thingIds} onChange={setThingIds} />
            </PanelRow>
            <PanelRow>
              <TagsField tags={tags} onChangeTags={setTags} draft={tagDraft} onChangeDraft={setTagDraft} />
            </PanelRow>
          </>
        )}
        <PanelRow
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingVertical: 8,
            paddingLeft: 10,
            paddingRight: 8,
          }}
        >
          <View style={{ flexDirection: 'row', gap: 4 }}>
            <TogglePill symbol="link" label="Link" on={linkOpen} onPress={toggleLink} />
            <TogglePill
              symbol={starOpen ? 'star.fill' : 'star'}
              tint={starOpen ? '#f59e0b' : undefined}
              label="Rating"
              on={starOpen}
              onPress={toggleStar}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={saving || !canSave}
            onPress={() => void save()}
            style={({ pressed }) => ({
              height: 40,
              paddingHorizontal: 20,
              borderRadius: 20,
              justifyContent: 'center',
              backgroundColor: colors.foreground,
              opacity: saving || !canSave ? 0.5 : pressed ? 0.85 : 1,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            })}
          >
            <Text style={{ color: colors.background, fontSize: 14, fontWeight: '600' }}>
              {saving ? 'Saving…' : parent ? 'Reply' : 'Save'}
            </Text>
          </Pressable>
        </PanelRow>
      </GlassPanel>

      {feedback ? (
        <Animated.View
          key={feedback.text}
          entering={FadeInDown.duration(200)}
          exiting={FadeOutDown.duration(150)}
          accessibilityLiveRegion="polite"
          // A stretched panel reaches the bottom of the screen, so the toast sits over its lower edge instead.
          style={[
            { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
            grow ? { bottom: 12, paddingHorizontal: 12 } : { top: '100%', marginTop: 14 },
          ]}
        >
          <FeedbackToast feedback={feedback} onDismiss={() => setFeedback(null)} />
        </Animated.View>
      ) : null}
    </View>
  )
}

function ContextRow({
  symbol,
  label,
  value,
  onDismiss,
  dismissLabel,
}: {
  symbol: SFSymbol
  label: string
  value: string
  onDismiss?: () => void
  dismissLabel?: string
}) {
  const { colors } = useTheme()
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        minHeight: 44,
        paddingLeft: 20,
        paddingRight: onDismiss ? 8 : 20,
        borderBottomWidth: 1,
        borderBottomColor: colors.divider,
      }}
    >
      <SymbolView name={symbol} size={14} tintColor={colors.mutedForeground} />
      <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>{label}</Text>
      <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: '500', flex: 1 }} numberOfLines={1}>
        {value}
      </Text>
      {onDismiss ? <IconButton symbol="xmark" label={dismissLabel ?? `Remove ${value}`} onPress={onDismiss} /> : null}
    </View>
  )
}

function IconButton({ symbol, label, onPress }: { symbol: SFSymbol; label: string; onPress: () => void }) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? colors.pillOn : 'transparent',
      })}
    >
      <SymbolView name={symbol} size={13} weight="medium" tintColor={colors.mutedForeground} />
    </Pressable>
  )
}

/** Inset card for an attachment, headed by a small caps label and a remove button. */
function AttachmentWell({
  symbol,
  label,
  onRemove,
  children,
}: {
  symbol: SFSymbol
  label: string
  onRemove: () => void
  children: ReactNode
}) {
  const { colors } = useTheme()
  return (
    <View
      style={{
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.wellBorder,
        backgroundColor: colors.well,
        padding: 14,
        gap: 10,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: -6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <SymbolView name={symbol} size={12} tintColor={colors.mutedForeground} />
          <Text
            style={{
              color: colors.mutedForeground,
              fontSize: 12,
              fontWeight: '500',
              letterSpacing: 0.6,
              textTransform: 'uppercase',
            }}
          >
            {label}
          </Text>
        </View>
        <IconButton symbol="xmark" label={`Remove ${label.toLowerCase()}`} onPress={onRemove} />
      </View>
      {children}
    </View>
  )
}

function TogglePill({
  symbol,
  label,
  on,
  tint,
  onPress,
}: {
  symbol: SFSymbol
  label: string
  on: boolean
  tint?: string
  onPress: () => void
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={on ? `Hide ${label.toLowerCase()} field` : `Add a ${label.toLowerCase()}`}
      onPress={onPress}
      style={({ pressed }) => ({
        height: 40,
        paddingHorizontal: 14,
        borderRadius: 20,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: on || pressed ? colors.pillOn : 'transparent',
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <SymbolView name={symbol} size={15} tintColor={tint ?? (on ? colors.foreground : colors.mutedForeground)} />
      <Text style={{ color: on ? colors.foreground : colors.mutedForeground, fontSize: 14, fontWeight: '500' }}>
        {label}
      </Text>
    </Pressable>
  )
}

function FeedbackToast({ feedback, onDismiss }: { feedback: Feedback; onDismiss: () => void }) {
  const { colors, scheme } = useTheme()
  const ok = feedback.type === 'ok'
  return (
    <View
      accessibilityRole="alert"
      style={{
        maxWidth: 384,
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 16,
        backgroundColor: ok ? colors.foreground : colors.background,
        borderWidth: ok ? 0 : 1,
        borderColor: 'rgba(231, 0, 11, 0.3)',
        boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1)',
      }}
    >
      <SymbolView
        name={ok ? 'checkmark.circle.fill' : 'exclamationmark.circle'}
        size={16}
        tintColor={ok ? (scheme === 'dark' ? '#059669' : '#34d399') : colors.destructive}
      />
      <Text style={{ flex: 1, color: ok ? colors.background : colors.destructive, fontSize: 14, fontWeight: '500' }}>
        {feedback.text}
      </Text>
      {!ok ? <IconButton symbol="xmark" label="Dismiss" onPress={onDismiss} /> : null}
    </View>
  )
}
