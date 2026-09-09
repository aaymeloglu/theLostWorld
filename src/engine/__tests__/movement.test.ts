import { describe, it, expect } from 'vitest'
import {
  canPassCorner,
  getValidTrackMoves,
  calculateMovementPath,
  calculateTrackMovement,
} from '../movement'
import { createInitialGameState, type GameState, type TrackDirection } from '../gameState'

/**
 * Helper: create a 2-player game state with defaults for movement testing.
 */
function makeState(overrides?: {
  position?: number
  vp?: number
  cornersUnlocked?: number[]
  turnNumber?: number
  direction?: TrackDirection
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
  if (overrides?.turnNumber !== undefined) {
    state.turnNumber = overrides.turnNumber
  }
  if (overrides?.direction !== undefined) {
    state.players[0].movementTrackDirection = overrides.direction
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
      expect(player.movementTrackDirection).toBe(1)
    }
  })
})

// ─── canPassCorner ──────────────────────────────────────────────────

describe('canPassCorner', () => {
  it('returns false for the start corner even with high VP', () => {
    const state = makeState({ vp: 25 })
    expect(canPassCorner(state, 0, 0)).toBe(false)
  })

  it('returns true when player has enough VP and has not passed the corner', () => {
    const state = makeState({ vp: 6 })
    expect(canPassCorner(state, 0, 9)).toBe(true)
  })

  it('returns false when player lacks VP and has not passed the corner', () => {
    const state = makeState({ vp: 5 })
    expect(canPassCorner(state, 0, 9)).toBe(false)
  })

  it('returns false when corner has already been passed (even with enough VP)', () => {
    const state = makeState({ vp: 10, cornersUnlocked: [9] })
    expect(canPassCorner(state, 0, 9)).toBe(false)
  })

  it('returns true with exact VP match', () => {
    const state = makeState({ vp: 6 })
    expect(canPassCorner(state, 0, 9)).toBe(true)
  })
})

// ─── getValidTrackMoves ─────────────────────────────────────────────

