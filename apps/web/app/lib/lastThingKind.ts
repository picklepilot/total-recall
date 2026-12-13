import { LAST_THING_KIND_KEY, normalizeKind, thingKindById, thingKindFromStored } from '@total-recall/domain/thingKinds'

export function readLastThingKind(): string {
  if (typeof localStorage === 'undefined') return thingKindFromStored(null)
  try {
    return thingKindFromStored(localStorage.getItem(LAST_THING_KIND_KEY))
  } catch {
    return thingKindFromStored(null)
  }
}

export function writeLastThingKind(kind: string) {
  if (typeof localStorage === 'undefined') return
  const slug = normalizeKind(kind)
  if (!thingKindById(slug)) return
  try {
    localStorage.setItem(LAST_THING_KIND_KEY, slug)
  } catch {
    /* private mode */
  }
}
