import { describe, it, expect } from 'vitest'
import {
  RandomAI,
  chooseAIAction,
  chooseFallbackAIAction,
  executeAITurn,
  getAIActionRejection,
  isCurrentPlayerAI,
  isInteractionPlayerAI,
} from '../aiPlayer'
import { createInitialGameState, type GameState, type PlayerState } from '../../engine/gameState'
import { getNeighbors } from '../../engine/hexMap'
import { getValidCreatureMoveTargets } from '../../engine/creatureMovement'
import { advanceTurn, type TurnAction } from '../../engine/turnMachine'
import { AI_DEFAULT_LOADOUT } from '../../engine/tools'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeTestState(overrides?: Partial<GameState>): GameState {
  const state = createInitialGameState({
    playerCount: 2,
    aiPlayers: [1],
    playerNames: ['Human', 'AI Bot'],
  })
  return { ...state, ...overrides }
}

function equipPlayer(
  state: GameState,
  playerIndex: number,
  equip: Partial<PlayerState>,
): GameState {
  const players = state.players.map((p, i) =>
    i === playerIndex ? { ...p, ...equip } : p,
  )
  return { ...state, players }
}

/** Deterministic "random" that returns values from a fixed sequence. */
function seededRandom(values: number[]): () => number {
  let idx = 0
  return () => {
    const val = values[idx % values.length]
    idx++
    return val
  }
}

function deterministicRandom(seed: number): () => number {
  let value = seed >>> 0
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    return value / 0x100000000
  }
}

// ---------------------------------------------------------------------------
// RandomAI.chooseTrackMove
// ---------------------------------------------------------------------------

describe('RandomAI.chooseTrackMove', () => {
  it('picks from valid moves and never picks an invalid one', () => {
    const ai = new RandomAI(seededRandom([0.5]))
    const state = makeTestState()
    const validMoves = [3, 7, 12]
    const chosen = ai.chooseTrackMove(state, validMoves)
    expect(validMoves).toContain(chosen)
  })

  it('picks the only valid move when there is one', () => {
    const ai = new RandomAI(seededRandom([0.99]))
    const state = makeTestState()
    const chosen = ai.chooseTrackMove(state, [5])
    expect(chosen).toBe(5)
  })

  it('throws when no valid moves', () => {
    const ai = new RandomAI()
    const state = makeTestState()
    expect(() => ai.chooseTrackMove(state, [])).toThrow('no valid moves')
  })
})

// ---------------------------------------------------------------------------
// RandomAI.chooseHexMove
// ---------------------------------------------------------------------------

describe('RandomAI.chooseHexMove', () => {
  it('picks from valid hex IDs', () => {
    const ai = new RandomAI(seededRandom([0.0]))
    const state = makeTestState()
    const validHexes = ['hex_0_0', 'hex_1_0', 'hex_0_1']
    const chosen = ai.chooseHexMove(state, validHexes)
    expect(validHexes).toContain(chosen)
  })

  it('prefers unexplored hexes when available', () => {
    const ai = new RandomAI(seededRandom([0.0]))
    const state = makeTestState()
    state.players[0].completedAdventures = 'ABCDEFGHIJKLMNO'.split('')
    // Get actual unexplored hex IDs from state
    const unexploredHexIds = Object.keys(state.unexploredTileAssignments).filter(
      (hexId) => !(hexId in state.revealedHexes),
    )

    if (unexploredHexIds.length > 0) {
      const validHexes = ['camp', unexploredHexIds[0]]
      const chosen = ai.chooseHexMove(state, validHexes)
      // Should prefer the unexplored hex
      expect(chosen).toBe(unexploredHexIds[0])
    }
  })

  it('throws when no valid hexes', () => {
    const ai = new RandomAI()
    const state = makeTestState()
    expect(() => ai.chooseHexMove(state, [])).toThrow('no valid hexes')
  })
})

