import { describe, it, expect } from 'vitest'
import {
  getValidHexMoves,
  isHexReachable,
  getHexPath,
  getHexesWithUnexploredTiles,
  getHexesWithCreatures,
  getEffectivePlateauMovementAllowance,
} from '../hexMovement'
import { createInitialGameState, type GameState } from '../gameState'
import { getNeighbors } from '../hexMap'

/**
 * Helper: create a 2-player game state for hex movement testing.
 * Clears unexplored tile assignments and creature positions by default
 * so tests can set up specific scenarios without interference.
 */
function makeState(overrides?: {
  pawnHexId?: string
  tools?: string[]
  unexploredTileAssignments?: Record<string, string>
  creaturePositions?: Record<string, string>
  revealedHexes?: Record<string, string>
}): GameState {
  const state = createInitialGameState({
    playerCount: 2,
    aiPlayers: [],
  })
  // Clear defaults so tests control the scenario
  state.unexploredTileAssignments = overrides?.unexploredTileAssignments ?? {}
  state.creaturePositions = overrides?.creaturePositions ?? {}
  state.revealedHexes = overrides?.revealedHexes ?? {}

  if (overrides?.pawnHexId !== undefined) {
    state.players[0].pawnHexId = overrides.pawnHexId
  }
  if (overrides?.tools !== undefined) {
    state.players[0].tools = overrides.tools
  }
  return state
}

describe('getEffectivePlateauMovementAllowance', () => {
  it('applies the Lost Compass penalty with a minimum positive move of one', () => {
    const state = makeState()
    state.players[0].plateauMovementPenalty = 1

    expect(getEffectivePlateauMovementAllowance(state, 0, 4)).toBe(3)
    expect(getEffectivePlateauMovementAllowance(state, 0, 1)).toBe(1)
    expect(getEffectivePlateauMovementAllowance(state, 0, 0)).toBe(0)
  })
})

// ─── getValidHexMoves ───────────────────────────────────────────────

