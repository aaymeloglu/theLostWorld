import { describe, expect, it } from 'vitest'
import { MOVEMENT_TRACK } from '../board'
import { createInitialGameState, type GameState } from '../gameState'
import { getNeighbors } from '../hexMap'
import { getValidTrackMoves } from '../movement'
import { repairUnknownHexes } from '../saveLoad'
import { advanceTurn, type TurnAction } from '../turnMachine'

/** Ann at the Pinnacle, about to move on the plateau from the given Movement Track square. */
function plateauMove(squareIndex = 1): GameState {
  const state = createInitialGameState({ playerCount: 2, aiPlayers: [], playerNames: ['Ann', 'Bo'] })
  state.turnPhase = 'moveOnPlateau'
  state.players[0].movementTrackPosition = squareIndex
  state.players[0].pawnHexId = 'pinnacle'
  state.players[0].pawnInCamp = false
  return state
}

describe('The engine refuses actions the rules do not allow (V-20)', () => {
  it('moves the pawn only to a hex it can reach this turn', () => {
    const noMove = MOVEMENT_TRACK.findIndex((square) => square.movementAllowance === 0)

    expect(() => advanceTurn(plateauMove(), { type: 'moveOnPlateau', targetHex: 'bogus' })).toThrow('cannot reach bogus')
    expect(() => advanceTurn(plateauMove(noMove), { type: 'moveOnPlateau', targetHex: getNeighbors('pinnacle')[0] }))
      .toThrow('cannot reach')
    expect(() => advanceTurn(plateauMove(), { type: 'moveOnPlateau', targetHex: 'indianCaves' })).toThrow('cannot reach')
    expect(advanceTurn(plateauMove(noMove), { type: 'moveOnPlateau', targetHex: 'pinnacle' }).players[0].pawnHexId)
      .toBe('pinnacle')
    expect(advanceTurn(plateauMove(), { type: 'moveOnPlateau', targetHex: 'camp' }).players[0].pawnHexId).toBe('camp')
  })

  it('keeps an expedition without a Canoe out of the Central Lake', () => {
    const state = plateauMove()
    state.players[0].pawnHexId = getNeighbors('centralLake')[0]
    expect(() => advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'centralLake' })).toThrow('cannot reach')

    state.players[0].tools = ['canoe']
    expect(advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'centralLake' }).players[0].pawnHexId).toBe('centralLake')
  })

  it.each([[[0, 9]], [[6, 6.5]], [[7, 1]], [[3]], [[1, 2, 3]]])('refuses the movement roll %j', (diceRoll) => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    expect(() => advanceTurn(state, { type: 'rollDice', diceRoll } as TurnAction)).toThrow()
  })

  it.each([[99, 1], [-5, 1], [0, 1], [3, 7]])('refuses the chase roll %d / %d', (expeditionDieRoll, creatureDieRoll) => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.turnPhase = 'chase'
    state.chaseState = { fleeingPlayerId: 0, pursuingCreatureId: 'tyrannosaurus', expeditionPosition: 3, creaturePosition: 0 }
    expect(() => advanceTurn(state, { type: 'advanceChase', expeditionDieRoll, creatureDieRoll }))
      .toThrow('must be a whole number from 1 to 6')
  })

  it('names the problem with a solitaire roll of 10 for an unknown group', () => {
    const state = createInitialGameState({ playerCount: 1, aiPlayers: [], solitaire: true })
    state.turnPhase = 'moveOnTrack'
    state.turnNumber = 3
    state.currentDiceRoll = [4, 6]
    state.players[0].movementTrackPosition = 5
    const targetSquare = getValidTrackMoves(state, 0, 10)[0]

    expect(() => advanceTurn(state, {
      type: 'moveOnTrack', targetSquare, solitaireCreatureChoice: 'dragons',
    } as unknown as TurnAction)).toThrow('moves the Indians or the Apemen')
  })
})

describe('Saves with a pawn or Creature on an unknown hex', () => {
  it('send the pawn to Camp and the Creature off the plateau', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [], playerNames: ['Ann', 'Bo'] })
    state.players[0].pawnHexId = 'bogus'
    state.players[0].pawnInCamp = false
    state.creaturePositions.stegosaurus = 'toString'

    const repaired = repairUnknownHexes(state)
    expect(repaired.players[0]).toMatchObject({ pawnHexId: 'camp', pawnInCamp: true })
    expect(repaired.creaturePositions.stegosaurus).toBe('')
    expect(repaired.gameLog.at(-1)).toBe("Save repaired: Ann's expedition returns to Camp from an unknown hex.")
  })

  it('leave a sound save untouched', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    expect(repairUnknownHexes(state)).toBe(state)
  })
})
