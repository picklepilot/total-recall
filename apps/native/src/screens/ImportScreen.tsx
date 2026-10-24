import { useState, type ReactNode } from 'react'
import { ActionSheetIOS, ActivityIndicator, Pressable, Switch, Text, View } from 'react-native'
import * as DocumentPicker from 'expo-document-picker'
import { useRouter, type Href } from 'expo-router'
import { SymbolView } from 'expo-symbols'
import { fileImportAdapters, getFileImportAdapter } from '@total-recall/domain/import/registry'
import type { EntryImportDraft, EntryWidget } from '@total-recall/domain/import/types'
import type { ImportDraftsResult } from '@total-recall/data'
import { useAuth } from '@/state/auth'
import { useEntries } from '@/state/entries'
import { useTheme } from '@/theme/theme'
import { composeMaxWidth } from '@/theme/colors'
import { AccountBar } from '@/components/AccountBar'
import { Screen } from '@/components/Screen'
import { StatusCard } from '@/components/StatusCard'

const PREVIEW_LIMIT = 20
const MAX_BYTES = 15 * 1024 * 1024

function widgetLine(widget: EntryWidget): string {
  switch (widget.type) {
    case 'starRating':
      return `${widget.value}★`
    case 'link':
      return widget.url
  }
}

/** A titled card, the native counterpart of the web page's shadcn cards. */
function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  const { colors } = useTheme()
  return (
    <View
      style={{
        borderRadius: 20,
        borderWidth: 1,
        borderColor: colors.chipBorder,
        backgroundColor: colors.surface,
        boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
        padding: 20,
        gap: 16,
      }}
    >
      <View style={{ gap: 4 }}>
        <Text style={{ color: colors.foreground, fontSize: 16, fontWeight: '600' }}>{title}</Text>
        {description ? <Text style={{ color: colors.mutedForeground, fontSize: 14, lineHeight: 20 }}>{description}</Text> : null}
      </View>
      {children}
    </View>
  )
}

function FieldLabel({ children }: { children: string }) {
  const { colors } = useTheme()
  return <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: '500' }}>{children}</Text>
}