describe('getValidHexMoves', () => {
  it('with allowance 0: returns only the current hex', () => {
    const state = makeState({ pawnHexId: 'camp' })
    const moves = getValidHexMoves(state, 0, 0)
    expect(moves).toEqual(['camp'])
  })

  it('with allowance 1 from camp: returns camp + its neighbors', () => {
    const state = makeState({ pawnHexId: 'camp' })
    const moves = getValidHexMoves(state, 0, 1)
    const campNeighbors = getNeighbors('camp')

    expect(moves).toContain('camp')
    for (const n of campNeighbors) {
      expect(moves).toContain(n)
    }
    expect(moves.length).toBe(campNeighbors.length + 1) // camp + neighbors
  })

  it('movement stops at hex with unexplored tile (can enter but not pass through)', () => {
    // Block ALL camp neighbors with unexplored tiles
    const campNeighbors = getNeighbors('camp')
    const assignments: Record<string, string> = {}
    for (const n of campNeighbors) {
      assignments[n] = 'landmark-apatosaurus-swamp'
    }

    const state = makeState({
      pawnHexId: 'camp',
      unexploredTileAssignments: assignments,
    })

    const moves = getValidHexMoves(state, 0, 3)

    // Can enter the blocked neighbors
    for (const n of campNeighbors) {
      expect(moves).toContain(n)
    }
    // Cannot pass through any of them — so total reachable = camp + its 6 neighbors
    expect(moves.length).toBe(campNeighbors.length + 1)
  })

  it('movement stops at hex with a creature (can enter but not pass through)', () => {
    // Block ALL camp neighbors with creatures so we can't route around
    const campNeighbors = getNeighbors('camp')
    const positions: Record<string, string> = {}
    campNeighbors.forEach((n, i) => {
      positions[`creature_${i}`] = n
    })

    const state = makeState({
      pawnHexId: 'camp',
      creaturePositions: positions,
    })

    const moves = getValidHexMoves(state, 0, 3)

    // Can enter the creature hexes
    for (const n of campNeighbors) {
      expect(moves).toContain(n)
    }
    // Cannot pass through any of them
    expect(moves.length).toBe(campNeighbors.length + 1)
  })

  it('cannot enter Central Lake hex without Canoe', () => {
    // Place pawn adjacent to Central Lake
    const lakeNeighbors = getNeighbors('centralLake')
    const startHex = lakeNeighbors[0]

    const state = makeState({
      pawnHexId: startHex,
      tools: [], // no canoe
    })

    const moves = getValidHexMoves(state, 0, 1)
    expect(moves).not.toContain('centralLake')
  })

  it('can enter Central Lake hex with Canoe', () => {
    const lakeNeighbors = getNeighbors('centralLake')
    const startHex = lakeNeighbors[0]

    const state = makeState({
      pawnHexId: startHex,
      tools: ['canoe'],
    })

    const moves = getValidHexMoves(state, 0, 1)
    expect(moves).toContain('centralLake')
  })

  it('can enter Lakeshore hexes without Canoe', () => {
    // Find a hex that is a lakeshore neighbor and is adjacent to camp
    // We need the pawn to be near the lakeshore area
    const lakeNeighbors = getNeighbors('centralLake')
    // Lakeshore hexes are neighbors of centralLake (excluding centralLake itself)
    // Place pawn on one lakeshore hex and check we can move to another
    const startHex = lakeNeighbors[0]
    const state = makeState({
      pawnHexId: startHex,
      tools: [], // no canoe
    })

    const moves = getValidHexMoves(state, 0, 1)
    // Should be able to reach at least some neighbors (which may include lakeshore hexes)
    // The key assertion: lakeshore neighbors should be reachable
    const startNeighbors = getNeighbors(startHex)
    const lakeshoreNeighbors = startNeighbors.filter(
      (h) => h !== 'centralLake' && lakeNeighbors.includes(h),
    )
    for (const lh of lakeshoreNeighbors) {
      expect(moves).toContain(lh)
    }
  })

  it('larger movement allowance reaches more hexes', () => {
    const state = makeState({ pawnHexId: 'camp' })

    const moves1 = getValidHexMoves(state, 0, 1)
    const moves3 = getValidHexMoves(state, 0, 3)

    expect(moves3.length).toBeGreaterThan(moves1.length)
    // All moves from allowance 1 should be in allowance 3
    for (const m of moves1) {
      expect(moves3).toContain(m)
    }
  })

  it('revealed hexes do not block movement', () => {
    // A hex that WAS unexplored but is now revealed should not block
    const campNeighbors = getNeighbors('camp')
    const revealedHex = campNeighbors[0]

    const state = makeState({
      pawnHexId: 'camp',
      revealedHexes: { [revealedHex]: 'landmark-apatosaurus-swamp' },
      // Not in unexploredTileAssignments anymore
    })

    const moves = getValidHexMoves(state, 0, 2)

    // Should be able to pass through the revealed hex
    const beyondRevealed = getNeighbors(revealedHex).filter(
      (h) => h !== 'camp' && !campNeighbors.includes(h),
    )
    for (const bh of beyondRevealed) {
      expect(moves).toContain(bh)
    }
  })

  it('stops on entry to revealed hazards instead of passing through them', () => {
    const campNeighbors = getNeighbors('camp')
    const revealedHazards = Object.fromEntries(
      campNeighbors.map((hexId) => [hexId, 'hazard-pit']),
    )
    const state = makeState({
      pawnHexId: 'camp',
      revealedHexes: revealedHazards,
    })

    const moves = getValidHexMoves(state, 0, 3)

    expect(moves).toHaveLength(campNeighbors.length + 1)
    expect(moves).toEqual(expect.arrayContaining(['camp', ...campNeighbors]))
  })
})

// ─── isHexReachable ─────────────────────────────────────────────────

describe('isHexReachable', () => {
  it('returns true for the current hex (always reachable)', () => {
    const state = makeState({ pawnHexId: 'camp' })
    expect(isHexReachable(state, 0, 'camp', 0)).toBe(true)
  })

  it('returns true for a reachable neighbor', () => {
    const state = makeState({ pawnHexId: 'camp' })
    const neighbor = getNeighbors('camp')[0]
    expect(isHexReachable(state, 0, neighbor, 1)).toBe(true)
  })

  it('returns false for an unreachable hex (Central Lake without Canoe)', () => {
    const lakeNeighbors = getNeighbors('centralLake')
    const startHex = lakeNeighbors[0]

    const state = makeState({
      pawnHexId: startHex,
      tools: [],
    })

    expect(isHexReachable(state, 0, 'centralLake', 1)).toBe(false)
  })

  it('returns false when hex is out of movement range', () => {
    const state = makeState({ pawnHexId: 'camp' })
    // A hex far from camp should not be reachable with allowance 1
    expect(isHexReachable(state, 0, 'indianCaves', 1)).toBe(false)
  })
})

// ─── getHexPath ─────────────────────────────────────────────────────

