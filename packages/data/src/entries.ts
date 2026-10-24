import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
  type QueryDocumentSnapshot,
} from 'firebase/firestore'
import type { EntryImportDraft } from '@total-recall/domain/import/types'
import { threadFieldsForNewEntry } from '@total-recall/domain/entryThreads'
import { normalizeThingIds } from '@total-recall/domain/thingKinds'
import type { EntryView, EntryWidget, ImportMeta } from '@total-recall/domain/types/entry'
import { mapEntryDoc, type EntrySnapshot } from './mapDocs'

export const TIMELINE_PAGE_SIZE = 30

export interface ImportDraftsResult {
  imported: number
  skippedDuplicate: number
  failed: number
  errors: { index: number; message: string }[]
  /** When true, no writes or embeddings were performed (duplicate checks only). */
  dryRun?: boolean
}

export interface EntryPage {
  entries: EntryView[]
  cursor: QueryDocumentSnapshot | null
  hasMore: boolean
}

export interface NewEntryInput {
  contentJson: string
  contentText: string
  tags: string[]
  widgets?: EntryWidget[]
  thingIds?: string[]
  parentId?: string | null
}

export interface CreatedEntry {
  id: string
  view: EntryView | null
}

function ownedEntries(uid: string, docs: { id: string; data: () => unknown }[]): EntryView[] {
  const list: EntryView[] = []
  for (const row of docs) {
    const data = row.data() as EntrySnapshot
    if (data.userId === uid) list.push(mapEntryDoc(row.id, data))
  }
  return list
}

export async function fetchRootEntriesPage(
  db: Firestore,
  uid: string,
  cursor: QueryDocumentSnapshot | null,
): Promise<EntryPage> {
  const constraints = [
    where('userId', '==', uid),
    where('parentId', '==', null),
    orderBy('createdAt', 'desc'),
    ...(cursor ? [startAfter(cursor)] : []),
    limit(TIMELINE_PAGE_SIZE),
  ]
  const snap = await getDocs(query(collection(db, 'entries'), ...constraints))
  const entries = ownedEntries(uid, snap.docs)
  return {
    entries,
    cursor: snap.docs.at(-1) ?? cursor,
    hasMore: snap.size === TIMELINE_PAGE_SIZE,
  }
}

export async function fetchThreadEntries(db: Firestore, uid: string, rootId: string): Promise<EntryView[]> {
  const snap = await getDocs(
    query(collection(db, 'entries'), where('userId', '==', uid), where('rootId', '==', rootId)),
  )
  return ownedEntries(uid, snap.docs)
}

export async function fetchEntryById(db: Firestore, uid: string, id: string): Promise<EntryView | null> {
  const snap = await getDoc(doc(db, 'entries', id))
  if (!snap.exists()) return null
  const data = snap.data() as EntrySnapshot
  if (data.userId !== uid) return null
  return mapEntryDoc(snap.id, data)
}

export async function hasAnyEntry(db: Firestore, uid: string): Promise<boolean> {
  const snap = await getDocs(query(collection(db, 'entries'), where('userId', '==', uid), limit(1)))
  return !snap.empty
}

export async function createEntry(db: Firestore, uid: string, payload: NewEntryInput): Promise<CreatedEntry> {
  const docRef = doc(collection(db, 'entries'))

  let parent: ({ id: string } & EntrySnapshot) | null = null
  if (payload.parentId) {
    const parentSnap = await getDoc(doc(db, 'entries', payload.parentId))
    if (!parentSnap.exists()) throw new Error('The entry you are replying to no longer exists.')
    const parentData = parentSnap.data() as EntrySnapshot
    if (parentData.deleted) throw new Error('You cannot continue a deleted entry.')
    parent = { id: parentSnap.id, ...parentData }
  }

  const thread = threadFieldsForNewEntry(docRef.id, parent)
  const thingIds = normalizeThingIds(payload.thingIds)
  const batch = writeBatch(db)
  batch.set(docRef, {
    userId: uid,
    contentJson: payload.contentJson,
    contentText: payload.contentText,
    tags: payload.tags,
    ...(thingIds.length ? { thingIds } : {}),
    ...(payload.widgets?.length ? { widgets: payload.widgets } : {}),
    ...thread,
    ...(thread.parentId ? {} : { replyCount: 0 }),
    createdAt: serverTimestamp(),
  })
  if (parent) {
    batch.update(doc(db, 'entries', thread.rootId), { replyCount: increment(1) })
  }
  await batch.commit()

  const createdSnap = await getDoc(docRef)
  const view = createdSnap.exists() ? mapEntryDoc(docRef.id, createdSnap.data() as EntrySnapshot) : null
  return { id: docRef.id, view }
}

