import { describe, it, expect } from 'vitest'
import {
  awardVP,
  deductVP,
  getPlayerVP,
  canAttemptEscape,
  getEscapeItems,
  checkVictory,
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

describe('canAttemptEscape', () => {
  it('returns true with 25+ VP and an escape item', () => {
    let state = makeTestState()
    state = withPlayer(state, 0, {
      victoryPoints: 25,
      escapeItems: ['lostMap'],
    })

    expect(canAttemptEscape(state, 0)).toBe(true)
  })

  it('returns false with < 25 VP', () => {
    let state = makeTestState()
    state = withPlayer(state, 0, {
      victoryPoints: 24,
      escapeItems: ['lostMap'],
    })

    expect(canAttemptEscape(state, 0)).toBe(false)
  })

  it('returns false with no escape items', () => {
    let state = makeTestState()
    state = withPlayer(state, 0, {
      victoryPoints: 30,
      escapeItems: [],
      eventCards: [],
    })

    expect(canAttemptEscape(state, 0)).toBe(false)
  })

  it('returns true when escape item comes from event card', () => {
    let state = makeTestState()
    state = withPlayer(state, 0, {
      victoryPoints: 25,
      escapeItems: ['evt_21'], // event card escape item
    })

    expect(canAttemptEscape(state, 0)).toBe(true)
  })
})

describe('getEscapeItems', () => {
  it('returns tile-discovery escape items', () => {
    const player: PlayerState = {
      ...makeTestState().players[0],
      escapeItems: ['lostMap', 'tarpaulin'],
    }

    const items = getEscapeItems(player)
    expect(items).toContain('lostMap')
    expect(items).toContain('tarpaulin')
  })

  it('returns event card escape items from escapeItems array', () => {
    const player: PlayerState = {
      ...makeTestState().players[0],
      escapeItems: ['evt_21'],
    }

    const items = getEscapeItems(player)
    expect(items).toContain('evt_21')
  })

  it('returns combined items from both sources', () => {
    const player: PlayerState = {
      ...makeTestState().players[0],
      escapeItems: ['rope', 'evt_22'],
    }

    const items = getEscapeItems(player)
    expect(items).toHaveLength(2)
    expect(items).toContain('rope')
    expect(items).toContain('evt_22')
  })
})

// ---------------------------------------------------------------------------
// Victory Check
// ---------------------------------------------------------------------------

describe('checkVictory', () => {
  it('sets gameOver and winnerId when a player has escaped with 25+ VP', () => {
    let state = makeTestState()
    state = withPlayer(state, 0, {
      victoryPoints: 25,
      escapeItems: ['lostMap'],
    })
    // Mark player as having escaped
    state = { ...state, gameOver: false, winnerId: null }
    // Simulate escape completion by setting a flag
    state = withPlayer(state, 0, { pawnHexId: 'escaped' })

    const result = checkVictory(state)
    expect(result.gameOver).toBe(true)
    expect(result.winnerId).toBe(0)
  })

  it('does not set gameOver if no player has escaped', () => {
    let state = makeTestState()
    state = withPlayer(state, 0, {
      victoryPoints: 30,
      escapeItems: ['lostMap'],
      pawnHexId: 'camp',
    })

    const result = checkVictory(state)
    expect(result.gameOver).toBe(false)
    expect(result.winnerId).toBeNull()
  })

  it('does not set gameOver if player escaped but has < 25 VP', () => {
    let state = makeTestState()
    state = withPlayer(state, 0, {
      victoryPoints: 20,
      escapeItems: ['lostMap'],
      pawnHexId: 'escaped',
    })

    const result = checkVictory(state)
    expect(result.gameOver).toBe(false)
    expect(result.winnerId).toBeNull()
  })
})
