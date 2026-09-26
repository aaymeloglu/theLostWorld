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

  it('player who bounced onto Start from the final side keeps heading back', () => {
    const state = makeState({ position: 34, turnNumber: 9, vp: 25, cornersUnlocked: [9, 18, 27] })
    const arrival = calculateTrackMovement(state, 0, 2)
    expect(arrival.path).toEqual([35, 0])
    expect(arrival.direction).toBe(-1)

    state.players[0].movementTrackPosition = arrival.destination
    state.players[0].movementTrackDirection = arrival.direction
    expect(getValidTrackMoves(state, 0, 2)).toEqual([34])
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

// ─── Landing exactly on a corner while moving backward ──────────────

/** Apply a move the way the turn machine commits it. */
function commitMove(state: GameState, diceSum: number): number[] {
  const movement = calculateTrackMovement(state, 0, diceSum)
  const player = state.players[0]
  player.movementTrackPosition = movement.destination
  player.movementTrackDirection = movement.direction
  player.cornersUnlocked.push(...movement.passedCorners)
  return movement.path
}

describe('backward bounce that ends exactly on a corner', () => {
  it('heads forward from Start instead of wrapping onto the final side', () => {
    const state = makeState({ position: 3, turnNumber: 5, vp: 0, direction: -1 })

    expect(commitMove(state, 3)).toEqual([2, 1, 0])
    expect(state.players[0].movementTrackDirection).toBe(1)
    expect(commitMove(state, 2)).toEqual([1, 2])
    expect(state.players[0].cornersUnlocked).toEqual([])
  })

  it.each([
    { corner: 9, vp: 7, unlocked: [9] },
    { corner: 18, vp: 13, unlocked: [9, 18] },
    { corner: 27, vp: 19, unlocked: [9, 18, 27] },
  ])('stays on its side after bouncing off passed corner $corner', ({ corner, vp, unlocked }) => {
    const state = makeState({
      position: corner + 2,
      turnNumber: 12,
      vp,
      cornersUnlocked: unlocked,
      direction: -1,
    })

    expect(commitMove(state, 2)).toEqual([corner + 1, corner])
    expect(state.players[0].movementTrackDirection).toBe(1)
    expect(commitMove(state, 3)).toEqual([corner + 1, corner + 2, corner + 3])
    expect(state.players[0].cornersUnlocked).toEqual(unlocked)
  })

  it('still reverses a figure that reached the next corner with enough VP and then lost some', () => {
    const state = makeState({ position: 7, turnNumber: 4, vp: 6 })

    expect(commitMove(state, 2)).toEqual([8, 9])
    expect(state.players[0].movementTrackDirection).toBe(1)
    state.players[0].victoryPoints = 3
    expect(commitMove(state, 2)).toEqual([8, 7])
    expect(state.players[0].cornersUnlocked).toEqual([])
  })
})

describe('Movement Track random walks', () => {
  const CORNERS = [9, 18, 27]

  /** Corner that opens the side a non-corner square is on (0 is Start). */
  function entryCorner(position: number): number {
    return Math.floor(position / 9) * 9
  }

  it('never reach a side whose gate was not passed, however VP rises and falls', () => {
    let seed = 20260925
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 2 ** 32
    }
    const roll = () => 2 + Math.floor(random() * 6) + Math.floor(random() * 6)

    for (let walk = 0; walk < 500; walk++) {
      const state = makeState({ turnNumber: 1 })
      const player = state.players[0]
      for (let move = 0; move < 40; move++) {
        player.victoryPoints = Math.max(0, player.victoryPoints + Math.floor(random() * 7) - 2)
        commitMove(state, roll())
        state.turnNumber += 1

        const context = `walk ${walk}, move ${move}: square ${player.movementTrackPosition}, `
          + `corners ${player.cornersUnlocked.join(',') || 'none'}`
        expect(player.cornersUnlocked, context).toEqual(CORNERS.slice(0, player.cornersUnlocked.length))
        if (player.movementTrackPosition % 9 !== 0) {
          const entry = entryCorner(player.movementTrackPosition)
          const exit = (entry + 9) % 36
          expect(entry === 0 || player.cornersUnlocked.includes(entry), context).toBe(true)
          expect(player.cornersUnlocked.includes(exit), context).toBe(false)
        }
      }
    }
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
