import type { EntryWidget, LinkPreview, LinkWidget } from './types/entry'

/** Maps optional compose-time fields into `EntryWidget[]` for `addEntry`. */
export function buildWidgetsFromComposeForm(state: {
  starRating: number
  link: { url: string; preview: LinkPreview | null } | null
}): EntryWidget[] | undefined {
  const out: EntryWidget[] = []
  const url = state.link?.url?.trim()
  if (url) {
    out.push({ type: 'link', url, preview: state.link?.preview ?? null })
  }
  if (state.starRating > 0) {
    out.push({ type: 'starRating', value: state.starRating })
  }
  return out.length ? out : undefined
}

export function partitionEntryWidgets(widgets: EntryWidget[] | null | undefined): {
  withoutLink: EntryWidget[]
  linksOnly: LinkWidget[]
} {
  const list = widgets ?? []
  const withoutLink: EntryWidget[] = []
  const linksOnly: LinkWidget[] = []
  for (const widget of list) {
    if (widget.type === 'link') linksOnly.push(widget)
    else withoutLink.push(widget)
  }
  return { withoutLink, linksOnly }
}
