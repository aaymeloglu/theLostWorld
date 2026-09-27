import { describe, it, expect } from 'vitest'
import { createInitialGameState, type GameState } from '../gameState'
import { revealTile, applyHazardReentry, isHexExplored, getRevealedLandmarks } from '../exploration'
import { advanceTurn } from '../turnMachine'

/** Make the pending "lose a Tool of its choice" pick (§6.12). */
function loseTool(state: GameState, toolIndex: number): GameState {
  return advanceTurn({ ...state, turnPhase: 'endTurn' }, { type: 'chooseToolLoss', toolIndex })
}

/**
 * Helper: create a 2-player test state with a specific tile placed at a known hex.
 */
function makeTestState(tileId: string, hexId = 'hex_1_0'): GameState {
  const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
  state.players[0].pawnInCamp = false
  state.players[0].pawnHexId = hexId

  // Clear existing assignments and set up the one we want
  state.unexploredTileAssignments = { [hexId]: tileId }
  state.revealedHexes = {}

  return state
}

// === Landmark tiles ===

describe('Landmark tile reveal', () => {
  it('places creature in the hex', () => {
    const state = makeTestState('landmark-apatosaurus-swamp')
    const next = revealTile(state, 'hex_1_0')

    expect(next.creaturePositions['apatosaurus']).toBe('hex_1_0')
  })

  it('awards VP when vpOnDiscovery > 0', () => {
    const state = makeTestState('landmark-apatosaurus-swamp')
    const next = revealTile(state, 'hex_1_0')

    expect(next.players[0].victoryPoints).toBe(1)
  })

  it('marks hex as revealed', () => {
    const state = makeTestState('landmark-apatosaurus-swamp')
    const next = revealTile(state, 'hex_1_0')

    expect(next.revealedHexes['hex_1_0']).toBe('landmark-apatosaurus-swamp')
    expect(next.unexploredTileAssignments['hex_1_0']).toBeUndefined()
  })

  it('adds log entry with landmark name, creature, and VP', () => {
    const state = makeTestState('landmark-apatosaurus-swamp')
    const next = revealTile(state, 'hex_1_0')

    expect(next.gameLog).toHaveLength(1)
    expect(next.gameLog[0]).toContain('Apatosaurus Swamp')
    expect(next.gameLog[0]).toContain('Apatosaurus')
    expect(next.gameLog[0]).toContain('+1 VP')
  })

  it('handles landmarks without creatures (Geyser)', () => {
    const state = makeTestState('landmark-geyser')
    const next = revealTile(state, 'hex_1_0')

    expect(next.revealedHexes['hex_1_0']).toBe('landmark-geyser')
    expect(next.players[0].victoryPoints).toBe(1)
  })
})

// === Hazard tiles ===

describe('Hazard tile reveal', () => {
  it('Bamboo Brake sets lostTurn to true', () => {
    const state = makeTestState('hazard-bamboo')
    const next = revealTile(state, 'hex_1_0')

    expect(next.players[0].lostTurn).toBe(true)
  })

  it('Carnivorous Plant Patch sets lostTurn AND loses a tool', () => {
    const state = makeTestState('hazard-plant')
    state.players[0].tools = ['machete', 'rope']
    const next = revealTile(state, 'hex_1_0')

    expect(next.players[0].lostTurn).toBe(true)
    expect(next.pendingToolLoss).toEqual({ playerIndex: 0, source: 'Carnivorous Plant Patch' })
    expect(next.players[0].tools).toEqual(['machete', 'rope'])
    expect(loseTool(next, 1).players[0].tools).toEqual(['machete'])
  })

  it('takes the only Tool without asking', () => {
    const state = makeTestState('hazard-pit')
    state.players[0].tools = ['shovel']
    const next = revealTile(state, 'hex_1_0')

    expect(next.pendingToolLoss).toBeNull()
    expect(next.players[0].tools).toEqual([])
  })

  it('Pit Trap loses a tool', () => {
    const state = makeTestState('hazard-pit')
    state.players[0].tools = ['binoculars', 'shovel']
    const next = revealTile(state, 'hex_1_0')

    expect(next.players[0].lostTurn).toBe(false)
    expect(next.pendingToolLoss).toEqual({ playerIndex: 0, source: 'Pit Trap' })
    expect(loseTool(next, 1).players[0].tools).toEqual(['binoculars'])
  })

  it('Pit Trap with no tools does not crash', () => {
    const state = makeTestState('hazard-pit')
    state.players[0].tools = []
    const next = revealTile(state, 'hex_1_0')

    expect(next.players[0].tools).toEqual([])
  })

  it('Pit Trap with no tools costs a VP instead when the player has VP (#63)', () => {
    const state = makeTestState('hazard-pit')
    state.players[0].tools = []
    state.players[0].victoryPoints = 4
    const next = revealTile(state, 'hex_1_0')

    expect(next.players[0].victoryPoints).toBe(3)
  })

  it('Pit Trap dropping a rifle also drops its ammo entry (#64)', () => {
    const state = makeTestState('hazard-pit')
    state.players[0].tools = ['rifle', 'canoe']
    state.players[0].rifleAmmo = [5]
    const next = loseTool(revealTile(state, 'hex_1_0'), 0)

    expect(next.players[0].tools).toEqual(['canoe'])
    expect(next.players[0].rifleAmmo).toEqual([])
  })

  it('hazard tile stays face-up (remains in revealedHexes)', () => {
    const state = makeTestState('hazard-bamboo')
    const next = revealTile(state, 'hex_1_0')

    expect(next.revealedHexes['hex_1_0']).toBe('hazard-bamboo')
    expect(next.unexploredTileAssignments['hex_1_0']).toBeUndefined()
  })

  it('adds log entry with hazard name', () => {
    const state = makeTestState('hazard-bamboo')
    const next = revealTile(state, 'hex_1_0')

    expect(next.gameLog[0]).toContain('Bamboo Brake')
  })
})

