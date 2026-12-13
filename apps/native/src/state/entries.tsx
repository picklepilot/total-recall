import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { QueryDocumentSnapshot } from 'firebase/firestore'
import type { EntryView } from '@total-recall/domain/types/entry'
import type { EntryWidget } from '@total-recall/domain/types/entry'
import type { EntryImportDraft } from '@total-recall/domain/import/types'
import { emptyTipTapDoc } from '@total-recall/domain/tiptapBlocks'
import {
  createEntry as createEntryDoc,
  fetchEntriesForThing,
  fetchEntryById,
  fetchRootEntriesPage,
  fetchThreadEntries,
  hasAnyEntry,
  importDrafts as importDraftsToStore,
  setEntryThingIds,
  type ImportDraftsResult,
} from '@total-recall/data'
import type { DeleteEntryResult } from '@total-recall/api-client'
import { getFirebase } from '@/lib/firebase'
import { createNativeApi } from '@/lib/api'
import { useAuth } from '@/state/auth'

type EntriesValue = {
  byId: Record<string, EntryView>
  roots: EntryView[]
  ready: boolean
  hasMoreRoots: boolean
  timelineLoaded: boolean
  timelineLoading: boolean
  loadingMore: boolean
  loadedThreads: Record<string, boolean>
  threadLoading: Record<string, boolean>
  ensureTimeline: () => Promise<void>
  loadMoreRoots: () => Promise<void>
  loadThread: (rootId: string) => Promise<void>
  fetchEntry: (id: string) => Promise<EntryView | null>
  checkHasEntries: () => Promise<boolean>
  addEntry: (payload: {
    contentJson: string
    contentText: string
    tags: string[]
    widgets?: EntryWidget[]
    thingIds?: string[]
    parentId?: string | null
  }) => Promise<string>
  showSavedEntry: (entryId: string) => Promise<void>
  updateEntryThingIds: (entryId: string, thingIds: string[]) => Promise<void>
  stripThingFromCache: (thingId: string) => void
  reindexEntryIds: (entryIds: string[]) => Promise<void>
  reindexLinkedEntries: (thingId: string) => Promise<void>
  loadEntriesForThing: (thingId: string) => Promise<EntryView[]>
  deleteEntry: (entryId: string) => Promise<{ result: DeleteEntryResult['result'] }>
  importDrafts: (
    drafts: EntryImportDraft[],
    options?: {
      throttleMs?: number
      dryRun?: boolean
      onProgress?: (progress: { current: number; total: number }) => void
    },
  ) => Promise<ImportDraftsResult>
}

const EntriesContext = createContext<EntriesValue | null>(null)

