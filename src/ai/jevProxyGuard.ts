/**
 * Request guard for the production Jev proxy (api/jev.ts).
 *
 * The proxy holds the TypeSafe API key, so it must only forward requests that
 * look exactly like the ones this game makes. Anything else is rejected before
 * the key is ever used. Pure and dependency-free so it can be unit tested and
 * shared with the Edge function.
 */

export const JEV_PROXY_MAX_BODY_BYTES = 16 * 1024
export const JEV_PROXY_MAX_QUESTIONS = 4
export const JEV_PROXY_MAX_OPTIONS = 255
export const JEV_PROXY_MAX_TEXT = 600
export const JEV_PROXY_MODEL = 'jev-latest'

/** Question ids JevAI uses. Anything else is not this game talking. */
export const JEV_PROXY_ALLOWED_QUESTION_IDS = new Set([
  'pick',
  'useGasBomb',
  'commitAllies',
  'startAdventure',
  'acceptTrade',
])

/** Top-level state keys JevAI sends. */
export const JEV_PROXY_ALLOWED_STATE_KEYS = new Set([
  'expedition',
  'rivals',
  'goal',
  'ruleNote',
  'battle',
  'inAdventure',
  'adventure',
  'trade',
])

export type GuardResult =
  | { ok: true; body: { state: unknown; model: string; questions: Record<string, unknown> } }
  | { ok: false; status: number; error: string }

function reject(status: number, error: string): GuardResult {
  return { ok: false, status, error }
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function isShortString(v: unknown, max = JEV_PROXY_MAX_TEXT): v is string {
  return typeof v === 'string' && v.length > 0 && v.length <= max
}

function validateQuestion(id: string, q: unknown): string | null {
  if (!JEV_PROXY_ALLOWED_QUESTION_IDS.has(id)) return `unknown question id "${id}"`
  if (!isPlainObject(q)) return `question "${id}" is not an object`
  if (!isShortString(q.instructions)) return `question "${id}" has bad instructions`

  if (q.type === 'noul') {
    if (q.criteria !== undefined) {
      if (!isPlainObject(q.criteria)) return `question "${id}" has bad criteria`
      const keys = Object.keys(q.criteria)
      if (keys.length !== 2 || !('true' in q.criteria) || !('false' in q.criteria)) {
        return `question "${id}" noul criteria must be {true,false}`
      }
      if (!isShortString(q.criteria.true) || !isShortString(q.criteria.false)) {
        return `question "${id}" has bad criteria text`
      }
    }
    return null
  }

  if (q.type === 'choice') {
    if (!isPlainObject(q.criteria)) return `question "${id}" has bad criteria`
    const entries = Object.entries(q.criteria)
    if (entries.length < 2 || entries.length > JEV_PROXY_MAX_OPTIONS) {
      return `question "${id}" has ${entries.length} options`
    }
    for (const [key, desc] of entries) {
      if (!isShortString(key, 64) || !isShortString(desc)) {
        return `question "${id}" has a bad option`
      }
    }
    return null
  }

  return `question "${id}" has unsupported type`
}

/**
 * Validate a raw request body. Returns a sanitized body to forward (the model
 * is always pinned server-side) or a rejection with an HTTP status.
 */
export function guardJevProxyRequest(rawBody: string): GuardResult {
  if (rawBody.length > JEV_PROXY_MAX_BODY_BYTES) return reject(413, 'body too large')

  let parsed: unknown
  try {
    parsed = JSON.parse(rawBody)
  } catch {
    return reject(400, 'body is not JSON')
  }
  if (!isPlainObject(parsed)) return reject(400, 'body must be an object')

  const { state, questions } = parsed
  const extraKeys = Object.keys(parsed).filter((k) => !['state', 'model', 'questions'].includes(k))
  if (extraKeys.length) return reject(400, `unexpected keys: ${extraKeys.join(',')}`)

  if (!isPlainObject(state)) return reject(400, 'state must be an object')
  const badStateKeys = Object.keys(state).filter((k) => !JEV_PROXY_ALLOWED_STATE_KEYS.has(k))
  if (badStateKeys.length) return reject(400, `unexpected state keys: ${badStateKeys.join(',')}`)

  if (!isPlainObject(questions)) return reject(400, 'questions must be an object')
  const ids = Object.keys(questions)
  if (ids.length === 0 || ids.length > JEV_PROXY_MAX_QUESTIONS) {
    return reject(400, `expected 1-${JEV_PROXY_MAX_QUESTIONS} questions`)
  }
  for (const id of ids) {
    const problem = validateQuestion(id, questions[id])
    if (problem) return reject(400, problem)
  }

  return { ok: true, body: { state, model: JEV_PROXY_MODEL, questions } }
}

/**
 * Browsers send Sec-Fetch-Site on every request. Reject anything that is not a
 * same-origin call from our own page. (Non-browser clients can spoof this; it
 * is a cheap filter, not authentication. The shape guard above is the real one.)
 */
export function isSameOriginRequest(headers: { get(name: string): string | null }): boolean {
  const site = headers.get('sec-fetch-site')
  return site === null || site === 'same-origin' || site === 'none'
}
