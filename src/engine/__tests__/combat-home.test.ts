import { describe, it, expect } from 'vitest'
import { resolveCombat } from '../combat'
import { createInitialGameState } from '../gameState'

describe('Creature home advantage', () => {
  it('Indians have strength 7 when fighting at indianCaves', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.creaturePositions['indians'] = 'indianCaves'
    state.players[0].pawnHexId = 'indianCaves'

    const result = resolveCombat(
      state, 'indians', 0,
      [], // no weapons
      3,  // creature die roll
      [4], // expedition die roll
    )
    // Indians home strength = 7, plus die roll 3 = 10
    expect(result.creatureStrength).toBe(10)
  })

  it('Indians have strength 5 when fighting away from home', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.creaturePositions['indians'] = 'marsh'
    state.players[0].pawnHexId = 'marsh'

    const result = resolveCombat(
      state, 'indians', 0,
      [],
      3,
      [4],
    )
    // Indians normal strength = 5, plus die roll 3 = 8
    expect(result.creatureStrength).toBe(8)
  })

  it('non-variable creatures are unaffected by location', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.creaturePositions['pterodactyl'] = 'indianCaves'
    state.players[0].pawnHexId = 'indianCaves'

    const result = resolveCombat(
      state, 'pterodactyl', 0,
      [],
      3,
      [4],
    )
    // Pterodactyl strength = 2, plus die roll 3 = 5
    expect(result.creatureStrength).toBe(5)
  })
})