// ---------------------------------------------------------------------------
// RandomAI.chooseCombatWeapons
// ---------------------------------------------------------------------------

describe('RandomAI.chooseCombatWeapons', () => {
  it('uses gas bomb when available', () => {
    const ai = new RandomAI()
    let state = makeTestState()
    state = equipPlayer(state, 0, { tools: ['gasBomb', 'rifle'], rifleAmmo: [5] })

    const weapons = ai.chooseCombatWeapons(state, 0)
    expect(weapons).toHaveLength(1)
    expect(weapons[0].type).toBe('gasBomb')
  })

  it('uses all available rifles (up to 2)', () => {
    const ai = new RandomAI()
    let state = makeTestState()
    state = equipPlayer(state, 0, { tools: ['rifle', 'rifle'], rifleAmmo: [5, 3] })

    const weapons = ai.chooseCombatWeapons(state, 0)
    expect(weapons).toHaveLength(2)
    expect(weapons[0].type).toBe('rifle')
    expect(weapons[1].type).toBe('rifle')
  })

  it('returns empty array when no weapons available', () => {
    const ai = new RandomAI()
    let state = makeTestState()
    state = equipPlayer(state, 0, { tools: [], rifleAmmo: [] })

    const weapons = ai.chooseCombatWeapons(state, 0)
    expect(weapons).toHaveLength(0)
  })

  it('uses an available Bamboo Brake Bow', () => {
    const ai = new RandomAI()
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      craftedBattleBonus: { sourceCardId: 'evt_28', remainingUses: 2 },
    })

    expect(ai.chooseCombatWeapons(state, 0)).toContainEqual({ type: 'craftedBow' })
  })
})

// ---------------------------------------------------------------------------
// RandomAI.chooseAdventureOrMove
// ---------------------------------------------------------------------------

describe('RandomAI.chooseAdventureOrMove', () => {
  it('returns adventure when random < 0.3', () => {
    const ai = new RandomAI(seededRandom([0.1]))
    const state = makeTestState()
    expect(ai.chooseAdventureOrMove(state, 0)).toBe('adventure')
  })

  it('returns move when random >= 0.3', () => {
    const ai = new RandomAI(seededRandom([0.5]))
    const state = makeTestState()
    expect(ai.chooseAdventureOrMove(state, 0)).toBe('move')
  })
})

describe('RandomAI.chooseTrackActionTarget', () => {
  it('chooses only legal destinations when moving a creature', () => {
    const ai = new RandomAI(seededRandom([0]))
    const state = makeTestState()
    state.players[0].movementTrackPosition = 2
    const sourceHex = getNeighbors('camp')[0]
    state.creaturePositions = Object.fromEntries(
      Object.keys(state.creaturePositions).map((creatureId) => [creatureId, '']),
    )
    state.creaturePositions.tyrannosaurus = sourceHex

    const choice = ai.chooseTrackActionTarget(state, 0)

    expect(choice?.type).toBe('moveCreature')
    if (choice?.type === 'moveCreature') {
      expect(choice.targetHex).not.toBe('camp')
      expect(getValidCreatureMoveTargets('tyrannosaurus', sourceHex)).toContain(
        choice.targetHex,
      )
    }
  })
})

// ---------------------------------------------------------------------------
// isCurrentPlayerAI
// ---------------------------------------------------------------------------

describe('isCurrentPlayerAI', () => {
  it('returns false for human player', () => {
    const state = makeTestState()
    state.currentPlayerIndex = 0
    expect(isCurrentPlayerAI(state)).toBe(false)
  })

  it('returns true for AI player', () => {
    const state = makeTestState()
    state.currentPlayerIndex = 1
    expect(isCurrentPlayerAI(state)).toBe(true)
  })

  it('correctly identifies AI players based on setup', () => {
    const state = createInitialGameState({
      playerCount: 4,
      aiPlayers: [1, 3],
      playerNames: ['P1', 'AI1', 'P2', 'AI2'],
    })

    state.currentPlayerIndex = 0
    expect(isCurrentPlayerAI(state)).toBe(false)

    state.currentPlayerIndex = 1
    expect(isCurrentPlayerAI(state)).toBe(true)

    state.currentPlayerIndex = 2
    expect(isCurrentPlayerAI(state)).toBe(false)

    state.currentPlayerIndex = 3
    expect(isCurrentPlayerAI(state)).toBe(true)
  })
})

