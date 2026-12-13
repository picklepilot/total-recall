import type { Firestore } from 'firebase/firestore'
import type { User } from 'firebase/auth'
import type { FirebaseStorage } from 'firebase/storage'
import { createApiClient } from '@total-recall/api-client'
import {
  clearThingCover,
  createThingWithEntry,
  fetchUserThings,
  updateThingDoc,
  uploadThingCover,
} from '@total-recall/data'
import type { ThingField } from '@total-recall/domain/thingKinds'
import type { ThingView } from '@/types/thing'
import { prepareThingImage } from '@/lib/prepareThingImage'
import { writeLastThingKind } from '@/lib/lastThingKind'

let loadInflight: Promise<void> | null = null
let loadGeneration = 0

export function useThings() {
  const nuxtApp = useNuxtApp()
  const { getIdToken } = useAuth()
  const entriesApi = useEntries()
  const user = useState<User | null>('firebase-auth-user', () => null)
  const db = computed(() => nuxtApp.$firebaseDb as Firestore | undefined)
  const storage = computed(() => nuxtApp.$firebaseStorage as FirebaseStorage | undefined)
  const ready = computed(() => Boolean(nuxtApp.$firebaseReady && db.value && user.value))

  const api = () =>
    createApiClient({
      baseUrl: import.meta.client ? window.location.origin : '',
      getIdToken,
    })

  const byId = useState<Record<string, ThingView>>('things-by-id', () => ({}))
  const ids = useState<string[]>('things-ids', () => [])
  const loaded = useState('things-loaded', () => false)
  const loading = useState('things-loading', () => false)
  const loadError = useState<string | null>('things-load-error', () => null)
  const coverBusyId = useState<string | null>('things-cover-busy', () => null)

  const things = computed(() =>
    ids.value.map((id) => byId.value[id]).filter((thing): thing is ThingView => Boolean(thing)),
  )

  function putThing(view: ThingView, front = false) {
    byId.value = { ...byId.value, [view.id]: view }
    const rest = ids.value.filter((id) => id !== view.id)
    ids.value = front || !ids.value.includes(view.id) ? [view.id, ...rest] : ids.value
  }

  function resetCache() {
    loadGeneration += 1
    byId.value = {}
    ids.value = []
    loaded.value = false
    loading.value = false
    loadError.value = null
    coverBusyId.value = null
    loadInflight = null
  }

  watch(ready, (ok) => {
    if (!ok) resetCache()
  })

  async function ensureThings() {
    if (!ready.value || !db.value || !user.value) return
    if (loaded.value) return
    if (loadInflight) return loadInflight
    const uid = user.value.uid
    const firestore = db.value
    const generation = loadGeneration
    const work = (async () => {
      loading.value = true
      loadError.value = null
      try {
        const views = await fetchUserThings(firestore, uid)
        if (generation !== loadGeneration) return
        const next = { ...byId.value }
        for (const view of views) next[view.id] = view
        byId.value = next
        const fetched = views.map((view) => view.id)
        const extras = ids.value.filter((id) => !fetched.includes(id))
        ids.value = [...extras, ...fetched]
        loaded.value = true
      } catch (error) {
        if (generation !== loadGeneration) return
        loadError.value = error instanceof Error ? error.message : 'Could not load your things.'
        throw error
      } finally {
        if (generation === loadGeneration) loading.value = false
        if (loadInflight === work) loadInflight = null
      }
    })()
    loadInflight = work
    return work
  }

  async function createThing(input: { name: string; kind: string }): Promise<ThingView> {
    if (!db.value || !user.value) throw new Error('Sign in with Google to add a thing.')
    const { thing, entryId } = await createThingWithEntry(db.value, user.value.uid, input)
    writeLastThingKind(thing.kind)
    putThing(thing, true)
    loaded.value = true
    try {
      await entriesApi.showSavedEntry(entryId)
    } catch (error) {
      console.warn('[total-recall] thing was added, but the timeline entry was not shown yet:', error)
    }
    return thing
  }

  async function updateThing(
    thingId: string,
    patch: { name: string; kind: string; summary: string; fields: ThingField[] },
  ) {
    if (!db.value || !user.value) throw new Error('Sign in with Google to edit a thing.')
    const prev = byId.value[thingId]
    const next = await updateThingDoc(db.value, thingId, patch)
    if (prev) putThing({ ...prev, ...next, updatedAt: new Date() }, true)
    if (prev && prev.name !== next.name) void entriesApi.reindexLinkedEntries(thingId)
  }

  async function setCover(thingId: string, file: File) {
    if (!db.value || !user.value) throw new Error('Sign in with Google to add a photo.')
    if (!storage.value) throw new Error('Photo storage is not configured.')
    coverBusyId.value = thingId
    try {
      const blob = await prepareThingImage(file)
      const cover = await uploadThingCover(db.value, storage.value, user.value.uid, thingId, blob)
      const prev = byId.value[thingId]
      if (prev) putThing({ ...prev, ...cover, updatedAt: new Date() }, true)
    } finally {
      coverBusyId.value = null
    }
  }

  async function removeCover(thingId: string) {
    if (!db.value || !user.value) throw new Error('Sign in with Google to edit a thing.')
    const prev = byId.value[thingId]
    coverBusyId.value = thingId
    try {
      await clearThingCover(db.value, storage.value, thingId, prev?.imagePath ?? null)
      if (prev) putThing({ ...prev, imageUrl: null, imagePath: null, updatedAt: new Date() }, true)
    } finally {
      coverBusyId.value = null
    }
  }

  async function deleteThing(thingId: string) {
    const res = await api().deleteThing(thingId)
    const next = { ...byId.value }
    delete next[thingId]
    byId.value = next
    ids.value = ids.value.filter((id) => id !== thingId)
    entriesApi.stripThingFromCache(thingId)
    void entriesApi.reindexEntryIds(res.entryIds ?? [])
  }

  return {
    byId,
    things,
    ready,
    loaded,
    loading,
    loadError,
    coverBusyId,
    ensureThings,
    createThing,
    updateThing,
    setCover,
    removeCover,
    deleteThing,
  }
}
