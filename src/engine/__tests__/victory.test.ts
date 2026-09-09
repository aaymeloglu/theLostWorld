import { describe, it, expect } from 'vitest'
import {
  awardVP,
  canEscapeFromAdventure,
  deductVP,
  getPlayerVP,
  isEscapeAdventure,
} from '../victory'
import { createInitialGameState, type GameState, type PlayerState } from '../gameState'

/**
 * Helper: create a test game state.
 */
function makeTestState(): GameState {
  return createInitialGameState({
    playerCount: 2,
    aiPlayers: [],
    playerNames: ['Alice', 'Bob'],
  })
}

/**
 * Helper: set player properties.
 */
function withPlayer(
  state: GameState,
  playerIndex: number,
  overrides: Partial<PlayerState>,
): GameState {
  const players = state.players.map((p, i) =>
    i === playerIndex ? { ...p, ...overrides } : p,
  )
  return { ...state, players }
}

// ---------------------------------------------------------------------------
// VP Tracking
// ---------------------------------------------------------------------------

describe('getPlayerVP', () => {
  it('returns the player victoryPoints', () => {
    let state = makeTestState()
    state = withPlayer(state, 0, { victoryPoints: 15 })
    expect(getPlayerVP(state, 0)).toBe(15)
  })
})

describe('awardVP', () => {
  it('increases VP and adds a log entry', () => {
    let state = makeTestState()
    state = withPlayer(state, 0, { victoryPoints: 10 })

    const result = awardVP(state, 0, 5, 'discovered landmark')
    expect(result.players[0].victoryPoints).toBe(15)
    expect(result.gameLog.some((msg) => msg.includes('5') && msg.includes('VP'))).toBe(true)
  })
})

describe('deductVP', () => {
  it('decreases VP and adds a log entry', () => {
    let state = makeTestState()
    state = withPlayer(state, 0, { victoryPoints: 10 })

    const result = deductVP(state, 0, 3, 'lost battle')
    expect(result.players[0].victoryPoints).toBe(7)
    expect(result.gameLog.some((msg) => msg.includes('VP'))).toBe(true)
  })

  it('does not go below 0', () => {
    let state = makeTestState()
    state = withPlayer(state, 0, { victoryPoints: 2 })

    const result = deductVP(state, 0, 5, 'big loss')
    expect(result.players[0].victoryPoints).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// Escape
// ---------------------------------------------------------------------------

describe('escape Adventure requirements', () => {
  const player = (overrides: Partial<PlayerState>): PlayerState => ({
    ...makeTestState().players[0],
    ...overrides,
  })

  it.each([
    ['D', 'tarpaulin'],
    ['D', 'evt_23'],
    ['F', 'lostMap'],
    ['F', 'evt_22'],
    ['I', 'rope'],
    ['I', 'evt_21'],
  ] as const)('allows Adventure %s with its matching item %s', (adventureId, itemId) => {
    expect(canEscapeFromAdventure(player({ victoryPoints: 25, escapeItems: [itemId] }), adventureId)).toBe(true)
  })

  it('checks the score at completion', () => {
    expect(canEscapeFromAdventure(player({ victoryPoints: 24, escapeItems: ['rope'] }), 'I')).toBe(false)
    expect(canEscapeFromAdventure(player({ victoryPoints: 25, escapeItems: ['rope'] }), 'I')).toBe(true)
  })

  it('does not accept an item belonging to a different escape Adventure', () => {
    expect(canEscapeFromAdventure(player({ victoryPoints: 30, escapeItems: ['lostMap'] }), 'I')).toBe(false)
  })

  it('recognizes only the three escape Adventures', () => {
    expect(isEscapeAdventure('D')).toBe(true)
    expect(isEscapeAdventure('F')).toBe(true)
    expect(isEscapeAdventure('I')).toBe(true)
    expect(isEscapeAdventure('C')).toBe(false)
  })
})
