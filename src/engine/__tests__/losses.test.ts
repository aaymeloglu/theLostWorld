import { describe, it, expect } from 'vitest'
import { removeToolOrVP, loseAmmoOrVP, consumeAmmo } from '../losses'
import { createInitialGameState, type PlayerState } from '../gameState'

function makePlayer(overrides: Partial<PlayerState> = {}): PlayerState {
  const state = createInitialGameState({ playerCount: 1, aiPlayers: [] })
  return { ...state.players[0], ...overrides }
}

describe('removeToolOrVP', () => {
  it('removes the named tool when present', () => {
    const player = makePlayer({ tools: ['canoe', 'machete'] })
    const result = removeToolOrVP(player, 'canoe')
    expect(result).toEqual({ kind: 'tool', toolId: 'canoe' })
    expect(player.tools).toEqual(['machete'])
  })

  it('removes the first tool when none is named', () => {
    const player = makePlayer({ tools: ['machete', 'shovel'] })
    const result = removeToolOrVP(player)
    expect(result).toEqual({ kind: 'tool', toolId: 'machete' })
    expect(player.tools).toEqual(['shovel'])
  })

  it('drops a matching rifleAmmo entry when a rifle is removed (#64)', () => {
    const player = makePlayer({ tools: ['rifle', 'canoe'], rifleAmmo: [5] })
    const result = removeToolOrVP(player, 'rifle')
    expect(result).toEqual({ kind: 'tool', toolId: 'rifle' })
    expect(player.tools).toEqual(['canoe'])
    expect(player.rifleAmmo).toEqual([])
  })

  it('loses a VP when the tool is absent but VP remain (#63)', () => {
    const player = makePlayer({ tools: [], victoryPoints: 3 })
    const result = removeToolOrVP(player, 'canoe')
    expect(result).toEqual({ kind: 'vp' })
    expect(player.victoryPoints).toBe(2)
  })

  it('does nothing when there is neither the tool nor any VP (#63)', () => {
    const player = makePlayer({ tools: [], victoryPoints: 0 })
    const result = removeToolOrVP(player, 'canoe')
    expect(result).toEqual({ kind: 'none' })
    expect(player.victoryPoints).toBe(0)
  })
})

describe('consumeAmmo', () => {
  it('spends ammo and removes an emptied rifle from tools', () => {
    const player = makePlayer({ tools: ['rifle'], rifleAmmo: [1] })
    const consumed = consumeAmmo(player, 1)
    expect(consumed).toBe(1)
    expect(player.rifleAmmo).toEqual([])
    expect(player.tools).toEqual([])
  })

  it('stops when there is no more ammo', () => {
    const player = makePlayer({ tools: [], rifleAmmo: [] })
    expect(consumeAmmo(player, 2)).toBe(0)
  })
})

describe('loseAmmoOrVP', () => {
  it('loses a VP for each round of ammo that cannot be spent (#63)', () => {
    const player = makePlayer({ tools: ['rifle'], rifleAmmo: [1], victoryPoints: 5 })
    // Ordered to lose 3 rounds; only 1 available → 2 VP lost.
    const result = loseAmmoOrVP(player, 3)
    expect(result).toEqual({ consumed: 1, vpLost: 2 })
    expect(player.victoryPoints).toBe(3)
  })

  it('stops losing VP at zero', () => {
    const player = makePlayer({ tools: [], rifleAmmo: [], victoryPoints: 1 })
    const result = loseAmmoOrVP(player, 3)
    expect(result).toEqual({ consumed: 0, vpLost: 1 })
    expect(player.victoryPoints).toBe(0)
  })
})
