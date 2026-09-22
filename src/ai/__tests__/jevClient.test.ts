import { describe, it, expect, vi } from 'vitest'
import { createJevClient, JevError } from '../jevClient'

function fakeFetch(status: number, body: unknown) {
  return vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  })) as unknown as typeof fetch
}

describe('createJevClient', () => {
  it('posts state + questions to the endpoint and returns answers', async () => {
    const fetchFn = fakeFetch(200, {
      model: 'jev-1.13.0',
      answers: { pick: { type: 'choice', choice: 'a', confidence: 0.9, probabilities: { a: 0.9, b: 0.1 } } },
    })
    const client = createJevClient({ fetchFn })
    const res = await client.ask({ hello: 'world' }, {
      pick: { type: 'choice', instructions: 'Pick', criteria: { a: 'A', b: 'B' } },
    })

    expect(res.answers.pick).toMatchObject({ type: 'choice', choice: 'a' })
    const [url, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/jev/v1/systemone')
    expect(init.method).toBe('POST')
    const sent = JSON.parse(init.body as string)
    expect(sent.model).toBe('jev-latest')
    expect(sent.state).toEqual({ hello: 'world' })
    expect(sent.questions.pick.type).toBe('choice')
    // No key in the browser path: the dev proxy adds it.
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined()
  })

  it('sends a bearer token when an apiKey is given (Node use)', async () => {
    const fetchFn = fakeFetch(200, { model: 'x', answers: {} })
    const client = createJevClient({ endpoint: 'https://api.example/v1/systemone', apiKey: 'sk-test', fetchFn })
    await client.ask('s', { q: { type: 'noul', instructions: 'Yes?' } })
    const [, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit]
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer sk-test')
  })

  it('throws JevError with the status on a non-2xx response', async () => {
    const client = createJevClient({ fetchFn: fakeFetch(401, { detail: 'nope' }) })
    await expect(client.ask('s', { q: { type: 'noul', instructions: 'Yes?' } })).rejects.toBeInstanceOf(JevError)
    await expect(client.ask('s', { q: { type: 'noul', instructions: 'Yes?' } })).rejects.toMatchObject({ status: 401 })
  })

  it('throws when the body has no answers', async () => {
    const client = createJevClient({ fetchFn: fakeFetch(200, { model: 'x' }) })
    await expect(client.ask('s', { q: { type: 'noul', instructions: 'Yes?' } })).rejects.toThrow('missing answers')
  })
})
