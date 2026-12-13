import type { EntryDoc, EntryView, LinkPreview } from '@total-recall/domain/types/entry'
import { coalesceEntryWidgetsWithLegacyLink } from '@total-recall/domain/entryWidgetsNormalize'
import { normalizeThreadFields } from '@total-recall/domain/entryThreads'
import { normalizeThingIds } from '@total-recall/domain/thingKinds'
import type { ThingDoc, ThingIdentifier, ThingView } from '@total-recall/domain/types/thing'
import { normalizeThingFields } from '@total-recall/domain/thingKinds'

/** Firestore rows may include legacy `url` / `linkPreview` before link widgets. */
export type EntrySnapshot = EntryDoc & {
  url?: string | null
  linkPreview?: LinkPreview | null
  deleted?: boolean
}

export function mapEntryDoc(id: string, data: EntrySnapshot): EntryView {
  const created = data.createdAt?.toDate?.() ?? new Date()
  const merged = coalesceEntryWidgetsWithLegacyLink(data.widgets, data.url, data.linkPreview)
  return {
    id,
    userId: data.userId,
    contentJson: data.contentJson,
    contentText: data.contentText,
    tags: data.tags ?? [],
    thingIds: normalizeThingIds(data.thingIds),
    createdAt: created,
    widgets: merged.length ? merged : undefined,
    importMeta: data.importMeta,
    ...normalizeThreadFields(id, data),
    deleted: Boolean(data.deleted),
    replyCount: typeof data.replyCount === 'number' ? data.replyCount : 0,
  }
}

function toDate(value: { toDate?: () => Date } | undefined, fallback: Date): Date {
  if (value && typeof value.toDate === 'function') return value.toDate()
  return fallback
}

export function mapThingDoc(id: string, data: Partial<ThingDoc>): ThingView {
  const now = new Date()
  const identifiers: ThingIdentifier[] = Array.isArray(data.identifiers)
    ? data.identifiers.flatMap((item) => {
        if (!item || typeof item.scheme !== 'string' || typeof item.value !== 'string') return []
        const scheme = item.scheme.trim()
        const value = item.value.trim()
        return scheme && value ? [{ scheme, value }] : []
      })
    : []
  return {
    id,
    userId: data.userId ?? '',
    name: (data.name ?? '').trim() || 'Untitled',
    kind: (data.kind ?? 'other').trim() || 'other',
    summary: (data.summary ?? '').trim(),
    imageUrl: data.imageUrl?.trim() || null,
    imagePath: data.imagePath?.trim() || null,
    fields: normalizeThingFields(data.fields),
    identifiers,
    createdAt: toDate(data.createdAt, now),
    updatedAt: toDate(data.updatedAt, now),
  }
}
