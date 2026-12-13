import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native'
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { SymbolView } from 'expo-symbols'
import type { ChatUiTableBlock } from '@total-recall/domain/types/chat-ui'
import { createNativeApi } from '@/lib/api'
import { useAuth } from '@/state/auth'
import { useEntries } from '@/state/entries'
import { useTheme } from '@/theme/theme'
import { composeMaxWidth } from '@/theme/colors'
import { AccountBar } from '@/components/AccountBar'
import { GlassPanel, MeshBackdrop, PanelRow } from '@/components/Glass'
import { StatusAction, StatusCard } from '@/components/StatusCard'
import { useKeyboardVisible } from '@/hooks/use-keyboard-visible'

/** The web `ask` page: an answer area that fills the column, the question panel, and the index tools. */
export function AskScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { colors } = useTheme()
  const { configured, signedIn } = useAuth()
  const { ready, checkHasEntries } = useEntries()
  const [hasEntries, setHasEntries] = useState<boolean | null>(null)
  const [prompt, setPrompt] = useState('')
  const [sessionStarted, setSessionStarted] = useState(false)
  const [streaming, setStreaming] = useState(false)
  const [sawFirstChunk, setSawFirstChunk] = useState(false)
  const [reply, setReply] = useState('')
  const [tables, setTables] = useState<ChatUiTableBlock[]>([])
  const [streamError, setStreamError] = useState('')
  const answer = useRef<ComponentRef<typeof ScrollView>>(null)
  // With the keyboard up there is only room for the question and the newest part of the answer.
  const typing = useKeyboardVisible()
  const check = useRef(checkHasEntries)
  check.current = checkHasEntries

  useEffect(() => {
    if (!ready || !signedIn) return
    void check.current().then(setHasEntries)
  }, [ready, signedIn])

  async function ask() {
    const text = prompt.trim()
    if (!text || streaming || !signedIn) return
    Keyboard.dismiss()
    setStreamError('')
    setReply('')
    setTables([])
    setSawFirstChunk(false)
    setStreaming(true)
    setSessionStarted(true)
    try {
      await createNativeApi().streamChat([{ role: 'user', content: text }], (event) => {
        if (event.ui) {
          setTables((current) => [...current, event.ui!])
          setSawFirstChunk(true)
        }
        if (event.text) {
          setReply((current) => current + event.text)
          setSawFirstChunk(true)
        }
      })
    } catch (e) {
      setStreamError(e instanceof Error ? e.message : 'Something went wrong.')
      setTables([])
      setReply('Could not complete the answer. Check that the web server is running and reachable, then try again.')
    } finally {
      setStreaming(false)
    }
  }

  const paragraphs = reply
    .trim()
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean)

  const canAsk = configured && signedIn && ready && hasEntries === true

  return (
    <View style={{ flex: 1 }}>
      <MeshBackdrop />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <View
          style={{
            flex: 1,
            width: '100%',
            maxWidth: composeMaxWidth + 32,
            alignSelf: 'center',
            paddingTop: insets.top + 12,
            paddingBottom: typing ? 12 : insets.bottom + 16,
            paddingLeft: insets.left + 16,
            paddingRight: insets.right + 16,
          }}
        >
          <AccountBar />
          <Text
            accessibilityRole="header"
            style={{
              color: colors.foreground,
              fontSize: 27,
              fontWeight: '600',
              letterSpacing: -0.6,
              paddingHorizontal: 16,
              paddingTop: 28,
              marginBottom: 20,
            }}
          >
            Ask your log
          </Text>

          {!configured ? (
            <Centered>
              <StatusCard
                tone="amber"
                symbol="key"
                title="Connect Firebase"
                body="Once Firestore is configured, your entries will be available to search."
              />
            </Centered>
          ) : !signedIn ? (
            <Centered>
              <StatusCard symbol="lock" title="Sign in to ask your log" body="Use the Sign in button above to search what you’ve written." />
            </Centered>
          ) : ready && hasEntries === false ? (
            <Centered>
              <StatusCard
                tone="dashed"
                symbol="sparkles"
                title="Nothing to search yet"
                body="Write something first so there’s a log to ask about."
              >
                <StatusAction symbol="square.and.pencil" label="Write your first entry" onPress={() => router.navigate('/')} />
              </StatusCard>
            </Centered>
          ) : !canAsk ? (
            <View style={{ borderRadius: 24, borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.surface, padding: 20 }}>
              <SkeletonLines />
            </View>
          ) : (
            <>
              <View style={{ flex: 1, minHeight: typing ? 0 : 120, overflow: 'hidden' }}>
                {!sessionStarted ? (
                  typing ? null : (
                  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 }}>
                    <View
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 16,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: colors.muted,
                        marginBottom: 16,
                      }}
                    >
                      <SymbolView name="sparkles" size={20} tintColor={colors.mutedForeground} />
                    </View>
                    <Text style={{ color: colors.foreground, fontSize: 16, fontWeight: '600' }}>Answers show up here</Text>
                    <Text
                      style={{
                        color: colors.mutedForeground,
                        fontSize: 14,
                        lineHeight: 22,
                        textAlign: 'center',
                        marginTop: 6,
                        maxWidth: 300,
                      }}
                    >
                      Ask about a link, a rating, or anything you’ve written down.
                    </Text>
                  </View>
                  )
                ) : (
                  <ScrollView
                    ref={answer}
                    onContentSizeChange={() => {
                      if (streaming) answer.current?.scrollToEnd({ animated: true })
                    }}
                    accessibilityLiveRegion={streaming ? 'polite' : 'none'}
                    style={{ flex: 1, borderRadius: 24, borderWidth: 1, borderColor: colors.chipBorder, backgroundColor: colors.surface }}
                    contentContainerStyle={{ padding: 18, gap: 16 }}
                  >
                    {streaming && !sawFirstChunk ? (
                      <View style={{ gap: 10 }}>
                        <SkeletonLines />
                        <Text style={{ color: colors.mutedForeground, fontSize: 14, paddingTop: 2 }}>Reading your log…</Text>
                      </View>
                    ) : (
                      <>
                        {tables.map((block, index) => (
                          <ChatTable key={index} block={block} />
                        ))}
                        {streaming ? (
                          <Text style={{ color: colors.foreground, fontSize: 16, lineHeight: 26 }}>
                            {reply}
                            <Caret />
                          </Text>
                        ) : (
                          paragraphs.map((paragraph, index) => (
                            <Animated.Text
                              key={index}
                              entering={FadeIn.duration(200)}
                              selectable
                              style={{ color: colors.foreground, fontSize: 16, lineHeight: 26 }}
                            >
                              {paragraph}
                            </Animated.Text>
                          ))
                        )}
                        {streamError ? <Text style={{ color: colors.destructive, fontSize: 14 }}>{streamError}</Text> : null}
                      </>
                    )}
                  </ScrollView>
                )}
              </View>

              <GlassPanel style={{ marginTop: typing && !sessionStarted ? 0 : 16 }}>
                <TextInput
                  value={prompt}
                  onChangeText={setPrompt}
                  editable={!streaming}
                  multiline
                  placeholder="What do you want to remember?"
                  placeholderTextColor={colors.mutedForeground}
                  selectionColor={colors.foreground}
                  accessibilityLabel="Your question"
                  style={{
                    height: 120,
                    paddingHorizontal: 20,
                    paddingTop: 18,
                    paddingBottom: 12,
                    fontSize: 16,
                    lineHeight: 24,
                    color: colors.foreground,
                    textAlignVertical: 'top',
                  }}
                />
                <PanelRow
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, paddingLeft: 20, paddingRight: 8 }}
                >
                  <Text style={{ flex: 1, color: colors.mutedForeground, fontSize: 12, marginRight: 8 }} numberOfLines={1}>
                    Searches everything you’ve logged
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    disabled={streaming || !prompt.trim()}
                    onPress={() => void ask()}
                    style={({ pressed }) => ({
                      height: 40,
                      paddingHorizontal: 20,
                      borderRadius: 20,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      backgroundColor: colors.foreground,
                      opacity: streaming || !prompt.trim() ? 0.5 : pressed ? 0.85 : 1,
                      transform: [{ scale: pressed ? 0.97 : 1 }],
                    })}
                  >
                    {streaming ? <ActivityIndicator size="small" color={colors.background} /> : null}
                    <Text style={{ color: colors.background, fontSize: 14, fontWeight: '600' }}>{streaming ? 'Thinking…' : 'Ask'}</Text>
                  </Pressable>
                </PanelRow>
              </GlassPanel>

              {typing ? null : <SearchIndex disabled={streaming} />}
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  )
}

