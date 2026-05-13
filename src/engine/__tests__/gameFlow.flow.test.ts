import { describe, expect, it } from 'vitest'
import { getSquare } from '../board'
import { createInitialGameState, type GameState } from '../gameState'
import { getValidHexMoves } from '../hexMovement'
import { getNeighbors } from '../hexMap'
import { getValidTrackMoves } from '../movement'
import { advanceTurn } from '../turnMachine'

function rollAndMoveOnTrack(state: GameState, diceRoll: [number, number]): GameState {
  const afterRoll = advanceTurn(state, { type: 'rollDice', diceRoll })
  const diceSum = diceRoll[0] + diceRoll[1]
  const validTrackMoves = getValidTrackMoves(
    afterRoll,
    afterRoll.currentPlayerIndex,
    diceSum,
  )

  expect(validTrackMoves).toHaveLength(1)
  return advanceTurn(afterRoll, {
    type: 'moveOnTrack',
    targetSquare: validTrackMoves[0],
  })
}

function moveOnPlateau(state: GameState, targetHex: string): GameState {
  const player = state.players[state.currentPlayerIndex]
  const movementAllowance = getSquare(player.movementTrackPosition).movementAllowance
  expect(getValidHexMoves(state, state.currentPlayerIndex, movementAllowance)).toContain(targetHex)

  return advanceTurn(state, { type: 'moveOnPlateau', targetHex })
}

function arrangeCreatureRoll(
  state: GameState,
  combatCreatureDieRoll: number,
): GameState {
  const next = structuredClone(state)
  next.combatSubPhase = 'weaponSelect'
  next.combatCreatureDieRoll = combatCreatureDieRoll
  return next
}

describe('game flow scenarios', () => {
  it('plays multiple player turns through real track and plateau movement', () => {
    let state = createInitialGameState({
      playerCount: 2,
      aiPlayers: [],
      playerNames: ['Alice', 'Bob'],
    })

    state.unexploredTileAssignments = {}
    state.revealedHexes = {}

    state = rollAndMoveOnTrack(state, [1, 1])
    expect(state.players[0].movementTrackPosition).toBe(2)
    expect(getSquare(state.players[0].movementTrackPosition).type).toBe('moveCreature')

    state = advanceTurn(state, { type: 'resolveTrackAction' })
    expect(state.turnPhase).toBe('moveOnPlateau')

    const firstPlateauTarget = getValidHexMoves(
      state,
      state.currentPlayerIndex,
      getSquare(state.players[0].movementTrackPosition).movementAllowance,
    ).find((hexId) => hexId !== 'camp')
    expect(firstPlateauTarget).toBeDefined()

    state.unexploredTileAssignments = { [firstPlateauTarget!]: 'discovery-map' }

    state = moveOnPlateau(state, firstPlateauTarget!)
    expect(state.players[0].pawnHexId).toBe(firstPlateauTarget)
    expect(state.players[0].pawnInCamp).toBe(false)
    expect(state.players[0].escapeItems).toContain('lostMap')
    expect(state.unexploredTileAssignments[firstPlateauTarget!]).toBeUndefined()

    state = advanceTurn(state, { type: 'endTurn' })
    expect(state.currentPlayerIndex).toBe(1)

    state = rollAndMoveOnTrack(state, [1, 1])
    state = advanceTurn(state, { type: 'resolveTrackAction' })
    state = moveOnPlateau(state, 'camp')
    state = advanceTurn(state, { type: 'endTurn' })
    expect(state.currentPlayerIndex).toBe(0)
    expect(state.turnNumber).toBe(2)

    state = rollAndMoveOnTrack(state, [1, 1])
    expect(state.players[0].movementTrackPosition).toBe(4)
    expect(getSquare(state.players[0].movementTrackPosition).type).toBe('moveCreature')

    const originalCreatureHex = state.creaturePositions.indians
    const targetCreatureHex = getNeighbors(originalCreatureHex)[0]
    state = advanceTurn(state, {
      type: 'resolveTrackAction',
      choice: {
        type: 'moveCreature',
        creatureId: 'indians',
        targetHex: targetCreatureHex,
      },
    })

    expect(state.creaturePositions.indians).toBe(targetCreatureHex)
    expect(state.turnPhase).toBe('moveOnPlateau')

    const validPlateauMoves = getValidHexMoves(
      state,
      state.currentPlayerIndex,
      getSquare(state.players[0].movementTrackPosition).movementAllowance,
    )
    const nextPawnHex = validPlateauMoves.find((hexId) => hexId !== state.players[0].pawnHexId)
      ?? state.players[0].pawnHexId

    state = moveOnPlateau(state, nextPawnHex)
    state = advanceTurn(state, { type: 'endTurn' })

    expect(state.currentPlayerIndex).toBe(1)
    expect(state.turnPhase).toBe('rollDice')
  })

  it('starts an adventure, enters combat, wins, and returns to the adventure', () => {
    let state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.players[0].pawnHexId = 'centralLake'
    state.players[0].pawnInCamp = false
    state.players[0].tools = ['rifle']
    state.players[0].rifleAmmo = [5]

    state = advanceTurn(state, { type: 'skipToAdventure' })
    expect(state.turnPhase).toBe('adventure')
    expect(state.players[0].currentAdventure).toBe('C')

    state = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 5 })
    expect(state.turnPhase).toBe('combat')
    expect(state.combatSubPhase).toBe('creatureRoll')
    expect(state.pendingCreatureAttack).toEqual({
      creatureId: 'elasmosaurus',
      playerIndex: 0,
    })

    state = arrangeCreatureRoll(state, 1)
    state = advanceTurn(state, {
      type: 'resolveCombat',
      weaponChoices: [{ type: 'rifle', rifleIndex: 0 }],
      expeditionDieRolls: [6, 6],
    })

    expect(state.combatSubPhase).toBe('result')
    expect(state.lastCombatResult?.outcome).toBe('win')
    expect(state.players[0].rifleAmmo).toEqual([4])

    state = advanceTurn(state, { type: 'continueCombat' })
    expect(state.turnPhase).toBe('adventure')
    expect(state.players[0].currentAdventure).toBe('C')
    expect(state.players[0].currentAdventureFrame).toBe(5)
    expect(state.pendingCreatureAttack).toBeNull()
  })

  it('runs an adventure combat loss into chase and resolves back to camp', () => {
    let state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.players[0].pawnHexId = 'centralLake'
    state.players[0].pawnInCamp = false

    state = advanceTurn(state, { type: 'skipToAdventure' })
    state = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 5 })
    state = arrangeCreatureRoll(state, 6)

    state = advanceTurn(state, {
      type: 'resolveCombat',
      weaponChoices: [],
      expeditionDieRolls: [1],
    })
    expect(state.lastCombatResult?.outcome).toBe('lose')

    state = advanceTurn(state, { type: 'continueCombat' })
    expect(state.turnPhase).toBe('chase')
    expect(state.chaseState?.pursuingCreatureId).toBe('elasmosaurus')
    expect(state.players[0].lostTurn).toBe(true)

    state = advanceTurn(state, {
      type: 'advanceChase',
      expeditionDieRoll: 6,
      creatureDieRoll: 1,
    })
    expect(state.turnPhase).toBe('chase')

    state = advanceTurn(state, {
      type: 'advanceChase',
      expeditionDieRoll: 2,
      creatureDieRoll: 1,
    })

    expect(state.turnPhase).toBe('endTurn')
    expect(state.chaseState).toBeNull()
    expect(state.players[0].pawnHexId).toBe('camp')
    expect(state.players[0].pawnInCamp).toBe(true)
  })
})