describe('getHexPath', () => {
  it('returns a valid path between adjacent hexes', () => {
    const state = makeState()
    const neighbor = getNeighbors('camp')[0]
    const path = getHexPath('camp', neighbor, state)

    expect(path).not.toBeNull()
    expect(path![0]).toBe('camp')
    expect(path![path!.length - 1]).toBe(neighbor)
    expect(path!.length).toBe(2) // direct neighbors
  })

  it('returns path of length 1 for same source and destination', () => {
    const state = makeState()
    const path = getHexPath('camp', 'camp', state)
    expect(path).toEqual(['camp'])
  })

  it('returns null for unreachable hex (Central Lake without Canoe)', () => {
    const state = makeState({ tools: [] })
    const lakeNeighbor = getNeighbors('centralLake')[0]
    const path = getHexPath(lakeNeighbor, 'centralLake', state)
    expect(path).toBeNull()
  })

  it('returns a path that respects blocking constraints', () => {
    // Block ALL camp neighbors with unexplored tiles
    const campNeighbors = getNeighbors('camp')
    const assignments: Record<string, string> = {}
    for (const n of campNeighbors) {
      assignments[n] = 'landmark-apatosaurus-swamp'
    }

    const state = makeState({
      unexploredTileAssignments: assignments,
    })

    // Path TO a blocked neighbor should work
    const pathTo = getHexPath('camp', campNeighbors[0], state)
    expect(pathTo).not.toBeNull()
    expect(pathTo).toEqual(['camp', campNeighbors[0]])

    // Path THROUGH a blocked neighbor to a hex beyond should be null
    // since all camp neighbors block, we can't go further
    const beyondBlocked = getNeighbors(campNeighbors[0]).filter(
      (h) => h !== 'camp',
    )
    if (beyondBlocked.length > 0) {
      const target = beyondBlocked[0]
      const pathThrough = getHexPath('camp', target, state)
      expect(pathThrough).toBeNull()
    }
  })

  it('does not find a path through revealed hazard hexes', () => {
    const campNeighbors = getNeighbors('camp')
    const state = makeState({
      revealedHexes: Object.fromEntries(
        campNeighbors.map((hexId) => [hexId, 'hazard-bamboo']),
      ),
    })
    const beyondHazard = getNeighbors(campNeighbors[0]).find(
      (hexId) => hexId !== 'camp' && !campNeighbors.includes(hexId),
    )

    expect(beyondHazard).toBeDefined()
    expect(getHexPath('camp', beyondHazard!, state)).toBeNull()
  })
})

// ─── getHexesWithUnexploredTiles ────────────────────────────────────

describe('getHexesWithUnexploredTiles', () => {
  it('returns hex IDs that have unexplored assignments but are not revealed', () => {
    const state = makeState({
      unexploredTileAssignments: {
        'hex_1_0': 'landmark-apatosaurus-swamp',
        'hex_2_0': 'landmark-apetown',
        'hex_3_0': 'hazard-bamboo',
      },
      revealedHexes: {
        'hex_2_0': 'landmark-apetown', // this one is revealed
      },
    })

    const unexplored = getHexesWithUnexploredTiles(state)
    expect(unexplored).toContain('hex_1_0')
    expect(unexplored).toContain('hex_3_0')
    expect(unexplored).not.toContain('hex_2_0')
  })

  it('returns empty array when all tiles are revealed', () => {
    const state = makeState({
      unexploredTileAssignments: { 'hex_1_0': 'landmark-apatosaurus-swamp' },
      revealedHexes: { 'hex_1_0': 'landmark-apatosaurus-swamp' },
    })

    expect(getHexesWithUnexploredTiles(state)).toEqual([])
  })
})

// ─── getHexesWithCreatures ──────────────────────────────────────────

describe('getHexesWithCreatures', () => {
  it('returns map of hexId to creature IDs', () => {
    const state = makeState({
      creaturePositions: {
        megalosaurus: 'hex_1_0',
        pterodactyl: 'hex_1_0',
        stegosaurus: 'hex_2_0',
      },
    })

    const result = getHexesWithCreatures(state)
    expect(result['hex_1_0']).toContain('megalosaurus')
    expect(result['hex_1_0']).toContain('pterodactyl')
    expect(result['hex_1_0'].length).toBe(2)
    expect(result['hex_2_0']).toEqual(['stegosaurus'])
  })

  it('excludes creatures with empty string position (off-board)', () => {
    const state = makeState({
      creaturePositions: {
        megalosaurus: 'hex_1_0',
        pterodactyl: '',
      },
    })

    const result = getHexesWithCreatures(state)
    expect(result['hex_1_0']).toEqual(['megalosaurus'])
    expect(result['']).toBeUndefined()
  })

  it('returns empty object when no creatures are on the board', () => {
    const state = makeState({ creaturePositions: {} })
    expect(getHexesWithCreatures(state)).toEqual({})
  })
})
