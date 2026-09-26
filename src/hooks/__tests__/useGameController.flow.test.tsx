import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StrictMode, type ReactNode } from 'react'
import { AI_ACTION_DELAY_MS, useGameController } from '../useGameController'
import { getNeighbors } from '../../engine/hexMap'
import { createInitialGameState } from '../../engine/gameState'

let diceRolls: Array<[number, number]> = []
let singleDieRolls: number[] = []
let storage: Map<string, string>

vi.mock('../../engine/dice', () => ({
  rollDice: vi.fn(() => diceRolls.shift() ?? [1, 1]),
  rollSingleDie: vi.fn(() => singleDieRolls.shift() ?? 1),
}))

describe('useGameController flow scenarios', () => {
  beforeEach(() => {
    vi.useRealTimers()
    diceRolls = []
    singleDieRolls = []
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
    vi.restoreAllMocks()
  })

  it('stops auto-resolving a chase when the caught expedition must choose what to abandon', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.turnPhase = 'chase'
    state.chaseState = {
      fleeingPlayerId: 0,
      pursuingCreatureId: 'tyrannosaurus',
      expeditionPosition: 2,
      creaturePosition: 1,
    }
    state.players[0].tools = ['rifle', 'machete']
    state.players[0].rifleAmmo = [5]
    // Expedition rolls 1 (to 3), creature rolls 5 (to 6): caught on the first round.
    singleDieRolls = [1, 5]
    const { result } = renderHook(() => useGameController())
    act(() => result.current.loadGame(state))

    act(() => result.current.autoResolveChase())

    expect(result.current.gameState?.turnPhase).toBe('chase')
    expect(result.current.gameState?.chaseState?.awaitingDrop).toBe(true)
    expect(result.current.gameState?.players[0].tools).toEqual(['rifle', 'machete'])
    expect(result.current.chaseResult).toBeNull()

    act(() => result.current.dispatch({ type: 'abandonChaseItem', choice: { kind: 'tool', toolIndex: 1 } }))
    expect(result.current.gameState?.players[0].tools).toEqual(['rifle'])
    expect(result.current.gameState?.chaseState?.awaitingDrop).toBe(false)
  })

  it('schedules one readable AI action at a time under StrictMode', () => {
    vi.useFakeTimers()
    diceRolls = [[2, 3]]
    const wrapper = ({ children }: { children: ReactNode }) => (
      <StrictMode>{children}</StrictMode>
    )
    const { result, unmount } = renderHook(() => useGameController(), { wrapper })

    act(() => {
      result.current.startGame({
        playerCount: 2,
        aiPlayers: [0],
        playerNames: ['AI', 'Human'],
      })
    })

    act(() => vi.advanceTimersByTime(AI_ACTION_DELAY_MS))

    expect(result.current.gameState?.turnPhase).toBe('moveOnTrack')
    expect(result.current.gameState?.currentDiceRoll).toEqual([2, 3])
    expect(result.current.gameState?.gameLog.filter((entry) => entry.includes(' rolls '))).toHaveLength(1)

    for (let step = 0; step < 4; step++) {
      act(() => vi.advanceTimersByTime(AI_ACTION_DELAY_MS))
    }

    expect(result.current.gameState).toMatchObject({
      currentPlayerIndex: 1,
      turnPhase: 'rollDice',
    })
    unmount()
    vi.useRealTimers()
  })

  it('cancels a stale AI action when a different game is loaded', () => {
    vi.useFakeTimers()
    const { result, unmount } = renderHook(() => useGameController())
    act(() => result.current.startGame({ playerCount: 2, aiPlayers: [0] }))

    const loaded = structuredClone(result.current.gameState!)
    loaded.players[0].isAI = false
    loaded.gameLog.push('Loaded human game.')
    act(() => result.current.loadGame(loaded))
    act(() => vi.advanceTimersByTime(AI_ACTION_DELAY_MS * 2))

    expect(result.current.gameState?.turnPhase).toBe('rollDice')
    expect(result.current.gameState?.currentDiceRoll).toBeNull()
    expect(result.current.gameState?.gameLog.at(-1)).toBe('Loaded human game.')
    unmount()
    vi.useRealTimers()
  })

  it('drives an adventure battle through controller helpers and autosaves the result', () => {
    diceRolls = [[1, 1]]
    singleDieRolls = [5, 1, 6, 6]

    const { result } = renderHook(() => useGameController())

    act(() => {
      result.current.startGame({
        playerCount: 2,
        aiPlayers: [],
        playerNames: ['Alice', 'Bob'],
      })
    })

    const arranged = structuredClone(result.current.gameState!)
    arranged.players[0].pawnHexId = 'centralLake'
    arranged.players[0].pawnInCamp = false
    arranged.players[0].tools = ['rifle']
    arranged.players[0].rifleAmmo = [5]

    act(() => {
      result.current.loadGame(arranged)
    })

    act(() => {
      result.current.dispatch({ type: 'skipToAdventure' })
    })
    expect(result.current.gameState?.turnPhase).toBe('adventure')
    expect(result.current.gameState?.players[0].currentAdventure).toBe('C')

    act(() => {
      result.current.rollAdventureDie()
    })
    expect(result.current.gameState?.turnPhase).toBe('combat')
    expect(result.current.gameState?.combatSubPhase).toBe('creatureRoll')

    act(() => {
      result.current.rollCombatCreatureDie()
    })
    expect(result.current.gameState?.combatSubPhase).toBe('weaponSelect')
    expect(result.current.gameState?.combatCreatureDieRoll).toBe(1)

    act(() => {
      result.current.fightCombat([{ type: 'rifle', rifleIndex: 0 }])
    })
    expect(result.current.gameState?.combatSubPhase).toBe('result')
    expect(result.current.gameState?.lastCombatResult?.outcome).toBe('win')

    act(() => {
      result.current.continueCombat()
    })

    expect(result.current.gameState?.turnPhase).toBe('adventure')
    expect(result.current.gameState?.players[0].currentAdventureFrame).toBe(5)
    expect(result.current.gameState?.players[0].rifleAmmo).toEqual([4])
    expect(window.localStorage.getItem('lost-world-autosave')).toContain('"turnPhase":"adventure"')
  })

  it('computes valid moves while a controller-driven turn crosses track and plateau', () => {
    diceRolls = [[1, 1]]
    const { result } = renderHook(() => useGameController())

    act(() => {
      result.current.startGame({ playerCount: 2, aiPlayers: [] })
    })

    act(() => {
      result.current.rollDice()
    })

    expect(result.current.gameState?.turnPhase).toBe('moveOnTrack')
    expect(result.current.validTrackMoves).toEqual([2])

    act(() => {
      result.current.dispatch({
        type: 'moveOnTrack',
        targetSquare: result.current.validTrackMoves[0],
      })
    })
    act(() => {
      result.current.dispatch({ type: 'resolveTrackAction' })
    })

    expect(result.current.gameState?.turnPhase).toBe('moveOnPlateau')
    const revealTarget = result.current.validHexMoves.find((hexId) => hexId !== 'camp')
    expect(revealTarget).toBeDefined()

    const arranged = structuredClone(result.current.gameState!)
    arranged.unexploredTileAssignments = { [revealTarget!]: 'discovery-map' }
    arranged.revealedHexes = {}

    act(() => {
      result.current.loadGame(arranged)
    })
    expect(result.current.validHexMoves).toContain(revealTarget)

    act(() => {
      result.current.dispatch({ type: 'moveOnPlateau', targetHex: revealTarget! })
    })

    expect(result.current.gameState?.turnPhase).toBe('endTurn')
    expect(result.current.gameState?.players[0].pawnInCamp).toBe(false)
    expect(result.current.gameState?.players[0].escapeItems).toContain('lostMap')
    expect(result.current.revealEvent?.title).toBe('Lost Map')
  })

  it('shows an immediate Event Card drawn during an adventure', () => {
    const { result } = renderHook(() => useGameController())
    act(() => result.current.startGame({
      playerCount: 2,
      aiPlayers: [],
      playerNames: ['Alice', 'Bob'],
    }))

    const arranged = structuredClone(result.current.gameState!)
    arranged.turnPhase = 'adventure'
    arranged.players[0].pawnHexId = 'landmark-pterodactyl-rookery'
    arranged.players[0].pawnInCamp = false
    arranged.players[0].currentAdventure = 'J'
    arranged.players[0].currentAdventureFrame = 1
    arranged.eventDeck = ['evt_34']
    act(() => result.current.loadGame(arranged))

    act(() => result.current.dispatch({ type: 'rollAdventureDie', dieRoll: 6 }))

    expect(result.current.gameState?.players[0].cannotPlayTrackExperienceCards).toBe(true)
    expect(result.current.revealEvent).toMatchObject({
      title: 'Guide Has Deserted You',
      eyebrow: 'Event Card — Immediate!',
      variant: 'event-bad',
      imageUrl: '/assets/cards/event/evt_34.webp',
    })
    expect(result.current.revealEvent?.description).toMatch(
      /may not play an Experience Card on the Movement Track/i,
    )
  })

  it('applies the Lost Compass penalty to controller-provided plateau moves', () => {
    const { result } = renderHook(() => useGameController())
    act(() => result.current.startGame({ playerCount: 2, aiPlayers: [] }))

    const arranged = structuredClone(result.current.gameState!)
    arranged.turnPhase = 'moveOnPlateau'
    arranged.players[0].pawnHexId = 'camp'
    arranged.players[0].movementTrackPosition = 20 // printed allowance 4
    arranged.players[0].plateauMovementPenalty = 3
    arranged.unexploredTileAssignments = {}
    arranged.revealedHexes = {}
    arranged.creaturePositions = {}
    act(() => result.current.loadGame(arranged))

    expect(result.current.validHexMoves).toEqual(
      expect.arrayContaining(['camp', ...getNeighbors('camp')]),
    )
    expect(result.current.validHexMoves).toHaveLength(getNeighbors('camp').length + 1)
  })

  it('materializes and applies an Experience Card reroll through the controller', () => {
    diceRolls = [[1, 2]]
    singleDieRolls = [6]
    const { result } = renderHook(() => useGameController())
    act(() => result.current.startGame({ playerCount: 2, aiPlayers: [] }))

    const arranged = structuredClone(result.current.gameState!)
    arranged.players[0].experienceCards = ['exp_02']
    act(() => result.current.loadGame(arranged))
    act(() => result.current.rollDice({ cardId: 'exp_02', rerollDieIndex: 1 }))

    expect(result.current.gameState?.currentDiceRoll).toEqual([1, 6])
    expect(result.current.gameState?.experienceDiscard).toContain('exp_02')
  })

  it('uses an Add card bonus when reporting how a chase ended', () => {
    const { result } = renderHook(() => useGameController())
    act(() => result.current.startGame({ playerCount: 2, aiPlayers: [] }))

    const arranged = structuredClone(result.current.gameState!)
    arranged.turnPhase = 'chase'
    arranged.chaseState = {
      fleeingPlayerId: 0,
      pursuingCreatureId: 'iguanodon',
      expeditionPosition: 4,
      creaturePosition: -2,
    }
    arranged.players[0].experienceCards = ['exp_01']
    act(() => result.current.loadGame(arranged))
    act(() => result.current.rollChaseDice(
      { cardId: 'exp_01' },
      { expeditionDieRoll: 1, creatureDieRoll: 1 },
    ))

    expect(result.current.chaseResult).toMatchObject({
      reason: 'dinosaurEncounter',
      creatureId: 'iguanodon',
    })
  })

  it('surfaces an engine error to the player instead of failing silently', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { result } = renderHook(() => useGameController())
    act(() => result.current.startGame({ playerCount: 2, aiPlayers: [] }))
    act(() => result.current.dispatch({ type: 'rollDice', diceRoll: [1, 1] }))

    act(() => result.current.dispatch({ type: 'moveOnTrack', targetSquare: 12 }))

    expect(result.current.gameState?.players[0].movementTrackPosition).toBe(0)
    expect(result.current.revealEvent).toMatchObject({
      title: 'Action failed',
      variant: 'event-bad',
    })
    expect(result.current.revealEvent?.description).toMatch(/invalid track destination/i)
  })

  it('stops dispatching turn actions after an escape victory', () => {
    const { result } = renderHook(() => useGameController())

    act(() => {
      result.current.startGame({ playerCount: 1, aiPlayers: [] })
    })

    const arranged = structuredClone(result.current.gameState!)
    arranged.turnPhase = 'adventureEnd'
    arranged.players[0].pawnHexId = 'pinnacle'
    arranged.players[0].pawnInCamp = false
    arranged.players[0].victoryPoints = 25
    arranged.players[0].escapeItems = ['rope']
    arranged.players[0].currentAdventure = 'I'
    arranged.players[0].currentAdventureFrame = 14

    act(() => {
      result.current.loadGame(arranged)
      result.current.dispatch({ type: 'endAdventure' })
    })

    expect(result.current.gameState?.gameOver).toBe(true)
    const finished = result.current.gameState

    act(() => {
      result.current.dispatch({ type: 'endTurn' })
      result.current.rollDice()
    })

    expect(result.current.gameState).toBe(finished)
  })

  it('rolls both expeditions through the staged combat controller flow', () => {
    singleDieRolls = [6, 1]
    const { result } = renderHook(() => useGameController())

    act(() => {
      result.current.startGame({ playerCount: 2, aiPlayers: [] })
    })
    const arranged = structuredClone(result.current.gameState!)
    arranged.turnPhase = 'endTurn'
    arranged.players[0].pawnHexId = 'pinnacle'
    arranged.players[0].pawnInCamp = false
    arranged.players[1].pawnHexId = 'pinnacle'
    arranged.players[1].pawnInCamp = false

    act(() => result.current.loadGame(arranged))
    act(() => result.current.dispatch({
      type: 'declareExpeditionAttack',
      defenderIndex: 1,
    }))
    act(() => result.current.dispatch({
      type: 'selectExpeditionAttackerWeapons',
      weaponChoices: [],
    }))
    act(() => result.current.fightExpeditionCombat([]))

    expect(result.current.gameState?.pendingExpeditionCombat?.result).toMatchObject({
      outcome: 'attackerWins',
      attackerStrength: 6,
      defenderStrength: 1,
    })
    expect(result.current.gameState?.players[1]).toMatchObject({
      pawnHexId: 'camp',
      lostTurn: true,
    })
  })
})