export function EntriesProvider({ children }: { children: ReactNode }) {
  const { user, ready: authReady } = useAuth()
  const { db } = getFirebase()
  const ready = Boolean(authReady && db && user)
  const [byId, setById] = useState<Record<string, EntryView>>({})
  const [rootIds, setRootIds] = useState<string[]>([])
  const [hasMoreRoots, setHasMoreRoots] = useState(false)
  const [timelineLoaded, setTimelineLoaded] = useState(false)
  const [timelineLoading, setTimelineLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadedThreads, setLoadedThreads] = useState<Record<string, boolean>>({})
  const [threadLoading, setThreadLoading] = useState<Record<string, boolean>>({})
  const cursor = useRef<QueryDocumentSnapshot | null>(null)
  const backfilled = useRef(false)
  const backfillInflight = useRef<Promise<void> | null>(null)
  const threadInflight = useRef(new Map<string, Promise<void>>())
  const hasEntries = useRef<boolean | null>(null)

  const putEntries = useCallback((list: EntryView[]) => {
    if (!list.length) return
    setById((current) => {
      const next = { ...current }
      for (const entry of list) next[entry.id] = entry
      return next
    })
  }, [])

  const reset = useCallback(() => {
    setById({})
    setRootIds([])
    setHasMoreRoots(false)
    setTimelineLoaded(false)
    setTimelineLoading(false)
    setLoadingMore(false)
    setLoadedThreads({})
    setThreadLoading({})
    cursor.current = null
    backfilled.current = false
    backfillInflight.current = null
    threadInflight.current.clear()
    hasEntries.current = null
  }, [])

  useEffect(() => {
    if (!ready) reset()
  }, [ready, reset])

  const indexEntry = useCallback(async (entryId: string) => {
    try {
      await createNativeApi().indexEntry(entryId)
    } catch (error) {
      console.warn('[total-recall] embedding index failed (entry still saved):', error)
    }
  }, [])

  const ensureBackfill = useCallback(async () => {
    if (backfilled.current || !user) return
    if (backfillInflight.current) return backfillInflight.current
    const work = (async () => {
      try {
        await createNativeApi().backfillThreads()
        backfilled.current = true
      } catch (error) {
        console.warn('[total-recall] thread backfill failed:', error)
      } finally {
        backfillInflight.current = null
      }
    })()
    backfillInflight.current = work
    return work
  }, [user])

  const fetchRootsPage = useCallback(async () => {
    if (!db || !user) return
    const page = await fetchRootEntriesPage(db, user.uid, cursor.current)
    putEntries(page.entries)
    setRootIds((current) => {
      const seen = new Set(current)
      const appended = page.entries.map((entry) => entry.id).filter((id) => !seen.has(id))
      return appended.length ? [...current, ...appended] : current
    })
    cursor.current = page.cursor
    setHasMoreRoots(page.hasMore)
    if (page.entries.length) hasEntries.current = true
  }, [db, putEntries, user])

  const value = useMemo<EntriesValue>(() => {
    const roots = rootIds.map((id) => byId[id]).filter((entry): entry is EntryView => Boolean(entry))

    return {
      byId,
      roots,
      ready,
      hasMoreRoots,
      timelineLoaded,
      timelineLoading,
      loadingMore,
      loadedThreads,
      threadLoading,
      async ensureTimeline() {
        if (!ready || timelineLoaded || timelineLoading) return
        setTimelineLoading(true)
        try {
          await ensureBackfill()
          await fetchRootsPage()
          setTimelineLoaded(true)
        } finally {
          setTimelineLoading(false)
        }
      },
      async loadMoreRoots() {
        if (!ready || !hasMoreRoots || loadingMore) return
        if (!cursor.current) {
          setHasMoreRoots(false)
          return
        }
        setLoadingMore(true)
        try {
          await fetchRootsPage()
        } finally {
          setLoadingMore(false)
        }
      },
      async loadThread(rootId: string) {
        if (!db || !user || loadedThreads[rootId]) return
        const pending = threadInflight.current.get(rootId)
        if (pending) return pending
        const work = (async () => {
          setThreadLoading((current) => ({ ...current, [rootId]: true }))
          try {
            await ensureBackfill()
            putEntries(await fetchThreadEntries(db, user.uid, rootId))
            setLoadedThreads((current) => ({ ...current, [rootId]: true }))
          } finally {
            setThreadLoading((current) => ({ ...current, [rootId]: false }))
            threadInflight.current.delete(rootId)
          }
        })()
        threadInflight.current.set(rootId, work)
        return work
      },
      async fetchEntry(id: string) {
        if (byId[id]) return byId[id]
        if (!db || !user) return null
        const view = await fetchEntryById(db, user.uid, id)
        if (view) putEntries([view])
        return view
      },
      async checkHasEntries() {
        if (hasEntries.current !== null) return hasEntries.current
        if (rootIds.length || Object.keys(byId).length) {
          hasEntries.current = true
          return true
        }
        if (!db || !user) return false
        hasEntries.current = await hasAnyEntry(db, user.uid)
        return hasEntries.current
      },
      async addEntry(payload) {
        if (!db || !user) throw new Error('Sign in with Google to save entries.')
        const created = await createEntryDoc(db, user.uid, payload)
        if (created.view) {
          putEntries([created.view])
          if (!created.view.parentId) {
            setRootIds((current) => (current.includes(created.id) ? current : [created.id, ...current]))
          } else {
            setById((current) => {
              const root = current[created.view!.rootId]
              if (!root) return current
              return { ...current, [root.id]: { ...root, replyCount: root.replyCount + 1 } }
            })
          }
        }
        hasEntries.current = true
        await indexEntry(created.id)
        return created.id
      },
      async showSavedEntry(entryId: string) {
        if (!db || !user) return
        const view = byId[entryId] ?? (await fetchEntryById(db, user.uid, entryId))
        if (!view) return
        putEntries([view])
        if (!view.parentId) {
          setRootIds((current) => (current.includes(view.id) ? current : [view.id, ...current]))
        }
        hasEntries.current = true
        await indexEntry(entryId)
      },
      async updateEntryThingIds(entryId, thingIds) {
        if (!db || !user) throw new Error('Sign in with Google to edit entries.')
        const nextIds = await setEntryThingIds(db, entryId, thingIds)
        setById((current) => {
          const existing = current[entryId]
          if (!existing) return current
          return { ...current, [entryId]: { ...existing, thingIds: nextIds } }
        })
        await indexEntry(entryId)
      },
      stripThingFromCache(thingId: string) {
        setById((current) => {
          let changed = false
          const next = { ...current }
          for (const [id, entry] of Object.entries(next)) {
            if (!entry.thingIds.includes(thingId)) continue
            next[id] = { ...entry, thingIds: entry.thingIds.filter((item) => item !== thingId) }
            changed = true
          }
          return changed ? next : current
        })
      },
      async reindexEntryIds(entryIds: string[]) {
        for (const entryId of entryIds) await indexEntry(entryId)
      },
      async loadEntriesForThing(thingId: string) {
        if (!db || !user) return []
        const views = await fetchEntriesForThing(db, user.uid, thingId)
        putEntries(views)
        return views
      },
      async reindexLinkedEntries(thingId: string) {
        try {
          if (!db || !user) return
          const linked = await fetchEntriesForThing(db, user.uid, thingId)
          putEntries(linked)
          for (const entry of linked) await indexEntry(entry.id)
        } catch (error) {
          console.warn('[total-recall] could not reindex entries for thing:', error)
        }
      },
      async deleteEntry(entryId: string) {
        const res = await createNativeApi().deleteEntry(entryId)
        if (res.result === 'tombstoned') {
          setById((current) => {
            const existing = current[entryId]
            if (!existing) return current
            return {
              ...current,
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
          })
        } else {
          const gone = new Set(res.deletedIds.length ? res.deletedIds : [entryId])
          setById((current) => {
            const next = { ...current }
            for (const id of gone) delete next[id]
            const root = next[res.rootId]
            if (root) {
              const dec = [...gone].filter((id) => id !== res.rootId).length
              next[res.rootId] = { ...root, replyCount: Math.max(0, root.replyCount - dec) }
            }
            return next
          })
          setRootIds((current) => current.filter((id) => !gone.has(id)))
        }
        return { result: res.result }
      },
      async importDrafts(drafts, options) {
        if (!db || !user) throw new Error('Sign in with Google to save entries.')
        const result = await importDraftsToStore(db, user.uid, drafts, {
          ...options,
          onCreated: indexEntry,
        })
        if (!result.dryRun && result.imported > 0) {
          setRootIds([])
          setTimelineLoaded(false)
          setHasMoreRoots(false)
          cursor.current = null
          hasEntries.current = true
        }
        return result
      },
    }
  }, [
    byId,
    db,
    ensureBackfill,
    fetchRootsPage,
    hasMoreRoots,
    indexEntry,
    loadedThreads,
    loadingMore,
    putEntries,
    ready,
    rootIds,
    threadLoading,
    timelineLoaded,
    timelineLoading,
    user,
  ])

  return <EntriesContext.Provider value={value}>{children}</EntriesContext.Provider>
}

export function useEntries() {
  const value = useContext(EntriesContext)
  if (!value) throw new Error('useEntries must be used within EntriesProvider')
  return value
}