// === Pit Trap re-entry ===

describe('Pit Trap re-entry', () => {
  it('triggers loseTool again on re-entry', () => {
    // First: reveal the pit trap
    const state = makeTestState('hazard-pit')
    state.players[0].tools = ['machete', 'shovel', 'rope']
    const afterReveal = loseTool(revealTile(state, 'hex_1_0'), 1)

    expect(afterReveal.players[0].tools).toEqual(['machete', 'rope'])
    expect(afterReveal.revealedHexes['hex_1_0']).toBe('hazard-pit')

    // Second: re-enter the hex
    const afterReentry = applyHazardReentry(afterReveal, 'hex_1_0')

    expect(afterReentry.pendingToolLoss).toEqual({ playerIndex: 0, source: 'Pit Trap' })
    expect(loseTool(afterReentry, 0).players[0].tools).toEqual(['rope'])
  })
})

// === Discovery tiles ===

describe('Discovery tile reveal', () => {
  it('Tarpaulin is added to escapeItems', () => {
    const state = makeTestState('discovery-tarpaulin')
    const next = revealTile(state, 'hex_1_0')

    expect(next.players[0].escapeItems).toContain('tarpaulin')
  })

  it('Lost Map is added to escapeItems', () => {
    const state = makeTestState('discovery-map')
    const next = revealTile(state, 'hex_1_0')

    expect(next.players[0].escapeItems).toContain('lostMap')
  })

  it('Rope is added to escapeItems', () => {
    const state = makeTestState('discovery-rope')
    const next = revealTile(state, 'hex_1_0')

    expect(next.players[0].escapeItems).toContain('rope')
  })

  it('discovery tile is removed from play (not in revealedHexes or unexploredTileAssignments)', () => {
    const state = makeTestState('discovery-tarpaulin')
    const next = revealTile(state, 'hex_1_0')

    expect(next.revealedHexes['hex_1_0']).toBeUndefined()
    expect(next.unexploredTileAssignments['hex_1_0']).toBeUndefined()
  })

  it('adds log entry with discovery name', () => {
    const state = makeTestState('discovery-tarpaulin')
    const next = revealTile(state, 'hex_1_0')

    expect(next.gameLog[0]).toContain('Tarpaulin')
  })
})

// === Lost Camp ===

describe('Lost Camp reveal', () => {
  it('draws 3 tools from the pile', () => {
    const state = makeTestState('discovery-camp')
    state.toolPile = ['machete', 'shovel', 'binoculars', 'rope', 'canoe']
    const next = revealTile(state, 'hex_1_0')

    expect(next.players[0].tools).toEqual(['machete', 'shovel', 'binoculars'])
    expect(next.toolPile).toEqual(['rope', 'canoe'])
  })

  it('draws whatever is available when < 3 tools in pile', () => {
    const state = makeTestState('discovery-camp')
    state.toolPile = ['machete']
    const next = revealTile(state, 'hex_1_0')

    expect(next.players[0].tools).toEqual(['machete'])
    expect(next.toolPile).toEqual([])
  })

  it('draws 0 tools when pile is empty', () => {
    const state = makeTestState('discovery-camp')
    state.toolPile = []
    const next = revealTile(state, 'hex_1_0')

    expect(next.players[0].tools).toEqual([])
  })

  it('handles rifles by adding ammo', () => {
    const state = makeTestState('discovery-camp')
    state.toolPile = ['rifle', 'machete', 'shovel']
    const next = revealTile(state, 'hex_1_0')

    expect(next.players[0].tools).toEqual(['rifle', 'machete', 'shovel'])
    expect(next.players[0].rifleAmmo).toEqual([5])
  })

  it('expands combined markers when drawing Lost Camp tools', () => {
    const state = makeTestState('discovery-camp')
    state.toolPile = ['hose']
    const next = revealTile(state, 'hex_1_0')

    expect(next.players[0].tools).toEqual(['hose', 'protectiveClothing'])
  })

  it('adds log entry', () => {
    const state = makeTestState('discovery-camp')
    state.toolPile = ['machete', 'shovel', 'binoculars']
    const next = revealTile(state, 'hex_1_0')

    expect(next.gameLog[0]).toContain('Lost Camp')
  })
})