export async function hasExistingImport(db: Firestore, uid: string, source: string, externalId: string) {
  const snap = await getDocs(
    query(
      collection(db, 'entries'),
      where('userId', '==', uid),
      where('importMeta.source', '==', source),
      where('importMeta.externalId', '==', externalId),
      limit(1),
    ),
  )
  return !snap.empty
}

export async function createImportedEntry(
  db: Firestore,
  uid: string,
  payload: {
    contentJson: string
    contentText: string
    tags: string[]
    createdAt: Date
    widgets?: EntryWidget[]
    importMeta?: ImportMeta
  },
): Promise<string> {
  const docRef = doc(collection(db, 'entries'))
  await setDoc(docRef, {
    userId: uid,
    contentJson: payload.contentJson,
    contentText: payload.contentText,
    tags: payload.tags,
    createdAt: Timestamp.fromDate(payload.createdAt),
    ...(payload.widgets?.length ? { widgets: payload.widgets } : {}),
    ...(payload.importMeta ? { importMeta: payload.importMeta } : {}),
    ...threadFieldsForNewEntry(docRef.id, null),
    replyCount: 0,
  })
  return docRef.id
}

export async function importDrafts(
  db: Firestore,
  uid: string,
  drafts: EntryImportDraft[],
  options?: {
    throttleMs?: number
    dryRun?: boolean
    onProgress?: (progress: { current: number; total: number }) => void
    onCreated?: (entryId: string) => Promise<void>
  },
): Promise<ImportDraftsResult> {
  const dryRun = Boolean(options?.dryRun)
  const throttleMs = options?.throttleMs ?? (dryRun ? 80 : 450)
  const errors: { index: number; message: string }[] = []
  let imported = 0
  let skippedDuplicate = 0
  let failed = 0
  const total = drafts.length
  const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

  for (let i = 0; i < total; i++) {
    const draft = drafts[i]!
    try {
      if (draft.importMeta) {
        const exists = await hasExistingImport(db, uid, draft.importMeta.source, draft.importMeta.externalId)
        if (exists) {
          skippedDuplicate++
          options?.onProgress?.({ current: i + 1, total })
          if (i < total - 1 && throttleMs > 0) await sleep(throttleMs)
          continue
        }
      }
      if (dryRun) {
        imported++
      } else {
        const entryId = await createImportedEntry(db, uid, {
          contentJson: draft.contentJson,
          contentText: draft.contentText,
          tags: draft.tags,
          createdAt: draft.createdAt,
          widgets: draft.widgets,
          importMeta: draft.importMeta,
        })
        if (options?.onCreated) await options.onCreated(entryId)
        imported++
      }
    } catch (error) {
      failed++
      errors.push({ index: i, message: error instanceof Error ? error.message : String(error) })
    }
    options?.onProgress?.({ current: i + 1, total })
    if (i < total - 1 && throttleMs > 0) await sleep(throttleMs)
  }

  return { imported, skippedDuplicate, failed, errors, dryRun }
}

export async function setEntryThingIds(db: Firestore, entryId: string, thingIds: string[]): Promise<string[]> {
  const nextIds = normalizeThingIds(thingIds)
  await updateDoc(doc(db, 'entries', entryId), nextIds.length ? { thingIds: nextIds } : { thingIds: [] })
  return nextIds
}

export async function fetchEntriesForThing(db: Firestore, uid: string, thingId: string): Promise<EntryView[]> {
  const snap = await getDocs(
    query(
      collection(db, 'entries'),
      where('userId', '==', uid),
      where('thingIds', 'array-contains', thingId),
      orderBy('createdAt', 'desc'),
      limit(50),
    ),
  )
  return snap.docs
    .map((row) => mapEntryDoc(row.id, row.data() as EntrySnapshot))
    .filter((entry) => !entry.deleted)
}