/** The web `import` page: pick a source and file, preview the rows, then import or dry-run. */
export function ImportScreen() {
  const router = useRouter()
  const { colors, scheme } = useTheme()
  const { configured, signedIn } = useAuth()
  const { ready, importDrafts } = useEntries()
  const [adapterId, setAdapterId] = useState(fileImportAdapters[0]?.id ?? '')
  const [drafts, setDrafts] = useState<EntryImportDraft[]>([])
  const [fileLabel, setFileLabel] = useState('')
  const [parseError, setParseError] = useState('')
  const [dryRun, setDryRun] = useState(false)
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState({ current: 0, total: 0 })
  const [result, setResult] = useState<ImportDraftsResult | null>(null)
  const adapter = getFileImportAdapter(adapterId)
  const preview = drafts.slice(0, PREVIEW_LIMIT)

  function chooseAdapter() {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: 'Format',
        options: [...fileImportAdapters.map((item) => item.label), 'Cancel'],
        cancelButtonIndex: fileImportAdapters.length,
      },
      (index) => {
        const next = fileImportAdapters[index]
        if (!next || next.id === adapterId) return
        setAdapterId(next.id)
        setDrafts([])
        setFileLabel('')
        setParseError('')
        setResult(null)
      },
    )
  }

  async function pickFile() {
    setParseError('')
    setResult(null)
    if (!adapter) {
      setParseError('No import source selected.')
      return
    }
    const picked = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
      type: [...(adapter.mimeTypes ?? []), 'public.comma-separated-values-text', '*/*'],
    })
    if (picked.canceled || !picked.assets[0]) return
    const file = picked.assets[0]
    setDrafts([])
    setFileLabel('')
    if ((file.size ?? 0) > MAX_BYTES) {
      setParseError('File is too large (max 15 MB).')
      return
    }
    const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'))
    if (adapter.fileExtensions.length && !adapter.fileExtensions.some((x) => ext === x.toLowerCase())) {
      setParseError(`Expected a ${adapter.fileExtensions.join(' or ')} file.`)
      return
    }
    setFileLabel(file.name)
    try {
      const text = await fetch(file.uri).then((response) => response.text())
      setDrafts(await Promise.resolve(adapter.parseFile(text)))
    } catch (e) {
      setParseError(e instanceof Error ? e.message : 'Could not parse file.')
    }
  }

  async function runImport() {
    if (!drafts.length || importing) return
    setResult(null)
    setImporting(true)
    setProgress({ current: 0, total: drafts.length })
    try {
      setResult(await importDrafts(drafts, { dryRun, onProgress: setProgress }))
    } catch (e) {
      setResult({
        imported: 0,
        skippedDuplicate: 0,
        failed: drafts.length,
        errors: [{ index: -1, message: e instanceof Error ? e.message : String(e) }],
        dryRun,
      })
    } finally {
      setImporting(false)
    }
  }

  const canImport = drafts.length > 0 && ready && !importing

  return (
    <Screen backdrop="mesh" maxWidth={composeMaxWidth + 32}>
      <AccountBar />
      <View style={{ gap: 28, paddingTop: 12, paddingBottom: 48 }}>
        <View style={{ gap: 8, paddingHorizontal: 16 }}>
          <Text accessibilityRole="header" style={{ color: colors.foreground, fontSize: 27, fontWeight: '600', letterSpacing: -0.6 }}>
            Import
          </Text>
          <Text style={{ color: colors.mutedForeground, fontSize: 14, lineHeight: 22 }}>
            Backfill your log from an exported file. Each row becomes one entry with the original diary date. Duplicates from a
            previous import of the same source are skipped automatically. Use a dry run to see counts without writing anything.
          </Text>
        </View>

        {!configured ? (
          <StatusCard tone="amber" symbol="key" title="Connect Firebase" body="Import needs Firestore to save entries." />
        ) : !signedIn ? (
          <StatusCard symbol="lock" title="Sign in" body="Sign in with Google from the top bar to import." />
        ) : (
          <>
            <Section title="Source" description="Choose where the file came from. More sources can be added over time.">
              <View style={{ gap: 8 }}>
                <FieldLabel>Format</FieldLabel>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Format: ${adapter?.label ?? 'none'}`}
                  disabled={importing || fileImportAdapters.length < 2}
                  onPress={chooseAdapter}
                  style={({ pressed }) => ({
                    height: 44,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: scheme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(10, 10, 10, 0.1)',
                    backgroundColor: scheme === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.8)',
                    paddingHorizontal: 14,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    opacity: pressed ? 0.75 : 1,
                  })}
                >
                  <Text style={{ color: colors.foreground, fontSize: 15 }}>{adapter?.label ?? 'Choose a format'}</Text>
                  {fileImportAdapters.length > 1 ? (
                    <SymbolView name="chevron.up.chevron.down" size={11} tintColor={colors.mutedForeground} />
                  ) : null}
                </Pressable>
                {adapter?.description ? <Text style={{ color: colors.mutedForeground, fontSize: 12, lineHeight: 17 }}>{adapter.description}</Text> : null}
                {adapter?.widgetsGenerated?.length ? (
                  <Text style={{ color: colors.mutedForeground, fontSize: 12, lineHeight: 17 }}>
                    Includes widgets when the file has matching columns:{' '}
                    <Text style={{ color: colors.foreground, fontWeight: '500' }}>{adapter.widgetsGenerated.join(', ')}</Text>
                  </Text>
                ) : null}
              </View>

              <View style={{ gap: 8 }}>
                <FieldLabel>File</FieldLabel>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={!ready || importing}
                    onPress={() => void pickFile()}
                    style={({ pressed }) => ({
                      height: 36,
                      paddingHorizontal: 14,
                      borderRadius: 18,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      borderWidth: 1,
                      borderColor: colors.chipBorder,
                      backgroundColor: colors.chip,
                      opacity: !ready || importing ? 0.5 : pressed ? 0.75 : 1,
                    })}
                  >
                    <SymbolView name="doc" size={13} tintColor={colors.mutedForeground} />
                    <Text style={{ color: colors.foreground, fontSize: 13, fontWeight: '500' }}>Choose file</Text>
                  </Pressable>
                  <Text style={{ flex: 1, color: colors.mutedForeground, fontSize: 12 }} numberOfLines={1}>
                    {fileLabel ? `Loaded: ${fileLabel}` : `${adapter?.fileExtensions.join(', ') ?? '.csv'} file`}
                  </Text>
                </View>
              </View>

              {parseError ? (
                <Text style={{ color: colors.destructive, fontSize: 14 }}>{parseError}</Text>
              ) : drafts.length ? (
                <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>
                  {drafts.length} row{drafts.length === 1 ? '' : 's'} ready to import.
                </Text>
              ) : null}
            </Section>

            {preview.length ? (
              <Section title={`Preview (first ${PREVIEW_LIMIT})`}>
                <View style={{ marginHorizontal: -20, marginBottom: -20 }}>
                  {preview.map((row, index) => (
                    <View
                      key={index}
                      style={{ paddingHorizontal: 20, paddingVertical: 12, gap: 6, borderTopWidth: 1, borderTopColor: colors.divider }}
                    >
                      <Text style={{ color: colors.mutedForeground, fontSize: 12, fontVariant: ['tabular-nums'] }}>
                        {row.createdAt.toISOString().slice(0, 10)}
                      </Text>
                      <Text style={{ color: colors.foreground, fontSize: 14, lineHeight: 20 }} numberOfLines={3}>
                        {row.contentText}
                      </Text>
                      {row.widgets?.length ? (
                        <Text style={{ color: colors.mutedForeground, fontSize: 12 }} numberOfLines={2}>
                          {row.widgets.map(widgetLine).join('  ·  ')}
                        </Text>
                      ) : null}
                      {row.tags.length ? (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                          {row.tags.slice(0, 4).map((tag) => (
                            <View key={tag} style={{ borderRadius: 6, backgroundColor: colors.muted, paddingHorizontal: 8, paddingVertical: 2 }}>
                              <Text style={{ color: colors.foreground, fontSize: 12 }}>{tag}</Text>
                            </View>
                          ))}
                        </View>
                      ) : null}
                    </View>
                  ))}
                </View>
              </Section>
            ) : null}

            <View style={{ gap: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 4, opacity: importing ? 0.6 : 1 }}>
                <Text style={{ flex: 1, color: colors.foreground, fontSize: 14 }}>Dry run (check duplicates only, no saves)</Text>
                <Switch
                  value={dryRun}
                  onValueChange={setDryRun}
                  disabled={importing}
                  trackColor={{ true: colors.foreground, false: undefined }}
                  thumbColor={dryRun && scheme === 'dark' ? colors.background : undefined}
                />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Pressable
                  accessibilityRole="button"
                  disabled={!canImport}
                  onPress={() => void runImport()}
                  style={({ pressed }) => ({
                    height: 44,
                    paddingHorizontal: 22,
                    borderRadius: 22,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    backgroundColor: colors.foreground,
                    opacity: !canImport ? 0.5 : pressed ? 0.85 : 1,
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                  })}
                >
                  {importing ? <ActivityIndicator size="small" color={colors.background} /> : null}
                  <Text style={{ color: colors.background, fontSize: 15, fontWeight: '600' }}>
                    {importing ? (dryRun ? 'Dry run…' : 'Importing…') : dryRun ? 'Run dry run' : 'Import all'}
                  </Text>
                </Pressable>
                {importing ? (
                  <Text style={{ color: colors.mutedForeground, fontSize: 14, fontVariant: ['tabular-nums'] }}>
                    {progress.current} / {progress.total}
                  </Text>
                ) : null}
              </View>
            </View>

            {result ? (
              <Section title={result.dryRun ? 'Dry run result' : 'Result'}>
                <View style={{ gap: 10 }}>
                  <Text style={{ color: colors.mutedForeground, fontSize: 14, lineHeight: 22 }}>
                    {result.dryRun ? 'Would import: ' : 'Imported: '}
                    <Text style={{ color: colors.foreground, fontWeight: '500' }}>{result.imported}</Text>
                    {'  ·  '}
                    {result.dryRun ? 'Would skip (already imported): ' : 'Skipped (already imported): '}
                    <Text style={{ color: colors.foreground, fontWeight: '500' }}>{result.skippedDuplicate}</Text>
                    {'  ·  '}
                    {result.dryRun ? 'Would fail: ' : 'Failed: '}
                    <Text style={{ color: colors.foreground, fontWeight: '500' }}>{result.failed}</Text>
                  </Text>
                  {result.dryRun ? (
                    <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>Turn off dry run and choose Import all to write these entries.</Text>
                  ) : null}
                  {result.errors.slice(0, 8).map((err, index) => (
                    <Text key={index} style={{ color: colors.destructive, fontSize: 14 }}>
                      • {err.index >= 0 ? `Row ${err.index + 1}: ` : ''}
                      {err.message}
                    </Text>
                  ))}
                  {!result.dryRun && result.imported > 0 ? (
                    <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>
                      View them on the{' '}
                      <Text
                        accessibilityRole="link"
                        onPress={() => router.navigate('/timeline' as Href)}
                        style={{ color: colors.foreground, fontWeight: '500', textDecorationLine: 'underline' }}
                      >
                        Timeline
                      </Text>
                      .
                    </Text>
                  ) : null}
                </View>
              </Section>
            ) : null}
          </>
        )}
      </View>
    </Screen>
  )
}
