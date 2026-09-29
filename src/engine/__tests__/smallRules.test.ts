import { describe, expect, it } from 'vitest'
import { MOVEMENT_TRACK } from '../board'
import { canPlayEventCard, drawEventCard } from '../cards'
import { resolveCombat } from '../combat'
import { createInitialGameState, type GameState } from '../gameState'
import { getNeighbors, getHexesByLandmarkId } from '../hexMap'
import { getValidHexMoves } from '../hexMovement'
import { resolveTrackAction } from '../trackActions'
import { advanceTurn } from '../turnMachine'

function ann(): GameState {
  return createInitialGameState({ playerCount: 2, aiPlayers: [], playerNames: ['Ann', 'Bo'] })
}

describe('Lost Compass (evt_09)', () => {
  it('takes one hex off the allowance, however often it is drawn', () => {
    let state = ann()
    state.eventDeck = ['evt_09']
    state = drawEventCard(state, 0)
    state.eventDeck = ['evt_09']
    state = drawEventCard(state, 0)
    expect(state.players[0].plateauMovementPenalty).toBe(1)
  })
})

describe('Events that send the drawer back to Camp from the Movement Track', () => {
  function eventSquare(cardId: string): GameState {
    const state = ann()
    state.turnPhase = 'resolveTrackAction'
    state.players[0].movementTrackPosition = MOVEMENT_TRACK.findIndex((square) => square.type === 'event')
    state.players[0].pawnInCamp = false
    state.players[0].pawnHexId = 'pinnacle'
    state.eventDeck = [cardId]
    return state
  }

  it('end the turn: no plateau move follows (evt_18 without a Pole)', () => {
    const next = resolveTrackAction(eventSquare('evt_18'))
    expect(next.players[0].pawnHexId).toBe('camp')
    expect(next.turnPhase).toBe('endTurn')
  })

  it('leave the move in place when the card is shrugged off (evt_18 with a Pole)', () => {
    const state = eventSquare('evt_18')
    state.players[0].tools = ['pole']
    const next = resolveTrackAction(state)
    expect(next.players[0].pawnHexId).toBe('pinnacle')
    expect(next.turnPhase).toBe('moveOnPlateau')
  })
})

describe('Out of Water (evt_24)', () => {
  it('keeps the expedition out of Unexplored Sites until it ends a turn in water', () => {
    const state = ann()
    const site = Object.keys(state.unexploredTileAssignments)[0]
    const from = getNeighbors(site).find((hexId) => !(hexId in state.unexploredTileAssignments))!
    state.turnPhase = 'moveOnPlateau'
    state.players[0].movementTrackPosition = 1
    state.players[0].pawnHexId = from
    state.players[0].pawnInCamp = false

    expect(getValidHexMoves(state, 0, 1)).toContain(site)
    state.players[0].mustEndTurnInWater = true
    expect(getValidHexMoves(state, 0, 1)).not.toContain(site)
    expect(() => advanceTurn(state, { type: 'moveOnPlateau', targetHex: site })).toThrow('cannot reach')
  })
})

describe('Expedition-combat loot and the hand limit (§14.4)', () => {
  it('returns a sixth Experience Card straight away', () => {
    let state = ann()
    state.turnPhase = 'endTurn'
    for (const player of state.players) {
      player.pawnHexId = 'pinnacle'
      player.pawnInCamp = false
    }
    state.players[0].experienceCards = ['exp_01', 'exp_02', 'exp_03', 'exp_04', 'exp_05']
    state.players[1].experienceCards = ['exp_06']
    state = advanceTurn(state, { type: 'declareExpeditionAttack', defenderIndex: 1 })
    state = advanceTurn(state, { type: 'selectExpeditionAttackerWeapons', weaponChoices: [] })
    state = advanceTurn(state, { type: 'resolveExpeditionCombat', defenderWeapons: [], attackerDice: [6], defenderDice: [1] })

    const looted = advanceTurn(state, { type: 'chooseExpeditionCombatLoot', choice: { type: 'experienceCard' } })
    expect(looted.players[0].experienceCards).toHaveLength(5)
    expect(looted.experienceDiscard).toHaveLength(state.experienceDiscard.length + 1)
  })
})

describe('Apemen Allies in the Central Lake (§16.2)', () => {
  function lakeBattle(ally: 'apemenAlly' | 'indianAlly'): GameState {
    const state = ann()
    state.players[0].pawnHexId = getHexesByLandmarkId('centralLake').id
    state.players[0].pawnInCamp = false
    state.players[0].allies = [ally]
    state.players[0].allyUses[ally] = 3
    return state
  }

  it('cannot fight there, though Indian Allies can', () => {
    expect(() => resolveCombat(lakeBattle('apemenAlly'), 'elasmosaurus', 0, [{ type: 'ally', allyIndex: 0 }], 1, [1, 1]))
      .toThrow('cannot fight in the Central Lake')
    expect(() => resolveCombat(lakeBattle('indianAlly'), 'elasmosaurus', 0, [{ type: 'ally', allyIndex: 0 }], 1, [1, 1]))
      .not.toThrow()
  })
})

describe('Rescue the Indian Prince (evt_22) timing', () => {
  it('is played only when ending the turn in Apetown', () => {
    let state = ann()
    delete state.unexploredTileAssignments['hex_0_-2']
    state.revealedHexes['hex_0_-2'] = 'landmark-apetown'
    state = { ...state }
    state.players[0].pawnHexId = 'hex_0_-2'
    state.players[0].pawnInCamp = false
    state.players[0].eventCards = ['evt_22']

    expect(canPlayEventCard({ ...state, turnPhase: 'rollDice' }, 0, 'evt_22')).toBe(false)
    expect(canPlayEventCard({ ...state, turnPhase: 'moveOnPlateau' }, 0, 'evt_22')).toBe(false)
    expect(canPlayEventCard({ ...state, turnPhase: 'endTurn' }, 0, 'evt_22')).toBe(true)
  })
})
