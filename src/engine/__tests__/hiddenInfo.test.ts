import { describe, expect, it } from 'vitest'
import { MOVEMENT_TRACK } from '../board'
import { drawEventCard } from '../cards'
import { createInitialGameState } from '../gameState'
import { advanceTurn } from '../turnMachine'

describe('The public journal keeps hidden cards hidden (V-33)', () => {
  it('names neither an Experience Card nor an optional Event Card when drawn', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [], playerNames: ['Ann', 'Bo'] })
    state.turnPhase = 'resolveTrackAction'
    state.players[0].movementTrackPosition = MOVEMENT_TRACK.findIndex((square) => square.type === 'experience')
    state.players[0].pawnInCamp = false
    state.players[0].pawnHexId = 'pinnacle'
    state.experienceDeck = ['exp_01', ...state.experienceDeck.filter((id) => id !== 'exp_01')]

    const drew = advanceTurn(state, { type: 'resolveTrackAction' })
    expect(drew.players[0].experienceCards).toContain('exp_01')
    expect(drew.gameLog.at(-1)).toBe('Ann draws an Experience Card.')
    expect(drew.gameLog.join(' ')).not.toContain('Jungle Path')
    expect(drew.cardNotification).toMatchObject({ cardType: 'experience', playerIndex: 0 })

    const eventState = { ...state, eventDeck: ['evt_06'] }
    const drewEvent = drawEventCard(eventState, 0)
    expect(drewEvent.gameLog.at(-1)).toBe('Ann draws an Event Card.')
  })

  it('still names an immediate Event Card, which is read aloud (§15.2)', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [], playerNames: ['Ann', 'Bo'] })
    state.eventDeck = ['evt_33']
    expect(drawEventCard(state, 0).gameLog.at(-1)).toBe('Ann draws Pterodactyl Theft — awaiting resolution.')
  })

  it('logs loot by what it is, never by id or hidden card name', () => {
    let state = createInitialGameState({ playerCount: 2, aiPlayers: [], playerNames: ['Ann', 'Bo'] })
    state.turnPhase = 'endTurn'
    for (const player of state.players) {
      player.pawnHexId = 'pinnacle'
      player.pawnInCamp = false
    }
    state.players[1].experienceCards = ['exp_01']
    state.players[1].tools = []
    state.players[1].escapeItems = []
    state = advanceTurn(state, { type: 'declareExpeditionAttack', defenderIndex: 1 })
    state = advanceTurn(state, { type: 'selectExpeditionAttackerWeapons', weaponChoices: [] })
    state = advanceTurn(state, { type: 'resolveExpeditionCombat', defenderWeapons: [], attackerDice: [6], defenderDice: [1] })

    const looted = advanceTurn(state, { type: 'chooseExpeditionCombatLoot', choice: { type: 'experienceCard' } })
    expect(looted.players[0].experienceCards).toEqual(['exp_01'])
    expect(looted.gameLog.at(-1)).toBe('Ann takes an Experience Card.')
  })
})