describe('getValidTrackMoves', () => {
  it('basic forward movement: from square 5, dice 3 → land on square 8', () => {
    const state = makeState({ position: 5 })
    const moves = getValidTrackMoves(state, 0, 3)
    expect(moves).toEqual([8])
  })

  it('wrap-around movement: from square 35, dice 4 bounces at start', () => {
    const state = makeState({ position: 35, vp: 5 })
    const moves = getValidTrackMoves(state, 0, 4)
    expect(moves).toEqual([33])
  })

  it('corner blocking: player with 0 VP approaching corner at 9, dice 4 from square 7', () => {
    const state = makeState({ position: 7, vp: 0 })
    const moves = getValidTrackMoves(state, 0, 4)
    expect(moves).toEqual([7])
  })

  it('corner passing: player with sufficient VP passes through corner', () => {
    const state = makeState({ position: 7, vp: 6 })
    const moves = getValidTrackMoves(state, 0, 4)
    expect(moves).toEqual([11])
  })

  it('must-pass rule: player with enough VP must pass corner (cannot voluntarily reverse)', () => {
    const state = makeState({ position: 8, vp: 6 })
    const moves = getValidTrackMoves(state, 0, 2)
    expect(moves).toEqual([10])
  })

  it('already-passed corner blocks further passage', () => {
    const state = makeState({ position: 7, vp: 10, cornersUnlocked: [9] })
    const moves = getValidTrackMoves(state, 0, 4)
    expect(moves).toEqual([7])
  })

  it('reverse at corner then continue backward', () => {
    const state = makeState({ position: 8, vp: 0 })
    const moves = getValidTrackMoves(state, 0, 3)
    expect(moves).toEqual([7])
  })

  it('movement of exactly 1 from a position right before a blocked corner', () => {
    const state = makeState({ position: 8, vp: 0 })
    const moves = getValidTrackMoves(state, 0, 1)
    expect(moves).toEqual([9])
  })

  it('bounces instead of passing through a corner while moving backward', () => {
    const state = makeState({ position: 10, vp: 0, cornersUnlocked: [9], direction: -1 })
    const moves = getValidTrackMoves(state, 0, 3)
    expect(moves).toEqual([11])
  })

  it('dice roll of 2 from start', () => {
    const state = makeState({ position: 0 })
    const moves = getValidTrackMoves(state, 0, 2)
    expect(moves).toEqual([2])
  })

  it('player starting a later turn on start reverses away from it', () => {
    const state = makeState({ position: 0, turnNumber: 2, vp: 25 })
    const moves = getValidTrackMoves(state, 0, 2)
    expect(moves).toEqual([34])
  })

  it('large dice roll past a passable corner', () => {
    const state = makeState({ position: 5, vp: 6 })
    const moves = getValidTrackMoves(state, 0, 7)
    expect(moves).toEqual([12])
  })

  it('player standing on a blocked corner cannot move forward past it', () => {
    // Bug: player lands on corner 9 with only 1 VP (needs 6), then on next turn
    // rolls and moves forward past the gate without being checked.
    const state = makeState({ position: 9, vp: 1 })
    const moves = getValidTrackMoves(state, 0, 4)
    // Should reverse at corner 9 and go backward all 4 steps: 8, 7, 6, 5
    // NOT at square 13 (moving freely past the gate)
    expect(moves).not.toContain(13)
    expect(moves).toEqual([5])
  })

  it('player standing on a blocked corner with dice 2 reverses correctly', () => {
    const state = makeState({ position: 9, vp: 0 })
    const moves = getValidTrackMoves(state, 0, 2)
    // All movement goes backward since they can't pass forward
    expect(moves).toEqual([7])
  })

  it('player standing on a passable corner moves forward normally', () => {
    const state = makeState({ position: 9, vp: 6 })
    const moves = getValidTrackMoves(state, 0, 3)
    expect(moves).toEqual([12])
  })

  it('reports a corner as passed only after moving beyond it', () => {
    const state = makeState({ position: 7, vp: 6 })
    expect(calculateTrackMovement(state, 0, 2).passedCorners).toEqual([])
    expect(calculateTrackMovement(state, 0, 3).passedCorners).toEqual([9])
  })

  it('persists the reversed facing after bouncing off a gated corner', () => {
    const state = makeState({ position: 8, vp: 0 })
    const firstMove = calculateTrackMovement(state, 0, 2)
    expect(firstMove.path).toEqual([9, 8])
    expect(firstMove.direction).toBe(-1)

    state.players[0].movementTrackPosition = firstMove.destination
    state.players[0].movementTrackDirection = firstMove.direction
    const nextMove = calculateTrackMovement(state, 0, 2)
    expect(nextMove.path).toEqual([7, 6])
  })

  it('bounces at Start while moving backward', () => {
    const state = makeState({ position: 2, turnNumber: 2, direction: -1 })
    const movement = calculateTrackMovement(state, 0, 4)
    expect(movement.path).toEqual([1, 0, 1, 2])
    expect(movement.direction).toBe(1)
  })

  it('wrap-around with blocked corner at start', () => {
    const state = makeState({ position: 34, vp: 0 })
    const moves = getValidTrackMoves(state, 0, 5)
    expect(moves).toEqual([33])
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
    const state = makeState({ position: 7, vp: 6 })
    const path = calculateMovementPath(state, 0, 4)
    expect(path).toEqual([8, 9, 10, 11])
  })

  it('shows reversal at blocked corner', () => {
    const state = makeState({ position: 7, vp: 0 })
    const path = calculateMovementPath(state, 0, 4)
    expect(path).toEqual([8, 9, 8, 7])
  })

  it('shows the bounce path when movement reaches start', () => {
    const state = makeState({ position: 35, vp: 5 })
    const path = calculateMovementPath(state, 0, 4)
    expect(path).toEqual([0, 35, 34, 33])
  })

  it('path for dice 1 landing on blocked corner', () => {
    const state = makeState({ position: 8, vp: 0 })
    const path = calculateMovementPath(state, 0, 1)
    expect(path).toEqual([9])
  })

  it('shows path for reversal at already-passed corner', () => {
    const state = makeState({ position: 7, vp: 10, cornersUnlocked: [9] })
    const path = calculateMovementPath(state, 0, 4)
    expect(path).toEqual([8, 9, 8, 7])
  })
})