function Centered({ children }: { children: React.ReactNode }) {
  return <View style={{ flex: 1, justifyContent: 'center', paddingBottom: 24 }}>{children}</View>
}

/** Blinking bar at the end of a streaming answer. */
function Caret() {
  const { colors } = useTheme()
  const on = useSharedValue(1)
  useEffect(() => {
    on.value = withRepeat(withTiming(0.2, { duration: 500 }), -1, true)
  }, [on])
  const style = useAnimatedStyle(() => ({ opacity: on.value }))
  return (
    <Animated.View
      style={[{ width: 2, height: 16, marginLeft: 2, backgroundColor: colors.foreground, transform: [{ translateY: 2 }] }, style]}
    />
  )
}

function SkeletonLines() {
  const { colors } = useTheme()
  const pulse = useSharedValue(1)
  useEffect(() => {
    pulse.value = withRepeat(withTiming(0.45, { duration: 900 }), -1, true)
  }, [pulse])
  const fade = useAnimatedStyle(() => ({ opacity: pulse.value }))
  return (
    <Animated.View style={[{ gap: 10 }, fade]}>
      {(['92%', '80%', '40%'] as const).map((width) => (
        <View key={width} style={{ width, height: 14, borderRadius: 999, backgroundColor: colors.pillOn }} />
      ))}
    </Animated.View>
  )
}

