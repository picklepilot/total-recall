import type { QueryDocumentSnapshot } from 'firebase/firestore'
import type { Firestore } from 'firebase/firestore'
import type { User } from 'firebase/auth'
import { createApiClient, type DeleteEntryResult } from '@total-recall/api-client'
import {
  createEntry as createEntryDoc,
  createImportedEntry,
  fetchEntriesForThing,
  fetchEntryById,
  fetchRootEntriesPage,
  fetchThreadEntries,
  hasAnyEntry,
  hasExistingImport as queryExistingImport,
  importDrafts as importDraftsToStore,
  setEntryThingIds,
  type ImportDraftsResult,
} from '@total-recall/data'
import { emptyTipTapDoc } from '@total-recall/domain/tiptapBlocks'
import type { EntryImportDraft } from '@total-recall/domain/import/types'
import type { EntryView, EntryWidget, ImportMeta } from '@/types/entry'

export type { ImportDraftsResult, DeleteEntryResult }

let timelineCursor: QueryDocumentSnapshot | null = null
let backfillInflight: Promise<void> | null = null
const threadInflight = new Map<string, Promise<void>>()

export function useEntries() {
  const nuxtApp = useNuxtApp()
  const { getIdToken } = useAuth()
  const user = useState<User | null>('firebase-auth-user', () => null)
  const db = computed(() => nuxtApp.$firebaseDb as Firestore | undefined)
  const ready = computed(() => Boolean(nuxtApp.$firebaseReady && db.value && user.value))

  const api = () =>
    createApiClient({
      baseUrl: import.meta.client ? window.location.origin : '',
      getIdToken,
    })

  const byId = useState<Record<string, EntryView>>('entries-by-id', () => ({}))
  const rootIds = useState<string[]>('entries-root-ids', () => [])
  const loadedThreads = useState<Record<string, boolean>>('entries-loaded-threads', () => ({}))
  const threadLoading = useState<Record<string, boolean>>('entries-thread-loading', () => ({}))
  const hasMoreRoots = useState('entries-has-more-roots', () => false)
  const timelineLoaded = useState('entries-timeline-loaded', () => false)
  const timelineLoading = useState('entries-timeline-loading', () => false)
  const loadingMore = useState('entries-loading-more', () => false)
  const hasEntries = useState<boolean | null>('entries-has-any', () => null)
  const backfilled = useState('entries-backfilled', () => false)

  const roots = computed(() =>
    rootIds.value.map((id) => byId.value[id]).filter((entry): entry is EntryView => Boolean(entry)),
  )
  const entries = computed(() => Object.values(byId.value))

  function putEntries(list: EntryView[]) {
    if (!list.length) return
    const next = { ...byId.value }
    for (const entry of list) next[entry.id] = entry
    byId.value = next
  }

  function resetCache() {
    byId.value = {}
    rootIds.value = []
    loadedThreads.value = {}
    threadLoading.value = {}
    hasMoreRoots.value = false
    timelineLoaded.value = false
    timelineLoading.value = false
    loadingMore.value = false
    hasEntries.value = null
    backfilled.value = false
    timelineCursor = null
    backfillInflight = null
    threadInflight.clear()
  }

  function invalidateTimeline() {
    rootIds.value = []
    timelineLoaded.value = false
    hasMoreRoots.value = false
    timelineCursor = null
  }

  watch(ready, (ok) => {
    if (!ok) resetCache()
  })

  async function indexEntryAfterWrite(entryId: string) {
    try {
      await api().indexEntry(entryId)
    } catch (error) {
      console.warn('[total-recall] embedding index failed (entry still saved):', error)
    }
  }

  async function ensureBackfill() {
    if (backfilled.value || !user.value) return
    if (backfillInflight) return backfillInflight
    backfillInflight = (async () => {
      try {
        await api().backfillThreads()
        backfilled.value = true
      } catch (error) {
        console.warn('[total-recall] thread backfill failed:', error)
      } finally {
        backfillInflight = null
      }
    })()
    return backfillInflight
  }

  async function fetchRootsPage() {
    if (!db.value || !user.value) return
    const page = await fetchRootEntriesPage(db.value, user.value.uid, timelineCursor)
    putEntries(page.entries)
    const seen = new Set(rootIds.value)
    const appended = page.entries.map((entry) => entry.id).filter((id) => !seen.has(id))
    if (appended.length) rootIds.value = [...rootIds.value, ...appended]
    timelineCursor = page.cursor
    hasMoreRoots.value = page.hasMore
    if (page.entries.length) hasEntries.value = true
  }

  async function ensureTimeline() {
    if (!ready.value || timelineLoaded.value || timelineLoading.value) return
    timelineLoading.value = true
    try {
      await ensureBackfill()
      await fetchRootsPage()
      timelineLoaded.value = true
    } finally {
      timelineLoading.value = false
    }
  }

  async function loadMoreRoots() {
    if (!ready.value || !hasMoreRoots.value || loadingMore.value) return
    if (!timelineCursor) {
      hasMoreRoots.value = false
      return
    }
    loadingMore.value = true
    try {
      await fetchRootsPage()
    } finally {
      loadingMore.value = false
    }
  }

  async function loadThread(rootId: string) {
    if (!db.value || !user.value || loadedThreads.value[rootId]) return
    const pending = threadInflight.get(rootId)
    if (pending) return pending
    const uid = user.value.uid
    const firestore = db.value
    const work = (async () => {
      threadLoading.value = { ...threadLoading.value, [rootId]: true }
      try {
        await ensureBackfill()
        putEntries(await fetchThreadEntries(firestore, uid, rootId))
        loadedThreads.value = { ...loadedThreads.value, [rootId]: true }
      } finally {
        threadLoading.value = { ...threadLoading.value, [rootId]: false }
        threadInflight.delete(rootId)
      }
    })()
    threadInflight.set(rootId, work)
    return work
  }

  async function fetchEntry(id: string): Promise<EntryView | null> {
    const cached = byId.value[id]
    if (cached) return cached
    if (!db.value || !user.value) return null
    const view = await fetchEntryById(db.value, user.value.uid, id)
    if (view) putEntries([view])
    return view
  }

  async function checkHasEntries() {
    if (hasEntries.value !== null) return
    if (rootIds.value.length || Object.keys(byId.value).length) {
      hasEntries.value = true
      return
    }
    if (!db.value || !user.value) return
    hasEntries.value = await hasAnyEntry(db.value, user.value.uid)
  }

  async function addEntry(payload: {
    contentJson: string
    contentText: string
    tags: string[]
    widgets?: EntryWidget[]
    thingIds?: string[]
    parentId?: string | null
  }): Promise<string> {
    if (!db.value || !user.value) throw new Error('Sign in with Google to save entries.')
    const created = await createEntryDoc(db.value, user.value.uid, payload)
    if (created.view) {
      putEntries([created.view])
      if (!created.view.parentId) {
        if (!rootIds.value.includes(created.id)) rootIds.value = [created.id, ...rootIds.value]
      } else {
        const root = byId.value[created.view.rootId]
        if (root) {
          byId.value = {
            ...byId.value,
            [root.id]: { ...root, replyCount: root.replyCount + 1 },
          }
        }
      }
    }
    hasEntries.value = true
    await indexEntryAfterWrite(created.id)
    return created.id
  }

  async function showSavedEntry(entryId: string) {
    const view = await fetchEntry(entryId)
    if (!view) return
    if (!view.parentId && !rootIds.value.includes(view.id)) {
      rootIds.value = [view.id, ...rootIds.value]
    }
    hasEntries.value = true
    await indexEntryAfterWrite(entryId)
  }

  function applyDeleteToCache(res: DeleteEntryResult, entryId: string) {
    if (res.result === 'tombstoned') {
      const existing = byId.value[entryId]
      if (existing) {
        byId.value = {
          ...byId.value,
          [entryId]: {
            ...existing,
            deleted: true,
            contentText: '',
            contentJson: emptyTipTapDoc(),
            tags: [],
            thingIds: [],
            widgets: undefined,
          },
        }
      }
      return
    }

    const gone = new Set(res.deletedIds.length ? res.deletedIds : [entryId])
    const next = { ...byId.value }
    for (const id of gone) delete next[id]
    const root = next[res.rootId]
    if (root) {
      const dec = [...gone].filter((id) => id !== res.rootId).length
      next[res.rootId] = { ...root, replyCount: Math.max(0, root.replyCount - dec) }
    }
    byId.value = next
    rootIds.value = rootIds.value.filter((id) => !gone.has(id))
    if (!rootIds.value.length && !hasMoreRoots.value && !Object.keys(byId.value).length) {
      hasEntries.value = false
    }
  }

  async function deleteEntry(entryId: string) {
    const res = await api().deleteEntry(entryId)
    applyDeleteToCache(res, entryId)
    return { result: res.result }
  }

  async function hasExistingImport(source: string, externalId: string): Promise<boolean> {
    if (!db.value || !user.value) return false
    return queryExistingImport(db.value, user.value.uid, source, externalId)
  }

  async function addImportedEntry(payload: {
    contentJson: string
    contentText: string
    tags: string[]
    createdAt: Date
    widgets?: EntryWidget[]
    importMeta?: ImportMeta
  }) {
    if (!db.value || !user.value) throw new Error('Sign in with Google to save entries.')
    const entryId = await createImportedEntry(db.value, user.value.uid, payload)
    await indexEntryAfterWrite(entryId)
  }

  async function importDrafts(
    drafts: EntryImportDraft[],
    options?: {
      throttleMs?: number
      dryRun?: boolean
      onProgress?: (progress: { current: number; total: number }) => void
    },
  ): Promise<ImportDraftsResult> {
    if (!db.value || !user.value) throw new Error('Sign in with Google to save entries.')
    const result = await importDraftsToStore(db.value, user.value.uid, drafts, {
      ...options,
      onCreated: indexEntryAfterWrite,
    })
    if (!result.dryRun && result.imported > 0) {
      invalidateTimeline()
      hasEntries.value = true
    }
    return result
  }

  async function updateEntryThingIds(entryId: string, thingIds: string[]) {
    if (!db.value || !user.value) throw new Error('Sign in with Google to edit entries.')
    const nextIds = await setEntryThingIds(db.value, entryId, thingIds)
    const existing = byId.value[entryId]
    if (existing) byId.value = { ...byId.value, [entryId]: { ...existing, thingIds: nextIds } }
    await indexEntryAfterWrite(entryId)
  }

  function stripThingFromCache(thingId: string) {
    let changed = false
    const next = { ...byId.value }
    for (const [id, entry] of Object.entries(next)) {
      if (!entry.thingIds.includes(thingId)) continue
      next[id] = { ...entry, thingIds: entry.thingIds.filter((item) => item !== thingId) }
      changed = true
    }
    if (changed) byId.value = next
  }

  async function reindexEntryIds(entryIds: string[]) {
    for (const entryId of entryIds) await indexEntryAfterWrite(entryId)
  }

  async function loadEntriesForThing(thingId: string): Promise<EntryView[]> {
    if (!db.value || !user.value) return []
    const views = await fetchEntriesForThing(db.value, user.value.uid, thingId)
    putEntries(views)
    return views
  }

  async function reindexLinkedEntries(thingId: string) {
    try {
      const linked = await loadEntriesForThing(thingId)
      await reindexEntryIds(linked.map((entry) => entry.id))
    } catch (error) {
      console.warn('[total-recall] could not reindex entries for thing:', error)
    }
  }

  return {
    byId,
    roots,
    entries,
    ready,
    hasEntries,
    hasMoreRoots,
    timelineLoaded,
    timelineLoading,
    loadingMore,
    loadedThreads,
    threadLoading,
    ensureTimeline,
    loadMoreRoots,
    loadThread,
    fetchEntry,
    checkHasEntries,
    addEntry,
    showSavedEntry,
    updateEntryThingIds,
    stripThingFromCache,
    reindexEntryIds,
    reindexLinkedEntries,
    loadEntriesForThing,
    deleteEntry,
    addImportedEntry,
    importDrafts,
    hasExistingImport,
  }
}
