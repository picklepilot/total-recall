import { useEffect, useState } from 'react'
import { Modal, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { buildWidgetsFromComposeForm } from '@total-recall/domain/widgets'
import { tagsFromStrings } from '@total-recall/domain/import/tags'
import { entrySnippet } from '@total-recall/domain/entrySnippet'
import type { EntryView, LinkPreview } from '@total-recall/domain/types/entry'
import { THING_KINDS, thingKindLabel } from '@total-recall/domain/thingKinds'
import { emptyTipTapDoc } from '@total-recall/domain/tiptapBlocks'
import { createNativeApi } from '@/lib/api'
import { useAuth } from '@/state/auth'
import { useEntries } from '@/state/entries'
import { useThings } from '@/state/things'
import { useTheme } from '@/theme/theme'
import { EntryEditor } from '@/components/EntryEditor'
import { Button, Field } from '@/components/ui'

export function ComposeForm({
  parent,
  initialThingId,
  onSaved,
}: {
  parent?: EntryView | null
  initialThingId?: string | null
  onSaved?: (id: string) => void
}) {
  const insets = useSafeAreaInsets()
  const { colors } = useTheme()
  const { signedIn } = useAuth()
  const { addEntry } = useEntries()
  const { byId, things, ensureThings, ready } = useThings()
  const [json, setJson] = useState(emptyTipTapDoc())
  const [text, setText] = useState('')
  const [tags, setTags] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [preview, setPreview] = useState<LinkPreview | null>(null)
  const [stars, setStars] = useState(0)
  const [thingIds, setThingIds] = useState<string[]>(initialThingId ? [initialThingId] : [])
  const [showThings, setShowThings] = useState(false)
  const [kind, setKind] = useState('other')
  const [message, setMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [editorKey, setEditorKey] = useState(0)

  useEffect(() => {
    if (ready) void ensureThings().catch(() => {})
  }, [ensureThings, ready])

  useEffect(() => {
    if (initialThingId && !thingIds.includes(initialThingId)) {
      setThingIds((current) => [initialThingId, ...current])
    }
  }, [initialThingId, thingIds])

  useEffect(() => {
    const url = linkUrl.trim()
    if (!url || !signedIn) {
      setPreview(null)
      return
    }
    const timer = setTimeout(() => {
      void createNativeApi()
        .linkPreview(url)
        .then(setPreview)
        .catch(() => setPreview(null))
    }, 420)
    return () => clearTimeout(timer)
  }, [linkUrl, signedIn])

  async function save() {
    const hasNote = text.trim().length > 0
    const hasUrl = linkUrl.trim().length > 0
    if (!hasNote && !hasUrl) {
      setMessage('Add a note, a link, or both.')
      return
    }
    setSaving(true)
    setMessage(null)
    try {
      const id = await addEntry({
        parentId: parent?.id ?? null,
        contentJson: json,
        contentText: text,
        tags: tagsFromStrings(tags.split(/[,\n]/)),
        thingIds,
        widgets: buildWidgetsFromComposeForm({
          starRating: stars,
          link: hasUrl ? { url: linkUrl.trim(), preview } : null,
        }),
      })
      onSaved?.(id)
      if (!parent) {
        setJson(emptyTipTapDoc())
        setText('')
        setTags('')
        setLinkUrl('')
        setPreview(null)
        setStars(0)
        setThingIds(initialThingId ? [initialThingId] : [])
        setEditorKey((value) => value + 1)
        setMessage('Saved to your log')
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save entry.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <View style={{ gap: 12 }}>
      {parent ? (
        <Text style={{ color: colors.mutedForeground }}>Replying to {entrySnippet(parent)}</Text>
      ) : null}
      <EntryEditor key={editorKey} onChange={({ json: nextJson, text: nextText }) => {
        setJson(nextJson)
        setText(nextText)
      }} />
      <Field label="Tags" value={tags} onChangeText={setTags} placeholder="comma separated" />
      <Field label="Link" value={linkUrl} onChangeText={setLinkUrl} placeholder="https://" keyboardType="url" />
      {preview?.title ? <Text style={{ color: colors.mutedForeground }}>{preview.title}</Text> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ color: colors.foreground }}>{stars.toFixed(1)} ★</Text>
        <Button label="−" tone="ghost" onPress={() => setStars((value) => Math.max(0, Math.round((value - 0.5) * 2) / 2))} />
        <Button label="+" tone="ghost" onPress={() => setStars((value) => Math.min(5, Math.round((value + 0.5) * 2) / 2))} />
      </View>
      <Button label={thingIds.length ? `Things (${thingIds.length})` : 'Attach a thing'} tone="ghost" onPress={() => setShowThings(true)} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {thingIds.map((id) => (
          <Pressable key={id} onPress={() => setThingIds((current) => current.filter((item) => item !== id))}>
            <Text style={{ color: colors.foreground }}>{byId[id]?.name ?? 'Thing'} ×</Text>
          </Pressable>
        ))}
      </View>
      {message ? <Text style={{ color: colors.foreground }}>{message}</Text> : null}
      <Button label={saving ? 'Saving…' : parent ? 'Reply' : 'Save'} disabled={saving || !signedIn} onPress={() => void save()} />
      <Modal visible={showThings} animationType="slide" onRequestClose={() => setShowThings(false)}>
        <View
          style={{
            flex: 1,
            backgroundColor: colors.background,
            paddingTop: insets.top + 20,
            paddingBottom: insets.bottom + 20,
            paddingLeft: insets.left + 20,
            paddingRight: insets.right + 20,
            gap: 12,
          }}
        >
          <Text style={{ color: colors.foreground, fontSize: 22, fontWeight: '600' }}>Things</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {THING_KINDS.map((item) => (
              <Pressable key={item.id} onPress={() => setKind(item.id)}>
                <Text style={{ color: kind === item.id ? colors.foreground : colors.mutedForeground }}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
          {things
            .filter((thing) => thing.kind === kind || kind === 'other')
            .map((thing) => {
              const selected = thingIds.includes(thing.id)
              return (
                <Pressable
                  key={thing.id}
                  onPress={() =>
                    setThingIds((current) =>
                      selected ? current.filter((id) => id !== thing.id) : [...current, thing.id],
                    )
                  }
                >
                  <Text style={{ color: colors.foreground, fontWeight: selected ? '700' : '400' }}>
                    {thing.name} · {thingKindLabel(thing.kind)}
                  </Text>
                </Pressable>
              )
            })}
          <Button label="Done" onPress={() => setShowThings(false)} />
        </View>
      </Modal>
    </View>
  )
}
