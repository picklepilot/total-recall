import { isChatUiTableBlock, type ChatUiTableBlock } from '@total-recall/domain/types/chat-ui'

export interface DeleteEntryResult {
  result: 'deleted' | 'tombstoned'
  deletedIds: string[]
  rootId: string
}

export interface ReindexResult {
  indexed: number
  skipped: number
  failed: number
  hasMore: boolean
  firstError?: string
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export type ChatStreamEvent = {
  text?: string
  ui?: ChatUiTableBlock
  done?: boolean
}

export interface ApiClientOptions {
  /** Origin of the Nuxt server. Empty string uses the current origin. */
  baseUrl?: string
  getIdToken: () => Promise<string | null>
  fetch?: typeof fetch
}

async function errorFrom(res: Response): Promise<Error> {
  const raw = await res.text().catch(() => '')
  let message = res.statusText || 'Request failed'
  try {
    const body = JSON.parse(raw) as { statusMessage?: string; message?: string }
    message = body.statusMessage || body.message || message
  } catch {
    if (raw) message = raw.slice(0, 200)
  }
  return new Error(message)
}

export function parseSseChunk(buffer: string, onEvent: (event: ChatStreamEvent) => void): string {
  const chunks = buffer.split(/\n\n/)
  const rest = chunks.pop() ?? ''
  for (const block of chunks) {
    const lines = block.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
    const dataLine = lines.find((line) => /^data:\s?/.test(line))
    if (!dataLine) continue
    const json = dataLine.replace(/^data:\s?/, '').trim()
    try {
      const evt = JSON.parse(json) as { t?: string; done?: boolean; ui?: unknown }
      const event: ChatStreamEvent = {}
      if (evt.ui !== undefined && isChatUiTableBlock(evt.ui)) event.ui = evt.ui
      if (evt.t) event.text = evt.t
      if (evt.done) event.done = true
      if (event.ui || event.text || event.done) onEvent(event)
    } catch {
      /* ignore malformed frames */
    }
  }
  return rest
}

export function createApiClient(options: ApiClientOptions) {
  const base = (options.baseUrl ?? '').replace(/\/$/, '')
  const request = options.fetch ?? fetch

  async function authHeaders(json = false): Promise<Record<string, string>> {
    const token = await options.getIdToken()
    return {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(json ? { 'Content-Type': 'application/json' } : {}),
    }
  }

  async function post<T>(path: string, body: unknown): Promise<T> {
    const res = await request(`${base}${path}`, {
      method: 'POST',
      headers: await authHeaders(true),
      body: JSON.stringify(body),
    })
    if (!res.ok) throw await errorFrom(res)
    return (await res.json()) as T
  }

  return {
    indexEntry(entryId: string) {
      return post<{ ok?: boolean }>('/api/entries/index', { entryId })
    },
    deleteEntry(entryId: string) {
      return post<DeleteEntryResult>('/api/entries/delete', { entryId })
    },
    deleteThing(thingId: string) {
      return post<{ ok: boolean; entryIds: string[] }>('/api/things/delete', { thingId })
    },
    backfillThreads() {
      return post<unknown>('/api/entries/backfill-threads', {})
    },
    reindexAll(force = false) {
      return post<ReindexResult>('/api/entries/reindex-all', { force })
    },
    async linkPreview(url: string) {
      const res = await request(`${base}/api/link-preview?url=${encodeURIComponent(url)}`, {
        headers: await authHeaders(false),
      })
      if (!res.ok) throw await errorFrom(res)
      return (await res.json()) as {
        title: string | null
        description: string | null
        image: string | null
        siteName: string | null
        url: string
      }
    },
    async streamChat(messages: ChatMessage[], onEvent: (event: ChatStreamEvent) => void) {
      const res = await request(`${base}/api/chat-stream`, {
        method: 'POST',
        headers: await authHeaders(true),
        body: JSON.stringify({ messages }),
      })
      if (!res.ok) throw await errorFrom(res)
      const reader = res.body?.getReader()
      if (!reader) throw new Error('No response body')
      const decoder = new TextDecoder()
      let buffer = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        buffer = parseSseChunk(buffer, onEvent)
      }
      buffer += decoder.decode()
      if (buffer.trim()) parseSseChunk(`${buffer}\n\n`, onEvent)
    },
  }
}

export type ApiClient = ReturnType<typeof createApiClient>
