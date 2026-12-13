import {
  collection,
  deleteField,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { deleteObject, getDownloadURL, ref as storageRef, uploadBytes, type FirebaseStorage } from 'firebase/storage'
import { threadFieldsForNewEntry } from '@total-recall/domain/entryThreads'
import { entryDraftForNewThing } from '@total-recall/domain/thingEntry'
import { fieldsFromKind, normalizeKind, normalizeThingFields, type ThingField } from '@total-recall/domain/thingKinds'
import type { ThingView } from '@total-recall/domain/types/thing'
import { mapThingDoc } from './mapDocs'

export const thingCoverPath = (uid: string, thingId: string) => `users/${uid}/things/${thingId}/cover`

export async function fetchUserThings(db: Firestore, uid: string): Promise<ThingView[]> {
  const snap = await getDocs(
    query(collection(db, 'things'), where('userId', '==', uid), orderBy('updatedAt', 'desc')),
  )
  return snap.docs.map((row) => mapThingDoc(row.id, row.data() as Parameters<typeof mapThingDoc>[1]))
}

export async function createThingWithEntry(
  db: Firestore,
  uid: string,
  input: { name: string; kind: string },
): Promise<{ thing: ThingView; entryId: string }> {
  const name = input.name.trim()
  if (!name) throw new Error('Give it a name.')
  const kind = normalizeKind(input.kind)
  const thingRef = doc(collection(db, 'things'))
  const entryRef = doc(collection(db, 'entries'))
  const fields = fieldsFromKind(kind)
  const draft = entryDraftForNewThing({ id: thingRef.id, name, kind, fields })
  const now = new Date()
  const batch = writeBatch(db)
  batch.set(thingRef, {
    userId: uid,
    name,
    kind,
    summary: '',
    fields,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  batch.set(entryRef, {
    userId: uid,
    contentJson: draft.contentJson,
    contentText: draft.contentText,
    tags: draft.tags,
    thingIds: draft.thingIds,
    ...threadFieldsForNewEntry(entryRef.id, null),
    replyCount: 0,
    createdAt: serverTimestamp(),
  })
  await batch.commit()
  return {
    entryId: entryRef.id,
    thing: {
      id: thingRef.id,
      userId: uid,
      name,
      kind,
      summary: '',
      imageUrl: null,
      imagePath: null,
      fields,
      identifiers: [],
      createdAt: now,
      updatedAt: now,
    },
  }
}

export async function updateThingDoc(
  db: Firestore,
  thingId: string,
  patch: { name: string; kind: string; summary: string; fields: ThingField[] },
): Promise<{ name: string; kind: string; summary: string; fields: ThingField[] }> {
  const name = patch.name.trim()
  if (!name) throw new Error('Give it a name.')
  const kind = normalizeKind(patch.kind)
  const summary = patch.summary.trim()
  const fields = normalizeThingFields(patch.fields)
  await updateDoc(doc(db, 'things', thingId), {
    name,
    kind,
    summary,
    fields,
    updatedAt: serverTimestamp(),
  })
  return { name, kind, summary, fields }
}

export async function uploadThingCover(
  db: Firestore,
  storage: FirebaseStorage,
  uid: string,
  thingId: string,
  body: Blob | Uint8Array,
): Promise<{ imageUrl: string; imagePath: string }> {
  const path = thingCoverPath(uid, thingId)
  const objectRef = storageRef(storage, path)
  await uploadBytes(objectRef, body, {
    contentType: 'image/jpeg',
    cacheControl: 'private, max-age=0',
  })
  const url = await getDownloadURL(objectRef)
  const imageUrl = `${url}&v=${Date.now()}`
  await updateDoc(doc(db, 'things', thingId), {
    imageUrl,
    imagePath: path,
    updatedAt: serverTimestamp(),
  })
  return { imageUrl, imagePath: path }
}

export async function clearThingCover(
  db: Firestore,
  storage: FirebaseStorage | undefined,
  thingId: string,
  imagePath: string | null,
): Promise<void> {
  if (storage && imagePath) {
    try {
      await deleteObject(storageRef(storage, imagePath))
    } catch (error) {
      console.warn('[total-recall] cover delete failed:', error)
    }
  }
  await updateDoc(doc(db, 'things', thingId), {
    imageUrl: deleteField(),
    imagePath: deleteField(),
    updatedAt: serverTimestamp(),
  })
}
