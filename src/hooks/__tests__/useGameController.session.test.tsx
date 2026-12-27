import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useGameController } from '../useGameController'
import { MOVEMENT_TRACK } from '../../engine/board'
import { createInitialGameState, type GameState } from '../../engine/gameState'

let storage: Map<string, string>
let storageFull = false

beforeEach(() => {
  storage = new Map()
  storageFull = false
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (storageFull) throw new DOMException('Quota exceeded', 'QuotaExceededError')
        storage.set(key, value)
      },
      removeItem: (key: string) => { storage.delete(key) },
    },
  })
})

/** Ann (human) and Bot (computer); the given seat is about to resolve an Experience square. */
function experienceSquare(seat: number): GameState {
  const state = createInitialGameState({ playerCount: 2, aiPlayers: [1], playerNames: ['Ann', 'Bot'] })
  state.currentPlayerIndex = seat
  state.turnPhase = 'resolveTrackAction'
  state.players[seat].movementTrackPosition = MOVEMENT_TRACK.findIndex((square) => square.type === 'experience')
  state.players[seat].pawnInCamp = false
  state.players[seat].pawnHexId = 'pinnacle'
  state.experienceDeck = ['exp_01', ...state.experienceDeck.filter((id) => id !== 'exp_01')]
  return state
}

/** A chase one roll from Camp for the given seat. */
function nearlyEscaped(seat: number): GameState {
  const state = createInitialGameState({ playerCount: 2, aiPlayers: [1], playerNames: ['Ann', 'Bot'] })
  state.currentPlayerIndex = seat
  state.turnPhase = 'chase'
  state.chaseState = { fleeingPlayerId: seat, pursuingCreatureId: 'tyrannosaurus', expeditionPosition: 14, creaturePosition: 0 }
  return state
}

// A long AI delay keeps the computer seat from acting during these tests.
const slowAI = { aiActionDelayMs: 60_000 }

describe('Card draw banners (V-33)', () => {
  it('show a human their own card', () => {
    const { result } = renderHook(() => useGameController(slowAI))
    act(() => result.current.loadGame(experienceSquare(0)))
    act(() => result.current.dispatch({ type: 'resolveTrackAction' }))

    expect(result.current.revealEvent).toMatchObject({ title: 'Jungle Path', eyebrow: 'Experience Card' })
  })

  it('announce a computer seat\'s draw without showing the card', () => {
    const { result } = renderHook(() => useGameController(slowAI))
    act(() => result.current.loadGame(experienceSquare(1)))
    act(() => result.current.dispatch({ type: 'resolveTrackAction' }))

    expect(result.current.revealEvent).toMatchObject({ title: 'Bot draws a card', description: 'It is kept face down.' })
    expect(result.current.revealEvent?.imageUrl).toBeUndefined()
  })
})

describe('The chase result screen (V-35)', () => {
  it('appears for a human who escapes to Camp', () => {
    const { result } = renderHook(() => useGameController(slowAI))
    act(() => result.current.loadGame(nearlyEscaped(0)))
    act(() => result.current.dispatch({ type: 'advanceChase', expeditionDieRoll: 3, creatureDieRoll: 1 }))
    expect(result.current.chaseResult).toMatchObject({ reason: 'camp' })
  })

  it('does not appear for a computer seat\'s chase', () => {
    const { result } = renderHook(() => useGameController(slowAI))
    act(() => result.current.loadGame(nearlyEscaped(1)))
    act(() => result.current.dispatch({ type: 'advanceChase', expeditionDieRoll: 3, creatureDieRoll: 1 }))
    expect(result.current.gameState?.chaseState).toBeNull()
    expect(result.current.chaseResult).toBeNull()
  })
})

describe('Sessions (V-34, V-37)', () => {
  it('start, load, and leave as fresh sessions', () => {
    const { result } = renderHook(() => useGameController(slowAI))
    const first = result.current.sessionId
    act(() => result.current.startGame({ playerCount: 2, aiPlayers: [1] }))
    const started = result.current.sessionId
    expect(started).not.toBe(first)

    act(() => result.current.loadGame(nearlyEscaped(0)))
    expect(result.current.sessionId).not.toBe(started)

    act(() => result.current.exitGame())
    expect(result.current.gameState).toBeNull()
    expect(result.current.aiThinking).toBe(false)
    expect(result.current.isAITurn).toBe(false)
  })

  it('drop a computer seat\'s queued notes from the previous game', () => {
    const drainNotes = vi.fn(() => ['stale note'])
    const { result } = renderHook(() => useGameController({
      ...slowAI,
      ai: {
        chooseTrackMove: (_, moves) => moves[0],
        chooseHexMove: (_, hexes) => hexes[0],
        chooseCombatWeapons: () => [],
        chooseAdventureOrMove: () => 'move',
        chooseTrackActionTarget: () => undefined,
        respondToTrade: () => ({ accept: false }),
        drainNotes,
      },
    }))
    act(() => result.current.startGame({ playerCount: 2, aiPlayers: [1] }))
    expect(drainNotes).toHaveBeenCalled()
  })
})

describe('Auto-save failures (V-38)', () => {
  it('warn once, not on every action', () => {
    const { result } = renderHook(() => useGameController(slowAI))
    act(() => result.current.startGame({ playerCount: 2, aiPlayers: [] }))
    storageFull = true

    act(() => result.current.dispatch({ type: 'rollDice', diceRoll: [2, 3] }))
    expect(result.current.revealEvent).toMatchObject({ title: 'Auto-save failed', eyebrow: 'Save Warning' })
    const warning = result.current.revealEvent!.id

    const target = result.current.validTrackMoves[0]
    act(() => result.current.dispatch({ type: 'moveOnTrack', targetSquare: target }))
    expect(result.current.revealEvent?.id ?? warning).toBe(warning)
  })
})

it('shows the lost turn on both discovery and re-entry into Bamboo Brake', () => {
  const { result } = renderHook(() => useGameController(slowAI))
  for (const revealed of [false, true]) {
    const state = experienceSquare(0)
    state.turnPhase = 'moveOnPlateau'
    state.players[0].movementTrackPosition = 0
    state.players[0].pawnHexId = 'hex_1_-2'
    const targetHex = 'hex_0_-2'
    delete state.unexploredTileAssignments[targetHex]
    const sites = revealed ? state.revealedHexes : state.unexploredTileAssignments
    sites[targetHex] = 'hazard-bamboo'
    act(() => result.current.loadGame(state))
    act(() => result.current.dispatch({ type: 'moveOnPlateau', targetHex }))
    expect(result.current.revealEvent).toMatchObject({
      title: 'Bamboo Brake', eyebrow: 'Hazard', description: 'Ann misses their next turn.',
    })
  }
})
