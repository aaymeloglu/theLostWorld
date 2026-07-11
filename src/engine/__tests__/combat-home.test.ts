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

  // Issue #62: Apetown is a tile-revealed landmark, so the creature's hex is a
  // real hex id, not the name 'apetown'. Home strength must still apply.
  it('Apemen have strength 7 at a revealed Apetown hex', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    const apetownHex = 'hex_2_0'
    state.revealedHexes[apetownHex] = 'landmark-apetown'
    state.creaturePositions['apemen'] = apetownHex
    state.players[0].pawnHexId = apetownHex

    const result = resolveCombat(state, 'apemen', 0, [], 3, [4])

    // Apemen home strength = 7, plus die roll 3 = 10
    expect(result.creatureStrength).toBe(10)
  })

  it('Apemen have strength 5 away from Apetown', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.creaturePositions['apemen'] = 'marsh'
    state.players[0].pawnHexId = 'marsh'

    const result = resolveCombat(state, 'apemen', 0, [], 3, [4])

    // Apemen normal strength = 5, plus die roll 3 = 8
    expect(result.creatureStrength).toBe(8)
  })
})
