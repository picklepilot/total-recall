import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import type { ChatUiTableBlock } from '@total-recall/domain/types/chat-ui'
import { createNativeApi } from '@/lib/api'
import { useAuth } from '@/state/auth'
import { useEntries } from '@/state/entries'
import { useTheme } from '@/theme/theme'
import { AccountBar } from '@/components/AccountBar'
import { Screen } from '@/components/Screen'
import { Button, Field } from '@/components/ui'

export function AskScreen() {
  const { colors } = useTheme()
  const { signedIn } = useAuth()
  const { ready, checkHasEntries } = useEntries()
  const [prompt, setPrompt] = useState('')
  const [reply, setReply] = useState('')
  const [tables, setTables] = useState<ChatUiTableBlock[]>([])
  const [streaming, setStreaming] = useState(false)
  const [error, setError] = useState('')
  const [reindexStatus, setReindexStatus] = useState('')
  const [force, setForce] = useState(false)
  const [reindexing, setReindexing] = useState(false)

  useEffect(() => {
    if (ready) void checkHasEntries()
  }, [checkHasEntries, ready])

  async function ask() {
    const text = prompt.trim()
    if (!text || streaming || !signedIn) return
    setStreaming(true)
    setError('')
    setReply('')
    setTables([])
    try {
      await createNativeApi().streamChat([{ role: 'user', content: text }], (event) => {
        if (event.ui) setTables((current) => [...current, event.ui!])
        if (event.text) setReply((current) => current + event.text)
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
      setReply('Could not complete the answer. Check that the web server is running, then try again.')
    } finally {
      setStreaming(false)
    }
  }

  async function reindex() {
    if (!signedIn || reindexing) return
    setReindexing(true)
    let indexed = 0
    let skipped = 0
    let failed = 0
    try {
      for (let round = 0; round < 80; round++) {
        const res = await createNativeApi().reindexAll(force)
        indexed += res.indexed
        skipped += res.skipped
        failed += res.failed
        setReindexStatus(`Indexed ${indexed}… (${skipped} skipped, ${failed} failed)`)
        if (!res.hasMore) break
      }
      setReindexStatus(`Done. Indexed ${indexed} (${skipped} skipped, ${failed} failed).`)
    } catch (err) {
      setReindexStatus(err instanceof Error ? err.message : 'Reindex failed.')
    } finally {
      setReindexing(false)
    }
  }

  return (
    <Screen>
      <AccountBar />
      <Text style={{ color: colors.foreground, fontSize: 28, fontWeight: '600' }}>Ask your log</Text>
      <Field value={prompt} onChangeText={setPrompt} placeholder="What have I been watching?" multiline />
      <Button label={streaming ? 'Thinking…' : 'Ask'} disabled={streaming || !signedIn} onPress={() => void ask()} />
      {reply.split(/\n\n+/).filter(Boolean).map((paragraph, index) => (
        <Text key={index} style={{ color: colors.foreground, fontSize: 16, lineHeight: 24 }}>
          {paragraph}
        </Text>
      ))}
      {tables.map((table, index) => (
        <View key={index} style={{ gap: 4 }}>
          {table.title ? <Text style={{ color: colors.foreground, fontWeight: '600' }}>{table.title}</Text> : null}
          {table.rows.map((row, rowIndex) => (
            <Text key={rowIndex} style={{ color: colors.mutedForeground }}>
              {table.columns.map((column) => `${column.label}: ${String(row[column.key] ?? '')}`).join('  ')}
            </Text>
          ))}
        </View>
      ))}
      {error ? <Text style={{ color: colors.destructive }}>{error}</Text> : null}
      <Button label={force ? 'Reindex, overwriting vectors' : 'Reindex embeddings'} tone="ghost" disabled={reindexing || !signedIn} onPress={() => void reindex()} />
      <Button label={force ? 'Overwrite is on' : 'Overwrite existing vectors'} tone="ghost" onPress={() => setForce((value) => !value)} />
      {reindexStatus ? <Text style={{ color: colors.mutedForeground }}>{reindexStatus}</Text> : null}
    </Screen>
  )
}
