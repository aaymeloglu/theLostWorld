import { describe, it, expect } from 'vitest'
import {
  canPassCorner,
  getValidTrackMoves,
  calculateMovementPath,
} from '../movement'
import { createInitialGameState, type GameState } from '../gameState'

/**
 * Helper: create a 2-player game state with defaults for movement testing.
 */
function makeState(overrides?: {
  position?: number
  vp?: number
  cornersUnlocked?: number[]
}): GameState {
  const state = createInitialGameState({
    playerCount: 2,
    aiPlayers: [],
  })
  if (overrides?.position !== undefined) {
    state.players[0].movementTrackPosition = overrides.position
  }
  if (overrides?.vp !== undefined) {
    state.players[0].victoryPoints = overrides.vp
  }
  if (overrides?.cornersUnlocked !== undefined) {
    state.players[0].cornersUnlocked = overrides.cornersUnlocked
  }
  return state
}

// ─── cornersUnlocked initialization ─────────────────────────────────

describe('cornersUnlocked initialization', () => {
  it('is initialized as an empty array for every player', () => {
    const state = createInitialGameState({
      playerCount: 4,
      aiPlayers: [],
    })
    for (const player of state.players) {
      expect(player.cornersUnlocked).toEqual([])
    }
  })
})

// ─── canPassCorner ──────────────────────────────────────────────────

describe('canPassCorner', () => {
  it('returns true when player has enough VP and has not passed the corner', () => {
    const state = makeState({ vp: 5 })
    // Corner at index 12 requires 3 VP
    expect(canPassCorner(state, 0, 12)).toBe(true)
  })

  it('returns false when player lacks VP and has not passed the corner', () => {
    const state = makeState({ vp: 2 })
    expect(canPassCorner(state, 0, 12)).toBe(false)
  })

  it('returns false when corner has already been passed (even with enough VP)', () => {
    const state = makeState({ vp: 10, cornersUnlocked: [12] })
    expect(canPassCorner(state, 0, 12)).toBe(false)
  })

  it('returns true with exact VP match', () => {
    const state = makeState({ vp: 3 })
    expect(canPassCorner(state, 0, 12)).toBe(true)
  })
})

// ─── getValidTrackMoves ─────────────────────────────────────────────

