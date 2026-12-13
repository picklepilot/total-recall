import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { ThingField } from '@total-recall/domain/thingKinds'
import { LAST_THING_KIND_KEY, thingKindFromStored } from '@total-recall/domain/thingKinds'
import type { ThingView } from '@total-recall/domain/types/thing'
import {
  clearThingCover,
  createThingWithEntry,
  fetchUserThings,
  updateThingDoc,
  uploadThingCover,
} from '@total-recall/data'
import { getFirebase } from '@/lib/firebase'
import { createNativeApi } from '@/lib/api'
import { useAuth } from '@/state/auth'
import { useEntries } from '@/state/entries'

type ThingsValue = {
  byId: Record<string, ThingView>
  things: ThingView[]
  ready: boolean
  loaded: boolean
  loading: boolean
  loadError: string | null
  coverBusyId: string | null
  ensureThings: () => Promise<void>
  createThing: (input: { name: string; kind: string }) => Promise<ThingView>
  updateThing: (
    thingId: string,
    patch: { name: string; kind: string; summary: string; fields: ThingField[] },
  ) => Promise<void>
  setCover: (thingId: string, body: Blob | Uint8Array) => Promise<void>
  removeCover: (thingId: string) => Promise<void>
  deleteThing: (thingId: string) => Promise<void>
  readLastKind: () => Promise<string>
}

const ThingsContext = createContext<ThingsValue | null>(null)

export function ThingsProvider({ children }: { children: ReactNode }) {
  const { user, ready: authReady } = useAuth()
  const entries = useEntries()
  const { db, storage } = getFirebase()
  const ready = Boolean(authReady && db && user)
  const [byId, setById] = useState<Record<string, ThingView>>({})
  const [ids, setIds] = useState<string[]>([])
  const [loaded, setLoaded] = useState(false)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [coverBusyId, setCoverBusyId] = useState<string | null>(null)
  const loadInflight = useRef<Promise<void> | null>(null)
  const generation = useRef(0)

  const putThing = useCallback((view: ThingView, front = false) => {
    setById((current) => ({ ...current, [view.id]: view }))
    setIds((current) => {
      const rest = current.filter((id) => id !== view.id)
      return front || !current.includes(view.id) ? [view.id, ...rest] : current
    })
  }, [])

  const reset = useCallback(() => {
    generation.current += 1
    setById({})
    setIds([])
    setLoaded(false)
    setLoading(false)
    setLoadError(null)
    setCoverBusyId(null)
    loadInflight.current = null
  }, [])

  useEffect(() => {
    if (!ready) reset()
  }, [ready, reset])

  const value = useMemo<ThingsValue>(() => {
    const things = ids.map((id) => byId[id]).filter((thing): thing is ThingView => Boolean(thing))
    return {
      byId,
      things,
      ready,
      loaded,
      loading,
      loadError,
      coverBusyId,
      async ensureThings() {
        if (!ready || !db || !user) return
        if (loaded) return
        if (loadInflight.current) return loadInflight.current
        const uid = user.uid
        const gen = generation.current
        let work!: Promise<void>
        work = (async () => {
          setLoading(true)
          setLoadError(null)
          try {
            const views = await fetchUserThings(db, uid)
            if (gen !== generation.current) return
            setById((current) => {
              const next = { ...current }
              for (const view of views) next[view.id] = view
              return next
            })
            setIds((current) => {
              const fetched = views.map((view) => view.id)
              const extras = current.filter((id) => !fetched.includes(id))
              return [...extras, ...fetched]
            })
            setLoaded(true)
          } catch (error) {
            if (gen !== generation.current) return
            setLoadError(error instanceof Error ? error.message : 'Could not load your things.')
            throw error
          } finally {
            if (gen === generation.current) setLoading(false)
            if (loadInflight.current === work) loadInflight.current = null
          }
        })()
        loadInflight.current = work
        return work
      },
      async createThing(input) {
        if (!db || !user) throw new Error('Sign in with Google to add a thing.')
        const { thing, entryId } = await createThingWithEntry(db, user.uid, input)
        void AsyncStorage.setItem(LAST_THING_KIND_KEY, thing.kind)
        putThing(thing, true)
        setLoaded(true)
        try {
          await entries.showSavedEntry(entryId)
        } catch (error) {
          console.warn('[total-recall] thing was added, but the timeline entry was not shown yet:', error)
        }
        return thing
      },
      async updateThing(thingId, patch) {
        if (!db || !user) throw new Error('Sign in with Google to edit a thing.')
        const prev = byId[thingId]
        const next = await updateThingDoc(db, thingId, patch)
        if (prev) putThing({ ...prev, ...next, updatedAt: new Date() }, true)
        if (prev && prev.name !== next.name) void entries.reindexLinkedEntries(thingId)
      },
      async setCover(thingId, body) {
        if (!db || !user) throw new Error('Sign in with Google to add a photo.')
        if (!storage) throw new Error('Photo storage is not configured.')
        setCoverBusyId(thingId)
        try {
          const cover = await uploadThingCover(db, storage, user.uid, thingId, body)
          const prev = byId[thingId]
          if (prev) putThing({ ...prev, ...cover, updatedAt: new Date() }, true)
        } finally {
          setCoverBusyId(null)
        }
      },
      async removeCover(thingId) {
        if (!db || !user) throw new Error('Sign in with Google to edit a thing.')
        const prev = byId[thingId]
        setCoverBusyId(thingId)
        try {
          await clearThingCover(db, storage ?? undefined, thingId, prev?.imagePath ?? null)
          if (prev) putThing({ ...prev, imageUrl: null, imagePath: null, updatedAt: new Date() }, true)
        } finally {
          setCoverBusyId(null)
        }
      },
      async deleteThing(thingId) {
        const res = await createNativeApi().deleteThing(thingId)
        setById((current) => {
          const next = { ...current }
          delete next[thingId]
          return next
        })
        setIds((current) => current.filter((id) => id !== thingId))
        entries.stripThingFromCache(thingId)
        void entries.reindexEntryIds(res.entryIds ?? [])
      },
      async readLastKind() {
        const stored = await AsyncStorage.getItem(LAST_THING_KIND_KEY)
        return thingKindFromStored(stored)
      },
    }
  }, [byId, coverBusyId, db, entries, ids, loadError, loaded, loading, putThing, ready, storage, user])

  return <ThingsContext.Provider value={value}>{children}</ThingsContext.Provider>
}

export function useThings() {
  const value = useContext(ThingsContext)
  if (!value) throw new Error('useThings must be used within ThingsProvider')
  return value
}
