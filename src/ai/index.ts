/**
 * Default AI opponent factory.
 *
 * Jev decisions always go through a same-origin proxy that holds the key:
 * - dev server: `/jev/v1/systemone` (vite.config.ts), only when the server
 *   was started with TYPESAFE_API_KEY, else RandomAI
 * - production (Vercel): `/api/jev` Edge Function; if it is not configured the
 *   JevAI disables itself after a few failures and RandomAI takes over
 */

import { RandomAI, type AIDecision } from './aiPlayer'
import { JevAI } from './jevAI'
import { createJevClient } from './jevClient'

export type { AIDecision } from './aiPlayer'
export { RandomAI } from './aiPlayer'
export { JevAI } from './jevAI'

export function isDevJevProxyEnabled(): boolean {
  return import.meta.env.VITE_JEV_ENABLED === true || import.meta.env.VITE_JEV_ENABLED === 'true'
}

export function createDefaultAI(): AIDecision {
  const fallback = new RandomAI()
  if (import.meta.env.DEV) {
    if (!isDevJevProxyEnabled()) return fallback
    return new JevAI({ client: createJevClient({ endpoint: '/jev/v1/systemone' }), fallback })
  }
  return new JevAI({ client: createJevClient({ endpoint: '/api/jev' }), fallback })
}
