import { describe, expect, it } from 'vitest'
import { reshuffleDeckIfEmpty, shuffle } from '../utils'

describe('shuffle', () => {
  it('uses an injected random source without mutating the input', () => {
    const input = ['a', 'b', 'c', 'd']

    const result = shuffle(input, () => 0)

    expect(result).toEqual(['b', 'c', 'd', 'a'])
    expect(input).toEqual(['a', 'b', 'c', 'd'])
  })
})

describe('reshuffleDeckIfEmpty', () => {
  it('uses the injected random source when recycling the discard', () => {
    const deck: string[] = []
    const discard = ['a', 'b', 'c']

    reshuffleDeckIfEmpty(deck, discard, () => 0)

    expect(deck).toEqual(['b', 'c', 'a'])
    expect(discard).toEqual([])
  })
})
