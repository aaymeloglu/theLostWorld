/**
 * Minimal client for TypeSafe AI's System One endpoint (the "Jev" model).
 *
 * Jev is not a text model. It takes a JSON `state` plus a map of predefined
 * questions and returns typed answers: a Choice picks one option and reports a
 * probability per option plus a confidence; a Noul returns P(yes).
 *
 * In the browser the request goes to a same-origin proxy that adds the API key
 * server-side: `/jev/v1/systemone` (Vite dev proxy, see vite.config.ts) or
 * `/api/jev` (Vercel Edge Function, see api/jev.ts). The optional `apiKey` is
 * only for direct use from Node.
 */

export interface JevChoiceQuestion {
  type: 'choice'
  instructions: string
  /** option id -> description. Up to 255 options. */
  criteria: Record<string, string>
}

export interface JevNoulQuestion {
  type: 'noul'
  instructions: string
  criteria?: { true: string; false: string }
}

export type JevQuestion = JevChoiceQuestion | JevNoulQuestion

export interface JevChoiceAnswer {
  type: 'choice'
  choice: string
  confidence: number
  probabilities: Record<string, number>
}

export interface JevNoulAnswer {
  type: 'noul'
  noul: number
}

export type JevAnswer = JevChoiceAnswer | JevNoulAnswer

export interface JevResponse {
  model: string
  answers: Record<string, JevAnswer>
  usage?: { input_tokens: number; output_tokens: number }
}

export interface JevClient {
  ask(state: unknown, questions: Record<string, JevQuestion>): Promise<JevResponse>
}

export interface JevClientOptions {
  /** Full endpoint URL. Default '/jev/v1/systemone' (Vite dev proxy). */
  endpoint?: string
  /** Model id. Pin a version when tuning thresholds; default 'jev-latest'. */
  model?: string
  /** Direct API key (Node only). Omit in the browser; the proxy adds it. */
  apiKey?: string
  fetchFn?: typeof fetch
  timeoutMs?: number
}

export class JevError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'JevError'
    this.status = status
  }
}

export function createJevClient(options: JevClientOptions = {}): JevClient {
  const endpoint = options.endpoint ?? '/jev/v1/systemone'
  const model = options.model ?? 'jev-latest'
  const fetchFn = options.fetchFn ?? fetch
  const timeoutMs = options.timeoutMs ?? 8000

  return {
    async ask(state, questions) {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (options.apiKey) headers.Authorization = `Bearer ${options.apiKey}`

      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeoutMs)
      try {
        const res = await fetchFn(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({ state, model, questions }),
          signal: controller.signal,
        })
        if (!res.ok) {
          const text = await res.text().catch(() => '')
          throw new JevError(res.status, `Jev request failed (${res.status}): ${text.slice(0, 200)}`)
        }
        const body = (await res.json()) as JevResponse
        if (!body || typeof body !== 'object' || !body.answers) {
          throw new JevError(res.status, 'Jev response missing answers')
        }
        return body
      } finally {
        clearTimeout(timer)
      }
    },
  }
}