describe('isInteractionPlayerAI', () => {
  it('uses the decision owner rather than the nominal turn owner', () => {
    const state = makeTestState()
    state.currentPlayerIndex = 0
    state.turnPhase = 'combat'
    state.pendingCreatureAttack = {
      creatureId: 'pterodactyl',
      playerIndex: 1,
    }

    expect(isCurrentPlayerAI(state)).toBe(false)
    expect(isInteractionPlayerAI(state)).toBe(true)
  })
})

describe('chooseAIAction', () => {
  it('creates a deterministic dice action with injected randomness', () => {
    const state = makeTestState()
    state.currentPlayerIndex = 1
    const ai = new RandomAI(seededRandom([0.9]))

    const action = chooseAIAction(state, ai, seededRandom([0, 0.999]))

    expect(action).toEqual({ type: 'rollDice', diceRoll: [1, 6] })
  })

  it('plans track resolution as an engine action', () => {
    const state = makeTestState({ turnPhase: 'resolveTrackAction' })
    state.currentPlayerIndex = 1
    state.players[1].movementTrackPosition = 3
    const ai = new RandomAI()

    expect(chooseAIAction(state, ai)).toEqual({
      type: 'resolveTrackAction',
      choice: { type: 'event' },
    })
  })

  it('does not attempt an unavailable adventure', () => {
    const state = makeTestState()
    state.currentPlayerIndex = 1
    state.players[1].pawnHexId = 'pinnacle'
    state.players[1].pawnInCamp = false
    state.players[1].mustEndTurnInWater = true
    const ai = new RandomAI(seededRandom([0]))

    expect(chooseAIAction(state, ai, seededRandom([0, 0]))).toEqual({
      type: 'rollDice',
      diceRoll: [1, 1],
    })
  })

  it('plans adventure movement, completion, Event choices, and chases', () => {
    const ai = new RandomAI()
    const state = makeTestState()
    state.currentPlayerIndex = 1
    state.turnPhase = 'adventure'
    state.players[1].currentAdventure = 'I'
    expect(chooseAIAction(state, ai, seededRandom([0]))).toEqual({
      type: 'rollAdventureDie',
      dieRoll: 1,
    })

    state.turnPhase = 'adventureEnd'
    expect(chooseAIAction(state, ai)).toEqual({ type: 'endAdventure' })

    state.turnPhase = 'resolveEvent'
    state.pendingEventResolution = {
      kind: 'choiceLoseExperienceOrReturnToCamp',
      cardId: 'evt_04',
      playerIndex: 1,
    }
    expect(chooseAIAction(state, ai)).toEqual({
      type: 'resolveEvent',
      action: {
        type: 'resolveChoiceLoseExperienceOrReturnToCamp',
        choice: 'returnToCamp',
      },
    })

    state.pendingEventResolution = null
    state.turnPhase = 'chase'
    state.chaseState = {
      fleeingPlayerId: 1,
      pursuingCreatureId: 'pterodactyl',
      expeditionPosition: 0,
      creaturePosition: -3,
    }
    expect(chooseAIAction(state, ai, seededRandom([0, 0.999]))).toEqual({
      type: 'advanceChase',
      expeditionDieRoll: 1,
      creatureDieRoll: 6,
    })
  })

  it('plays a required Adventure Experience Card instead of rolling', () => {
    const state = makeTestState()
    state.currentPlayerIndex = 1
    state.turnPhase = 'adventure'
    state.players[1].currentAdventure = 'A'
    state.players[1].currentAdventureFrame = 3
    state.players[1].adventureMoveRequirement = 'experienceCard'
    state.players[1].experienceCards = ['exp_05']

    expect(chooseAIAction(state, new RandomAI(), seededRandom([0]))).toEqual({
      type: 'useAdventureExperienceCard',
      cardId: 'exp_05',
    })
  })

  it('resolves both kinds of pending Adventure choice', () => {
    const state = makeTestState()
    state.currentPlayerIndex = 1
    state.turnPhase = 'resolveAdventure'
    state.players[1].currentAdventure = 'G'
    state.players[1].currentAdventureFrame = 3
    state.players[1].experienceCards = ['exp_01']
    state.pendingAdventureResolution = {
      kind: 'loseAdventureItem',
      adventureId: 'G',
      frameNumber: 3,
      playerIndex: 1,
      itemTypes: ['tool', 'experienceCard'],
      resumePhase: 'adventure',
    }

    expect(chooseAIAction(state, new RandomAI())).toEqual({
      type: 'resolveAdventureChoice',
      action: {
        type: 'resolveAdventureItemLoss',
        itemType: 'experienceCard',
        itemId: 'exp_01',
      },
    })

    state.pendingAdventureResolution = {
      kind: 'playExperienceOrReturnToCamp',
      adventureId: 'N',
      frameNumber: 7,
      playerIndex: 1,
    }
    expect(chooseAIAction(state, new RandomAI())).toEqual({
      type: 'resolveAdventureChoice',
      action: {
        type: 'resolveAdventureCardOrCamp',
        choice: 'playExperienceCard',
        cardId: 'exp_01',
      },
    })
  })

  it('plays and resolves a legal optional Event Card', () => {
    const ai = new RandomAI()
    const state = makeTestState()
    state.currentPlayerIndex = 1
    state.turnPhase = 'endTurn'
    state.players[1].pawnHexId = 'pinnacle'
    state.players[1].pawnInCamp = false
    state.players[1].eventCards = ['evt_07']

    const play = chooseAIAction(state, ai) as TurnAction
    expect(play).toEqual({ type: 'playEventCard', cardId: 'evt_07', playerIndex: 1 })
    const pending = advanceTurn(state, play!)
    const resolve = chooseAIAction(pending, ai) as TurnAction
    expect(resolve).toMatchObject({
      type: 'resolveEvent',
      action: { type: 'resolveGainChosenToolAtHex' },
    })
    expect(advanceTurn(pending, resolve!).pendingEventResolution).toBeNull()
  })

  it('drives creature combat owned by an AI defender and hands control back to the human', () => {
    const ai = new RandomAI()
    const state = makeTestState()
    state.currentPlayerIndex = 0
    state.turnPhase = 'combat'
    state.pendingCreatureAttack = { creatureId: 'tyrannosaurus', playerIndex: 1 }
    state.combatSubPhase = 'creatureRoll'
    state.players[1].tools = ['gasBomb']

    const result = executeAITurn(state, ai, seededRandom([0]))

    expect(result.currentPlayerIndex).toBe(0)
    expect(result.turnPhase).toBe('endTurn')
    expect(result.pendingCreatureAttack).toBeNull()
    expect(result.players[1].tools).not.toContain('gasBomb')
  })

  it('drives an AI expedition-combat defender through its loot choice', () => {
    const ai = new RandomAI()
    let state = makeTestState()
    state.currentPlayerIndex = 0
    state.turnPhase = 'endTurn'
    state.players[0].pawnHexId = 'pinnacle'
    state.players[0].pawnInCamp = false
    state.players[0].experienceCards = ['exp_01']
    state.players[1].pawnHexId = 'pinnacle'
    state.players[1].pawnInCamp = false
    state.players[1].tools = ['rifle']
    state.players[1].rifleAmmo = [5]
    state = advanceTurn(state, { type: 'declareExpeditionAttack', defenderIndex: 1 })
    state = advanceTurn(state, {
      type: 'selectExpeditionAttackerWeapons',
      weaponChoices: [],
    })

    const result = executeAITurn(state, ai, seededRandom([0, 0.999]))

    expect(result.pendingExpeditionCombat).toMatchObject({
      subPhase: 'result',
      result: { winnerIndex: 1, loserIndex: 0 },
    })
    expect(result.players[1].experienceCards).toContain('exp_01')
    expect(result.currentPlayerIndex).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// executeAITurn
// ---------------------------------------------------------------------------

describe('executeAITurn', () => {
  it('answers a human trade offer and hands control back to the proposer', () => {
    let state = makeTestState({ turnPhase: 'endTurn' })
    state.players[0].victoryPoints = 1
    state.players[1].tools = ['machete']
    state = advanceTurn(state, {
      type: 'proposeTrade',
      offer: {
        partnerIndex: 1,
        give: { toolIndices: [], escapeItems: [], victoryPoints: 1, experienceCardIds: [] },
        request: { toolIndices: [0], escapeItems: [], victoryPoints: 0, experienceCardCount: 0 },
      },
    })
    expect(isInteractionPlayerAI(state)).toBe(true)
    expect(chooseAIAction(state, new RandomAI(seededRandom([0.5]))))
      .toEqual({ type: 'respondToTrade', accept: true, experienceCardIds: [] })

    const result = executeAITurn(state, new RandomAI(seededRandom([0.5])), seededRandom([0.5]))

    expect(result.pendingTrade).toBeNull()
    expect(result.players[0].tools).toEqual(['machete'])
    expect(result.players[1].victoryPoints).toBe(1)
    expect(result.currentPlayerIndex).toBe(0)
    expect(result.turnPhase).toBe('endTurn')
    expect(isInteractionPlayerAI(result)).toBe(false)
  })

  it('runs a complete turn and returns valid state', () => {
    const ai = new RandomAI(seededRandom([0.5, 0.5, 0.5, 0.5, 0.5, 0.5]))
    const state = makeTestState()
    // Set current player to the AI player (index 1), phase rollDice
    state.currentPlayerIndex = 1
    state.turnPhase = 'rollDice'

    const result = executeAITurn(state, ai, seededRandom([0.5]))

    // Turn should have advanced: either endTurn was processed (next player)
    // or we ended in a valid state
    expect(result).toBeDefined()
    expect(result.players).toHaveLength(2)
    // The AI turn should have completed — current player should have changed
    // or we should be in a valid phase
    const validPhases = ['rollDice', 'adventure', 'moveOnTrack', 'resolveTrackAction', 'moveOnPlateau', 'endTurn']
    expect(validPhases).toContain(result.turnPhase)
  })

  it('does not modify the original state', () => {
    const ai = new RandomAI(seededRandom([0.5, 0.5, 0.5, 0.5, 0.5]))
    const state = makeTestState()
    state.currentPlayerIndex = 1
    state.turnPhase = 'rollDice'

    const originalPlayerPos = state.players[1].movementTrackPosition

    executeAITurn(state, ai, seededRandom([0.5]))

    // Original state should be unchanged
    expect(state.players[1].movementTrackPosition).toBe(originalPlayerPos)
    expect(state.turnPhase).toBe('rollDice')
  })

  it('advances the movement track position', () => {
    const ai = new RandomAI(seededRandom([0.5, 0.5, 0.5, 0.5, 0.5, 0.5]))
    const state = makeTestState()
    state.currentPlayerIndex = 1
    state.turnPhase = 'rollDice'

    const result = executeAITurn(state, ai, seededRandom([0.5]))

    // After a full turn, the AI's track position should have changed
    // (unless it was an adventure skip, which is unlikely with random > 0.3)
    // The player who just went should have a different track position
    // Since endTurn advances to next player, check player 1's position
    expect(result.players[1].movementTrackPosition).not.toBe(0)
  })

  it('runs seeded four-AI games through many rounds to victory without stalling', { timeout: 30_000 }, () => {
    // RandomAI finishes only about half of four-player games inside the turn
    // cap (it rarely explores), and any rules change reroutes a given seed. So
    // every game must advance without stalling, and the first seed that reaches
    // a victory is checked for a proper finish. The range starts at a seed that
    // finished quickly when written (15 of seeds 200-229 finished).
    let finished: GameState | null = null
    for (let seed = 207; seed < 227 && !finished; seed++) {
      const random = deterministicRandom(seed)
      const ai = new RandomAI(random)
      let state = createInitialGameState({
        playerCount: 4,
        aiPlayers: [0, 1, 2, 3],
        toolSelections: Array.from({ length: 4 }, () => [...AI_DEFAULT_LOADOUT]),
      }, random)

      for (let completedTurns = 0; !state.gameOver && completedTurns < 1_000; completedTurns++) {
        const previous = state
        const previousTurn = `${previous.turnNumber}:${previous.currentPlayerIndex}`
        state = executeAITurn(state, ai, random)
        expect(state).not.toBe(previous)
        expect(state.gameLog.length).toBeGreaterThan(previous.gameLog.length)
        if (!state.gameOver) {
          expect(state.turnPhase).toBe('rollDice')
          expect(`${state.turnNumber}:${state.currentPlayerIndex}`).not.toBe(previousTurn)
        }
      }
      if (state.gameOver) finished = state
    }

    expect(finished).not.toBeNull()
    expect(finished!.winnerId).not.toBeNull()
    expect(finished!.turnNumber).toBeGreaterThan(20)
  })
})

describe('AI action recovery', () => {
  function rollDiceState(): GameState {
    const state = makeTestState()
    state.currentPlayerIndex = 1
    return state
  }

  it('reports the engine rejection for an illegal action without applying it', () => {
    const state = rollDiceState()
    expect(getAIActionRejection(state, { type: 'endTurn' })).toMatch(/Invalid action "endTurn"/)
    expect(getAIActionRejection(state, { type: 'rollDice', diceRoll: [3, 4] })).toBeNull()
    expect(state.turnPhase).toBe('rollDice')
  })

  it('finds a legal fallback action for an AI seat', () => {
    const state = rollDiceState()
    const action = chooseFallbackAIAction(state, new RandomAI(() => 0.3), () => 0.3)
    expect(action).not.toBeNull()
    expect(getAIActionRejection(state, action!)).toBeNull()
  })
})

describe('AI chase drop choice', () => {
  function caughtAI(tools: string[], rifleAmmo: number[], experienceCards: string[]): GameState {
    const state = makeTestState()
    state.currentPlayerIndex = 1
    state.turnPhase = 'chase'
    state.chaseState = {
      fleeingPlayerId: 1,
      pursuingCreatureId: 'tyrannosaurus',
      expeditionPosition: 3,
      creaturePosition: 3,
      awaitingDrop: true,
    }
    state.players[1].tools = tools
    state.players[1].rifleAmmo = rifleAmmo
    state.players[1].experienceCards = experienceCards
    return state
  }

  it('gives up its least useful item, keeping weapons for last', () => {
    const ai = new RandomAI(() => 0.5)
    expect(chooseAIAction(caughtAI(['rifle', 'camera'], [5], ['exp_06', 'exp_01']), ai)).toEqual({
      type: 'abandonChaseItem', choice: { kind: 'experience', cardId: 'exp_01' },
    })
    expect(chooseAIAction(caughtAI(['rifle', 'camera'], [5], []), ai)).toEqual({
      type: 'abandonChaseItem', choice: { kind: 'tool', toolIndex: 1 },
    })
    expect(chooseAIAction(caughtAI(['rifle', 'rifle'], [5, 1], []), ai)).toEqual({
      type: 'abandonChaseItem', choice: { kind: 'tool', toolIndex: 1 },
    })
  })
})