/** The web `ChatUiTable`: a titled grid in an inset well, scrolling sideways when it has many columns. */
function ChatTable({ block }: { block: ChatUiTableBlock }) {
  const { colors } = useTheme()
  const format = (value: string | number | boolean | null | undefined) => (value === null || value === undefined ? '—' : String(value))
  const cell = { minWidth: 110, flex: 1, paddingHorizontal: 14, paddingVertical: 10 } as const
  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.wellBorder, backgroundColor: colors.well, overflow: 'hidden' }}>
      {block.title ? (
        <Text
          style={{
            color: colors.foreground,
            fontSize: 14,
            fontWeight: '500',
            paddingHorizontal: 14,
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderBottomColor: colors.divider,
          }}
        >
          {block.title}
        </Text>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ flexGrow: 1 }}>
          <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.divider }}>
            {block.columns.map((column) => (
              <Text key={column.key} style={[cell, { color: colors.mutedForeground, fontSize: 12, fontWeight: '500' }]}>
                {column.label}
              </Text>
            ))}
          </View>
          {block.rows.map((row, index) => (
            <View
              key={index}
              style={{ flexDirection: 'row', borderTopWidth: index ? 1 : 0, borderTopColor: colors.divider }}
            >
              {block.columns.map((column) => (
                <Text key={column.key} style={[cell, { color: colors.foreground, fontSize: 14, lineHeight: 21 }]}>
                  {format(row[column.key])}
                </Text>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  )
}

/** The web "Search index" disclosure: refresh embeddings, optionally overwriting old vectors. */
function SearchIndex({ disabled }: { disabled: boolean }) {
  const { colors, scheme } = useTheme()
  const { signedIn } = useAuth()
  const [open, setOpen] = useState(false)
  const [force, setForce] = useState(false)
  const [reindexing, setReindexing] = useState(false)
  const [status, setStatus] = useState('')

  async function reindex() {
    if (!signedIn || reindexing) return
    setReindexing(true)
    setStatus('')
    let indexed = 0
    let skipped = 0
    let failed = 0
    let firstError = ''
    try {
      for (let round = 0; round < 80; round++) {
        const res = await createNativeApi().reindexAll(force)
        indexed += res.indexed
        skipped += res.skipped
        failed += res.failed
        if (res.firstError) firstError = res.firstError
        setStatus(`Indexed ${indexed}… (${skipped} skipped, ${failed} failed this run)`)
        if (!res.hasMore) break
      }
      const tail =
        failed > 0 && firstError
          ? ` ${firstError}`
          : failed > 0
            ? ' Turn on “Overwrite existing vectors” if old embeddings used a different model or dimension.'
            : ''
      setStatus(`Done. Indexed ${indexed} entr${indexed === 1 ? 'y' : 'ies'} (${skipped} skipped, ${failed} failed).${tail}`)
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Reindex failed.')
    } finally {
      setReindexing(false)
    }
  }

  return (
    <View
      style={{
        marginTop: 12,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: colors.chipBorder,
        backgroundColor: colors.surface,
        boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
        paddingHorizontal: 18,
        paddingBottom: open ? 16 : 0,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={{ height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
      >
        <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: '600' }}>Search index</Text>
        <SymbolView name={open ? 'chevron.up' : 'chevron.down'} size={12} weight="semibold" tintColor={colors.mutedForeground} />
      </Pressable>
      {open ? (
        <Animated.View entering={FadeIn.duration(160)} style={{ gap: 14 }}>
          <Text style={{ color: colors.mutedForeground, fontSize: 14, lineHeight: 22 }}>Refresh embeddings so newer entries can be found.</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <Text style={{ color: colors.foreground, fontSize: 14 }}>Overwrite existing vectors</Text>
            <Switch
              value={force}
              onValueChange={setForce}
              disabled={reindexing}
              trackColor={{ true: colors.foreground, false: undefined }}
              thumbColor={force && scheme === 'dark' ? colors.background : undefined}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={reindexing || disabled}
            onPress={() => void reindex()}
            style={({ pressed }) => ({
              height: 40,
              paddingHorizontal: 20,
              borderRadius: 20,
              alignSelf: 'flex-start',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              backgroundColor: colors.muted,
              opacity: reindexing || disabled ? 0.5 : pressed ? 0.8 : 1,
            })}
          >
            {reindexing ? <ActivityIndicator size="small" /> : null}
            <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: '500' }}>{reindexing ? 'Reindexing…' : 'Reindex all'}</Text>
          </Pressable>
          {status ? <Text style={{ color: colors.mutedForeground, fontSize: 14, lineHeight: 20 }}>{status}</Text> : null}
        </Animated.View>
      ) : null}
    </View>
  )
}
