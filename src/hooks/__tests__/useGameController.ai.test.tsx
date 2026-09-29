import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useGameController } from '../useGameController'
import { RandomAI, type AIDecision } from '../../ai/aiPlayer'
import type { GameState } from '../../engine/gameState'
import type { PendingTrade } from '../../engine/trading'

let storage: Map<string, string>

/** RandomAI whose hex-move answers arrive asynchronously, like JevAI's. */
class SlowAI implements AIDecision {
  private inner: RandomAI
  private notes: string[] = []
  constructor(random: () => number) {
    this.inner = new RandomAI(random)
  }
  chooseTrackMove(state: GameState, validMoves: number[]) {
    return this.inner.chooseTrackMove(state, validMoves)
  }
  async chooseHexMove(state: GameState, validHexes: string[]): Promise<string> {
    await new Promise((r) => setTimeout(r, 5))
    const hex = this.inner.chooseHexMove(state, validHexes)
    this.notes.push(`Test AI: moves to ${hex}`)
    return hex
  }
  chooseCombatWeapons(state: GameState, playerIndex: number) {
    return this.inner.chooseCombatWeapons(state, playerIndex)
  }
  chooseAdventureOrMove(state: GameState, playerIndex: number) {
    return this.inner.chooseAdventureOrMove(state, playerIndex)
  }
  chooseTrackActionTarget(state: GameState, playerIndex: number) {
    return this.inner.chooseTrackActionTarget(state, playerIndex)
  }
  respondToTrade(state: GameState, trade: PendingTrade) {
    return this.inner.respondToTrade(state, trade)
  }
  drainNotes(): string[] {
    const out = this.notes
    this.notes = []
    return out
  }
}

describe('useGameController with an injected AI', () => {
  beforeEach(() => {
    storage = new Map()
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: vi.fn((key: string) => storage.get(key) ?? null),
        setItem: vi.fn((key: string, value: string) => {
          storage.set(key, value)
        }),
        removeItem: vi.fn((key: string) => {
          storage.delete(key)
        }),
      },
    })
  })

  it('plays an async AI seat, shows thinking, and appends its notes to the journal', async () => {
    const ai = new SlowAI(() => 0.5)
    const { result } = renderHook(() => useGameController({ ai, aiActionDelayMs: 0 }))

    act(() => {
      result.current.startGame({ playerCount: 2, aiPlayers: [0], playerNames: ['Bot', 'Human'] })
    })
    expect(result.current.isAITurn).toBe(true)

    await waitFor(() => {
      expect(result.current.gameState?.currentPlayerIndex).toBe(1)
    }, { timeout: 4000 })

    expect(result.current.isAITurn).toBe(false)
    expect(result.current.aiThinking).toBe(false)
    expect(result.current.gameState?.players[0].movementTrackPosition).not.toBe(0)
    expect(result.current.gameState?.gameLog.some((l) => l.startsWith('Test AI: moves to'))).toBe(true)
    expect(window.localStorage.getItem('lost-world-autosave')).toContain('"currentPlayerIndex":1')
  })

  it('recovers when the AI plans an action the engine rejects', async () => {
    // Like JevAI committing two Allies: the engine throws, and without a
    // fallback the AI seat would never act again.
    const ai = new SlowAI(() => 0.5)
    ai.chooseTrackMove = () => -1
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { result } = renderHook(() => useGameController({ ai, aiActionDelayMs: 0 }))

    act(() => {
      result.current.startGame({ playerCount: 2, aiPlayers: [0], playerNames: ['Bot', 'Human'] })
    })

    await waitFor(() => {
      expect(result.current.gameState?.currentPlayerIndex).toBe(1)
    }, { timeout: 4000 })
    expect(warn).toHaveBeenCalledWith('AI action rejected, using fallback:', expect.any(String), expect.anything())
    warn.mockRestore()
  })

  it('catches an AI move to a hex that does not exist, and plays a legal one', async () => {
    // Only possible because the engine now refuses unreachable plateau moves.
    const ai = new SlowAI(() => 0.5)
    ai.chooseHexMove = async () => 'bogus'
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { result } = renderHook(() => useGameController({ ai, aiActionDelayMs: 0 }))

    act(() => {
      result.current.startGame({ playerCount: 2, aiPlayers: [0], playerNames: ['Bot', 'Human'] })
    })

    await waitFor(() => {
      expect(result.current.gameState?.currentPlayerIndex).toBe(1)
    }, { timeout: 4000 })
    expect(result.current.gameState?.players[0].pawnHexId).not.toBe('bogus')
    warn.mockRestore()
  })

  it('recovers when an async AI decision rejects', async () => {
    const ai = new SlowAI(() => 0.5)
    ai.chooseHexMove = async () => {
      throw new Error('Jev unavailable')
    }
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { result } = renderHook(() => useGameController({ ai, aiActionDelayMs: 0 }))

    act(() => {
      result.current.startGame({ playerCount: 2, aiPlayers: [0], playerNames: ['Bot', 'Human'] })
    })

    await waitFor(() => {
      expect(result.current.gameState?.currentPlayerIndex).toBe(1)
    }, { timeout: 4000 })
    expect(result.current.aiThinking).toBe(false)
    error.mockRestore()
    warn.mockRestore()
  })

  it('defaults to RandomAI when no AI is supplied', async () => {
    const { result } = renderHook(() => useGameController({ aiActionDelayMs: 0 }))
    act(() => {
      result.current.startGame({ playerCount: 2, aiPlayers: [0] })
    })
    await waitFor(() => {
      expect(result.current.gameState?.currentPlayerIndex).toBe(1)
    }, { timeout: 4000 })
  })
})
