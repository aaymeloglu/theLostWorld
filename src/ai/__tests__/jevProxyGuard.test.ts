import { describe, it, expect } from 'vitest'
import {
  guardJevProxyRequest,
  isSameOriginRequest,
  JEV_PROXY_MAX_BODY_BYTES,
} from '../jevProxyGuard'

const goodChoice = {
  state: { expedition: { name: 'Bot' }, rivals: [], goal: 'win' },
  model: 'jev-1.13.0',
  questions: {
    pick: { type: 'choice', instructions: 'Which hex?', criteria: { camp: 'Base Camp', hex_1_1: 'Open ground' } },
  },
}

const goodNouls = {
  state: { battle: { creature: 'T-Rex' }, expedition: {}, rivals: [], inAdventure: null },
  model: 'jev-latest',
  questions: {
    useGasBomb: { type: 'noul', instructions: 'Use it?', criteria: { true: 'yes', false: 'no' } },
    commitAllies: { type: 'noul', instructions: 'Commit?' },
  },
}

describe('guardJevProxyRequest', () => {
  it('accepts the hex-move Choice shape and pins the model', () => {
    const r = guardJevProxyRequest(JSON.stringify(goodChoice))
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.body.model).toBe('jev-latest')
      expect(r.body.state).toEqual(goodChoice.state)
      expect(Object.keys(r.body.questions)).toEqual(['pick'])
    }
  })

  it('accepts the combat Noul pair', () => {
    expect(guardJevProxyRequest(JSON.stringify(goodNouls)).ok).toBe(true)
  })

  it('accepts the trade-offer Noul', () => {
    expect(guardJevProxyRequest(JSON.stringify({
      state: { expedition: {}, rivals: [], trade: { offeredBy: 'Alice' }, ruleNote: 'r' },
      model: 'jev-latest',
      questions: {
        acceptTrade: { type: 'noul', instructions: 'Accept?', criteria: { true: 'yes', false: 'no' } },
      },
    })).ok).toBe(true)
  })

  it('rejects non-JSON and non-object bodies', () => {
    expect(guardJevProxyRequest('not json')).toMatchObject({ ok: false, status: 400 })
    expect(guardJevProxyRequest('[1,2]')).toMatchObject({ ok: false, status: 400 })
  })

  it('rejects oversized bodies', () => {
    const big = JSON.stringify({ ...goodChoice, state: { goal: 'x'.repeat(JEV_PROXY_MAX_BODY_BYTES) } })
    expect(guardJevProxyRequest(big)).toMatchObject({ ok: false, status: 413 })
  })

  it('rejects unknown question ids (no general-purpose Jev access)', () => {
    const body = { ...goodChoice, questions: { classify_email: goodChoice.questions.pick } }
    expect(guardJevProxyRequest(JSON.stringify(body))).toMatchObject({ ok: false, status: 400 })
  })

  it('rejects score questions and unknown types', () => {
    const body = { ...goodChoice, questions: { pick: { type: 'score', instructions: 'Rate', criteria: ['a', 'b'] } } }
    expect(guardJevProxyRequest(JSON.stringify(body))).toMatchObject({ ok: false, status: 400 })
  })

  it('rejects unexpected state keys and top-level keys', () => {
    expect(guardJevProxyRequest(JSON.stringify({ ...goodChoice, state: { email: 'hi' } })))
      .toMatchObject({ ok: false, status: 400 })
    expect(guardJevProxyRequest(JSON.stringify({ ...goodChoice, extra: 1 })))
      .toMatchObject({ ok: false, status: 400 })
  })

  it('rejects too many questions, too few options, and long text', () => {
    const many = { ...goodChoice, questions: Object.fromEntries(['pick', 'useGasBomb', 'commitAllies', 'startAdventure', 'pick2'].map((id) => [id, { type: 'noul', instructions: 'q' }])) }
    expect(guardJevProxyRequest(JSON.stringify(many))).toMatchObject({ ok: false, status: 400 })
    const one = { ...goodChoice, questions: { pick: { type: 'choice', instructions: 'q', criteria: { only: 'one' } } } }
    expect(guardJevProxyRequest(JSON.stringify(one))).toMatchObject({ ok: false, status: 400 })
    const long = { ...goodChoice, questions: { pick: { type: 'choice', instructions: 'x'.repeat(601), criteria: { a: 'A', b: 'B' } } } }
    expect(guardJevProxyRequest(JSON.stringify(long))).toMatchObject({ ok: false, status: 400 })
  })
})

describe('isSameOriginRequest', () => {
  const headers = (site: string | null) => ({ get: (n: string) => (n === 'sec-fetch-site' ? site : null) })
  it('allows same-origin, direct, and header-less requests', () => {
    expect(isSameOriginRequest(headers('same-origin'))).toBe(true)
    expect(isSameOriginRequest(headers('none'))).toBe(true)
    expect(isSameOriginRequest(headers(null))).toBe(true)
  })
  it('blocks cross-site and same-site requests', () => {
    expect(isSameOriginRequest(headers('cross-site'))).toBe(false)
    expect(isSameOriginRequest(headers('same-site'))).toBe(false)
  })
})