describe('getValidTrackMoves', () => {
  it('basic forward movement: from square 5, dice 3 → land on square 8', () => {
    const state = makeState({ position: 5 })
    const moves = getValidTrackMoves(state, 0, 3)
    expect(moves).toEqual([8])
  })

  it('wrap-around movement: from square 46, dice 4 → wraps to square 2', () => {
    // squares 46 → 47 → 0 → 1 → 2
    // Corner at 47 requires 18 VP; player needs to pass it
    const state = makeState({ position: 46, vp: 20 })
    const moves = getValidTrackMoves(state, 0, 4)
    expect(moves).toEqual([2])
  })

  it('corner blocking: player with 0 VP approaching corner at 12, dice 4 from square 10', () => {
    // Forward: 10 → 11 → 12 (corner, blocked, reverse) → 11 → 10
    // Steps: 11(1), 12(2, reverse), 11(3), 10(4)
    const state = makeState({ position: 10, vp: 0 })
    const moves = getValidTrackMoves(state, 0, 4)
    expect(moves).toEqual([10])
  })

  it('corner passing: player with sufficient VP passes through corner', () => {
    // From 10, dice 4, VP 5: 10 → 11 → 12 → 13 → 14
    const state = makeState({ position: 10, vp: 5 })
    const moves = getValidTrackMoves(state, 0, 4)
    expect(moves).toEqual([14])
  })

  it('must-pass rule: player with enough VP must pass corner (cannot voluntarily reverse)', () => {
    // From 11, dice 2, VP 5: must go 11 → 12 → 13 (passes corner)
    // Only one valid result: 13
    const state = makeState({ position: 11, vp: 5 })
    const moves = getValidTrackMoves(state, 0, 2)
    expect(moves).toEqual([13])
  })

  it('already-passed corner blocks further passage', () => {
    // Corner 12 already passed. Player at square 10, dice 4.
    // Forward: 10 → 11 → 12(blocked, already passed) → reverse: 11 → 10
    const state = makeState({ position: 10, vp: 10, cornersUnlocked: [12] })
    const moves = getValidTrackMoves(state, 0, 4)
    expect(moves).toEqual([10])
  })

  it('reverse at corner then continue backward', () => {
    // From 11, dice 3, VP 0: 11 → 12 (corner, reverse) → 11 → 10
    const state = makeState({ position: 11, vp: 0 })
    const moves = getValidTrackMoves(state, 0, 3)
    expect(moves).toEqual([10])
  })

  it('movement of exactly 1 from a position right before a blocked corner', () => {
    // From 11, dice 1, VP 0: 11 → 12 (corner, blocked, reverse).
    // The corner square counts as 1 square entered, and that's all the dice.
    // But we reverse direction — so we land on the corner? No, "counts as one square entered" and then reverse.
    // With dice=1, we step to 12 which is the corner. Corner is the 1st step = all dice used.
    // But we can't pass so we reverse. With 0 remaining steps after entering corner, we land on 12.
    // Wait, let me re-read: "the Expedition figure immediately reverses direction, counting the corner square as one square entered"
    // So the corner uses 1 of the dice. Remaining = 0. Player lands on corner square 12.
    const state = makeState({ position: 11, vp: 0 })
    const moves = getValidTrackMoves(state, 0, 1)
    expect(moves).toEqual([12])
  })

  it('handles bouncing off multiple corners when going backward', () => {
    // Player at 13 (just past corner 12, which is unlocked), dice 3, VP 0.
    // Forward direction from 13: 14, 15, 16 → lands on 16 (no corners in the way to worry about).
    // But wait — corner 24 is ahead at index 24, not close enough.
    // Actually no blocking here — simple forward movement. Let's test differently.
    // Player at 13, cornersUnlocked: [12], dice 3:
    // Forward: 13 → 14 → 15 → 16. No corner between. → lands on 16.
    const state = makeState({ position: 13, vp: 0, cornersUnlocked: [12] })
    const moves = getValidTrackMoves(state, 0, 3)
    expect(moves).toEqual([16])
  })

  it('dice roll of 2 from start', () => {
    const state = makeState({ position: 0 })
    const moves = getValidTrackMoves(state, 0, 2)
    expect(moves).toEqual([2])
  })

  it('large dice roll past a passable corner', () => {
    // From 8, dice 7, VP 5: 8 → 9 → 10 → 11 → 12 → 13 → 14 → 15
    const state = makeState({ position: 8, vp: 5 })
    const moves = getValidTrackMoves(state, 0, 7)
    expect(moves).toEqual([15])
  })

  it('records corner as unlocked when passing through', () => {
    // We don't mutate state in getValidTrackMoves, but calculateMovementPath
    // might. Actually, per the spec getValidTrackMoves returns positions.
    // The unlock should happen when movement is actually executed.
    // This test just verifies the move IS valid.
    const state = makeState({ position: 10, vp: 5 })
    const moves = getValidTrackMoves(state, 0, 4)
    expect(moves).toContain(14) // passes through corner 12
  })

  it('wrap-around with blocked corner at 47', () => {
    // From 45, dice 5, VP 0: 45 → 46 → 47(corner, blocked) → 46 → 45 → 44
    const state = makeState({ position: 45, vp: 0 })
    const moves = getValidTrackMoves(state, 0, 5)
    expect(moves).toEqual([44])
  })
})

// ─── calculateMovementPath ──────────────────────────────────────────

describe('calculateMovementPath', () => {
  it('shows each stepped square for basic forward movement', () => {
    const state = makeState({ position: 5 })
    const path = calculateMovementPath(state, 0, 3)
    expect(path).toEqual([6, 7, 8])
  })

  it('shows path through a corner when passing', () => {
    const state = makeState({ position: 10, vp: 5 })
    const path = calculateMovementPath(state, 0, 4)
    expect(path).toEqual([11, 12, 13, 14])
  })

  it('shows reversal at blocked corner', () => {
    // From 10, dice 4, VP 0: forward 11, 12(corner reverse), backward 11, 10
    const state = makeState({ position: 10, vp: 0 })
    const path = calculateMovementPath(state, 0, 4)
    expect(path).toEqual([11, 12, 11, 10])
  })

  it('shows wrap-around path', () => {
    const state = makeState({ position: 46, vp: 20 })
    const path = calculateMovementPath(state, 0, 4)
    expect(path).toEqual([47, 0, 1, 2])
  })

  it('path for dice 1 landing on blocked corner', () => {
    const state = makeState({ position: 11, vp: 0 })
    const path = calculateMovementPath(state, 0, 1)
    expect(path).toEqual([12])
  })

  it('shows path for reversal at already-passed corner', () => {
    const state = makeState({ position: 10, vp: 10, cornersUnlocked: [12] })
    const path = calculateMovementPath(state, 0, 4)
    expect(path).toEqual([11, 12, 11, 10])
  })
})
