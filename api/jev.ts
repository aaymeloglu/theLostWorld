/**
 * Production proxy for TypeSafe's Jev API (Vercel Edge Function).
 *
 * The browser cannot call api.typesafe.ai directly (no CORS headers) and the
 * key must never ship in the static bundle, so the game POSTs here instead.
 * The request is only forwarded if it matches the exact shape JevAI produces;
 * see src/ai/jevProxyGuard.ts. Set TYPESAFE_API_KEY in the Vercel project.
 */

import {
  JEV_PROXY_MAX_BODY_BYTES,
  guardJevProxyRequest,
  isSameOriginRequest,
} from '../src/ai/jevProxyGuard'

export const config = { runtime: 'edge' }

const UPSTREAM = 'https://api.typesafe.ai/v1/systemone'
const UPSTREAM_TIMEOUT_MS = 8000

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') {
    return json(405, { error: 'method not allowed' })
  }
  if (!isSameOriginRequest(request.headers)) {
    return json(403, { error: 'cross-site requests are not allowed' })
  }
  const declaredLength = Number(request.headers.get('content-length') ?? 0)
  if (declaredLength > JEV_PROXY_MAX_BODY_BYTES) {
    return json(413, { error: 'body too large' })
  }

  const apiKey = process.env.TYPESAFE_API_KEY
  if (!apiKey) {
    return json(503, { error: 'Jev is not configured on this deployment' })
  }

  const raw = await request.text()
  const guard = guardJevProxyRequest(raw)
  if (!guard.ok) {
    return json(guard.status, { error: guard.error })
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS)
  try {
    const upstream = await fetch(UPSTREAM, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(guard.body),
      signal: controller.signal,
    })
    const text = await upstream.text()
    return new Response(text, {
      status: upstream.status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    })
  } catch (e) {
    const aborted = e instanceof Error && e.name === 'AbortError'
    return json(aborted ? 504 : 502, { error: aborted ? 'upstream timeout' : 'upstream error' })
  } finally {
    clearTimeout(timer)
  }
}
