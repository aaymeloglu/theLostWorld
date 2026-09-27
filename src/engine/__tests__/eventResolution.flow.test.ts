import { describe, expect, it } from 'vitest'
import { EVENT_CARDS, type PendingEventResolutionAction } from '../cards'
import { createInitialGameState, type GameState } from '../gameState'
import { advanceTurn } from '../turnMachine'
import { getLostDestinations } from '../hexMovement'

const IMMEDIATE_CARD_IDS = EVENT_CARDS
  .filter((card) => card.isImmediate)
  .map((card) => card.id)

function countEventCards(state: GameState): number {
  return (
    state.eventDeck.length +
    state.eventDiscard.length +
    state.players.reduce(
      (count, player) => count + player.eventCards.length + player.escapeItems.filter((id) => id.startsWith('evt_')).length,
      0,
    )
  )
}

function pendingActionFor(cardId: string): PendingEventResolutionAction | null {
  switch (cardId) {
    case 'evt_04':
    case 'evt_11':
      return {
        type: 'resolveChoiceLoseExperienceOrReturnToCamp',
        choice: 'loseExperienceCard',
        experienceCardId: 'exp_01',
      }
    case 'evt_10':
      return { type: 'resolveChoiceReturnToCampOrBattleCreature', choice: 'battleCreature' }
    case 'evt_15':
      return { type: 'resolveLoseNonWeaponTool', toolId: 'camera' }
    case 'evt_17':
      return { type: 'resolveInterveneInAllyBattle', side: 'none' }
    case 'evt_19':
      return { type: 'resolveForcedCreatureBattleLoseFutureAlliance' }
    case 'evt_26':
      return { type: 'resolveAidIndiansUnderAttack', aid: 'none' }
    case 'evt_29':
      return { type: 'resolveChoiceReturnToCampOrRollEncounter', choice: 'rollEncounter' }
    case 'evt_31':
      return { type: 'resolvePeekUnexploredSites', hexIds: [] }
    case 'evt_33':
      return { type: 'resolveRandomLoseVP' }
    default:
      return null
  }
}

/** Random source that rolls the same die face every time. */
function always(face: number): () => number {
  return () => (face - 0.5) / 6
}

function stateOnEventTrackSquare(cardId: string): GameState {
  const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
  state.turnPhase = 'resolveTrackAction'
  state.players[0].movementTrackPosition = 3
  state.players[0].pawnHexId = 'hex_1_0'
  state.players[0].pawnInCamp = false
  state.players[0].victoryPoints = 10
  state.players[0].experienceCards = ['exp_01']
  state.players[0].tools = ['camera']
  state.eventDeck = [
    cardId,
    ...EVENT_CARDS.map((card) => card.id).filter((id) => id !== cardId),
  ]
  state.eventDiscard = []
  return state
}

describe('immediate Event Card integration', () => {
  it.each(IMMEDIATE_CARD_IDS)('draws and resolves %s through advanceTurn without losing a card', (cardId) => {
    let state = advanceTurn(stateOnEventTrackSquare(cardId), { type: 'resolveTrackAction' }, always(3))

    expect(countEventCards(state)).toBe(34)
    // Lost! can only go where its rolled distance reaches.
    const pendingAction = cardId === 'evt_30'
      ? { type: 'resolveForcedExpeditionMovement' as const, targetHex: getLostDestinations(state)[0] }
      : pendingActionFor(cardId)
    if (pendingAction) {
      expect(state.turnPhase).toBe('resolveEvent')
      expect(state.pendingEventResolution?.cardId).toBe(cardId)
      state = advanceTurn(state, { type: 'resolveEvent', action: pendingAction }, always(3))
      expect(state.pendingEventResolution).toBeNull()
    }

    expect(state.eventDiscard).toContain(cardId)
    expect(countEventCards(state)).toBe(34)

    if (cardId === 'evt_10' || cardId === 'evt_19' || cardId === 'evt_29') {
      expect(state.turnPhase).toBe('combat')
      expect(state.combatSubPhase).toBe('creatureRoll')
      expect(state.pendingCreatureAttack).not.toBeNull()
    }
    if (['evt_04', 'evt_11', 'evt_15', 'evt_17', 'evt_26', 'evt_31', 'evt_33'].includes(cardId)) {
      expect(state.turnPhase).toBe('moveOnPlateau')
    }
  })

  it('blocks other turn actions while an Event Card is pending', () => {
    const pending = advanceTurn(stateOnEventTrackSquare('evt_04'), { type: 'resolveTrackAction' })

    expect(() => advanceTurn(pending, { type: 'moveOnPlateau', targetHex: 'camp' })).toThrow(
      'must be resolved before taking another action',
    )
  })

  it('resumes an Adventure after resolving a card drawn on an Adventure frame', () => {
    let state = createInitialGameState({ playerCount: 1, aiPlayers: [] })
    state.turnPhase = 'adventure'
    state.players[0].pawnHexId = 'pinnacle'
    state.players[0].pawnInCamp = false
    state.players[0].currentAdventure = 'I'
    state.players[0].currentAdventureFrame = 2
    state.players[0].experienceCards = ['exp_01']
    state.eventDeck = ['evt_04']
    state.eventDiscard = []

    state = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 1 })
    expect(state.turnPhase).toBe('resolveEvent')

    state = advanceTurn(state, {
      type: 'resolveEvent',
      action: {
        type: 'resolveChoiceLoseExperienceOrReturnToCamp',
        choice: 'loseExperienceCard',
        experienceCardId: 'exp_01',
      },
    })

    expect(state.turnPhase).toBe('adventure')
    expect(state.players[0].currentAdventureFrame).toBe(3)
  })

  it('resumes at endTurn after resolving a Watering Place Event Card', () => {
    let state = createInitialGameState({ playerCount: 1, aiPlayers: [] })
    state.turnPhase = 'moveOnPlateau'
    state.eventDeck = ['evt_33']
    state.eventDiscard = []
    state.players[0].victoryPoints = 5

    state = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'wateringPlace' })
    expect(state.turnPhase).toBe('resolveEvent')

    state = advanceTurn(state, { type: 'resolveEvent', action: { type: 'resolveRandomLoseVP' } }, always(2))

    expect(state.turnPhase).toBe('endTurn')
    expect(state.players[0].victoryPoints).toBe(3)
  })

  it('enters a fully resolvable combat from evt_10', () => {
    let state = advanceTurn(stateOnEventTrackSquare('evt_10'), { type: 'resolveTrackAction' })
    // Creature Chart 1 + 1 = 2: a Pterodactyl.
    state = advanceTurn(state, {
      type: 'resolveEvent',
      action: { type: 'resolveChoiceReturnToCampOrBattleCreature', choice: 'battleCreature' },
    }, always(1))
    expect(state.pendingCreatureAttack?.creatureId).toBe('pterodactyl')

    state.combatSubPhase = 'weaponSelect'
    state.combatCreatureDieRoll = 1
    state = advanceTurn(state, {
      type: 'resolveCombat',
      weaponChoices: [],
      expeditionDieRolls: [6],
    })
    expect(state.lastCombatResult?.outcome).toBe('win')

    // Drawn on an Event square: after winning, the plateau move is still to come (§16.5).
    state = advanceTurn(state, { type: 'continueCombat' })
    expect(state.turnPhase).toBe('moveOnPlateau')
  })
})