// === Shortcut ===

describe('Shortcut tile reveal', () => {
  it('adds one pending extra turn', () => {
    const state = makeTestState('discovery-shortcut')
    const next = revealTile(state, 'hex_1_0')

    expect(next.extraTurn).toBe(1)
  })

  it('tile is removed from play', () => {
    const state = makeTestState('discovery-shortcut')
    const next = revealTile(state, 'hex_1_0')

    expect(next.revealedHexes['hex_1_0']).toBeUndefined()
    expect(next.unexploredTileAssignments['hex_1_0']).toBeUndefined()
  })

  it('adds log entry', () => {
    const state = makeTestState('discovery-shortcut')
    const next = revealTile(state, 'hex_1_0')

    expect(next.gameLog[0]).toContain('shortcut')
  })
})

// === Nothing Here ===

describe('Nothing Here tile reveal', () => {
  it('hex becomes traversable (not in revealedHexes or unexploredTileAssignments)', () => {
    const state = makeTestState('nothing-1')
    const next = revealTile(state, 'hex_1_0')

    expect(next.revealedHexes['hex_1_0']).toBeUndefined()
    expect(next.unexploredTileAssignments['hex_1_0']).toBeUndefined()
  })

  it('adds log entry', () => {
    const state = makeTestState('nothing-1')
    const next = revealTile(state, 'hex_1_0')

    expect(next.gameLog[0]).toContain('Nothing here')
  })
})

// === Error cases ===

describe('Error cases', () => {
  it('throws when hex has no unexplored tile', () => {
    const state = makeTestState('landmark-apatosaurus-swamp')
    state.unexploredTileAssignments = {} // no tiles assigned

    expect(() => revealTile(state, 'hex_1_0')).toThrow()
  })

  it('throws when hex has already been explored', () => {
    const state = makeTestState('landmark-apatosaurus-swamp')
    state.revealedHexes['hex_1_0'] = 'landmark-apatosaurus-swamp' // already revealed

    expect(() => revealTile(state, 'hex_1_0')).toThrow()
  })
})

// === Helper functions ===

describe('isHexExplored', () => {
  it('returns true for a revealed hex', () => {
    const state = makeTestState('landmark-apatosaurus-swamp')
    state.revealedHexes['hex_1_0'] = 'landmark-apatosaurus-swamp'

    expect(isHexExplored(state, 'hex_1_0')).toBe(true)
  })

  it('returns true for a hex that was never unexplored', () => {
    const state = makeTestState('landmark-apatosaurus-swamp')
    delete state.unexploredTileAssignments['hex_1_0']

    expect(isHexExplored(state, 'hex_1_0')).toBe(true)
  })

  it('returns false for an unexplored hex', () => {
    const state = makeTestState('landmark-apatosaurus-swamp')

    expect(isHexExplored(state, 'hex_1_0')).toBe(false)
  })
})

describe('getRevealedLandmarks', () => {
  it('returns hex IDs of all revealed landmark hexes', () => {
    const state = makeTestState('landmark-apatosaurus-swamp')
    state.revealedHexes = {
      'hex_1_0': 'landmark-apatosaurus-swamp',
      'hex_2_0': 'landmark-apetown',
      'hex_3_0': 'hazard-bamboo',
    }

    const landmarks = getRevealedLandmarks(state)

    expect(landmarks).toContain('hex_1_0')
    expect(landmarks).toContain('hex_2_0')
    expect(landmarks).not.toContain('hex_3_0')
    expect(landmarks).toHaveLength(2)
  })

  it('returns empty array when no landmarks revealed', () => {
    const state = makeTestState('landmark-apatosaurus-swamp')
    state.revealedHexes = {}

    expect(getRevealedLandmarks(state)).toEqual([])
  })
})
