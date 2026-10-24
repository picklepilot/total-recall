import { useState } from 'react'
import { Switch, Text, View } from 'react-native'
import * as DocumentPicker from 'expo-document-picker'
import { getFileImportAdapter } from '@total-recall/domain/import/registry'
import type { EntryImportDraft } from '@total-recall/domain/import/types'
import { useAuth } from '@/state/auth'
import { useEntries } from '@/state/entries'
import { useTheme } from '@/theme/theme'
import { AccountBar } from '@/components/AccountBar'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui'

export function ImportScreen() {
  const { colors } = useTheme()
  const { signedIn } = useAuth()
  const { importDrafts } = useEntries()
  const [drafts, setDrafts] = useState<EntryImportDraft[]>([])
  const [dryRun, setDryRun] = useState(true)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const adapter = getFileImportAdapter('letterboxd-diary')

  async function pick() {
    setError('')
    setStatus('')
    const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, type: ['text/csv', 'text/comma-separated-values', 'public.comma-separated-values-text', '*/*'] })
    if (result.canceled || !result.assets[0] || !adapter) return
    const file = result.assets[0]
    if ((file.size ?? 0) > 15 * 1024 * 1024) {
      setError('File is too large (max 15 MB).')
      return
    }
    const text = await fetch(file.uri).then((response) => response.text())
    const parsed = await adapter.parseFile(text)
    setDrafts(parsed)
    setStatus(`${parsed.length} rows from ${file.name}`)
  }

  async function run() {
    if (!drafts.length) return
    setBusy(true)
    setError('')
    try {
      const result = await importDrafts(drafts, {
        dryRun,
        onProgress: ({ current, total }) => setStatus(`${dryRun ? 'Checking' : 'Importing'} ${current} of ${total}`),
      })
      setStatus(
        `${result.dryRun ? 'Dry run' : 'Imported'}: ${result.imported} new, ${result.skippedDuplicate} duplicates, ${result.failed} failed.`,
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <AccountBar />
      <Text style={{ color: colors.foreground, fontSize: 28, fontWeight: '600' }}>Import</Text>
      <Text style={{ color: colors.mutedForeground }}>
        {adapter?.description ?? 'Letterboxd diary.csv'}
      </Text>
      {!signedIn ? <Text style={{ color: colors.mutedForeground }}>Sign in before importing.</Text> : null}
      <Button label="Choose diary.csv" tone="ghost" onPress={() => void pick()} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Switch value={dryRun} onValueChange={setDryRun} />
        <Text style={{ color: colors.foreground }}>Dry run</Text>
      </View>
      {drafts.slice(0, 20).map((draft, index) => (
        <Text key={index} style={{ color: colors.mutedForeground }}>
          {draft.createdAt.toISOString().slice(0, 10)} {draft.contentText.split('\n')[0]}
        </Text>
      ))}
      <Button label={busy ? 'Working…' : dryRun ? 'Check duplicates' : 'Import'} disabled={busy || !signedIn || !drafts.length} onPress={() => void run()} />
      {status ? <Text style={{ color: colors.foreground }}>{status}</Text> : null}
      {error ? <Text style={{ color: colors.destructive }}>{error}</Text> : null}
    </Screen>
  )
}
