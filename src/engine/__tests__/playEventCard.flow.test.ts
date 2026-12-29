import { describe, expect, it } from 'vitest'
import { canPlayEventCardNow, EVENT_CARDS, EVENT_CARD_PLAY_PHASES } from '../cards'
import { createInitialGameState, type GameState } from '../gameState'
import { getUnexploredSiteHexIds, HEX_MAP } from '../hexMap'
import { advanceTurn } from '../turnMachine'

function stateWithVinesCardAtPlantPatch(): GameState {
  const state = createInitialGameState({
    playerCount: 1,
    aiPlayers: [],
    playerNames: ['Alice'],
  })
  const plantPatchHex = getUnexploredSiteHexIds()[0]

  state.turnPhase = 'endTurn'
  state.players[0].eventCards = ['evt_21']
  state.players[0].pawnHexId = plantPatchHex
  state.players[0].pawnInCamp = false
  state.revealedHexes[plantPatchHex] = 'hazard-plant'

  return state
}

function completePinnacleEscape(state: GameState): GameState {
  state.players[0].pawnHexId = 'pinnacle'
  state.players[0].victoryPoints = 25
  state.players[0].experienceCards = ['exp_12']
  state.turnPhase = 'rollDice'

  state = advanceTurn(state, { type: 'skipToAdventure' })
  state = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 5 })
  state = advanceTurn(state, { type: 'useAdventureExperienceCard', cardId: 'exp_12' })
  state = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 6 })
  return advanceTurn(state, { type: 'endAdventure' })
}

describe('optional Event Card flow', () => {
  it('plays evt_21 at the Plant Patch and uses it to escape from the Pinnacle', () => {
    const ready = stateWithVinesCardAtPlantPatch()

    expect(canPlayEventCardNow(ready, 0, 'evt_21')).toBe(true)

    const withEscapeItem = advanceTurn(ready, {
      type: 'playEventCard',
      cardId: 'evt_21',
    })

    expect(withEscapeItem.players[0].eventCards).not.toContain('evt_21')
    expect(withEscapeItem.players[0].escapeItems).toContain('evt_21')
    expect(withEscapeItem.eventDiscard).not.toContain('evt_21')

    const finished = completePinnacleEscape(withEscapeItem)
    expect(finished.gameOver).toBe(true)
    expect(finished.winnerId).toBe(0)
  })

  it('rejects evt_21 when its location requirement is not met', () => {
    const state = stateWithVinesCardAtPlantPatch()
    state.players[0].pawnHexId = 'pinnacle'

    expect(canPlayEventCardNow(state, 0, 'evt_21')).toBe(false)
    expect(() =>
      advanceTurn(state, { type: 'playEventCard', cardId: 'evt_21' }),
    ).toThrow('Card can only be played in Carnivorous Plant Patch')
  })

  it('pauses and resumes the current phase for optional cards that require a choice', () => {
    const state = createInitialGameState({ playerCount: 1, aiPlayers: [] })
    state.turnPhase = 'endTurn'
    state.players[0].pawnHexId = 'pinnacle'
    state.players[0].pawnInCamp = false
    state.players[0].eventCards = ['evt_07']

    const choosingTool = advanceTurn(state, {
      type: 'playEventCard',
      cardId: 'evt_07',
    })

    expect(choosingTool.turnPhase).toBe('resolveEvent')
    expect(choosingTool.pendingEventResumePhase).toBe('endTurn')
    expect(choosingTool.pendingEventResolution).toMatchObject({
      kind: 'gainChosenToolAtHex',
      cardId: 'evt_07',
    })

    const resolved = advanceTurn(choosingTool, {
      type: 'resolveEvent',
      action: { type: 'resolveGainChosenToolAtHex', toolId: 'camera' },
    })

    expect(resolved.turnPhase).toBe('endTurn')
    expect(resolved.players[0].tools).toContain('camera')
  })

  it('does not allow another optional card during a pending Event choice', () => {
    const state = stateWithVinesCardAtPlantPatch()
    state.turnPhase = 'resolveEvent'
    state.pendingEventResolution = {
      kind: 'gainChosenToolAtHex',
      cardId: 'evt_07',
      playerIndex: 0,
    }

    expect(canPlayEventCardNow(state, 0, 'evt_21')).toBe(false)
    expect(() =>
      advanceTurn(state, { type: 'playEventCard', cardId: 'evt_21' }),
    ).toThrow('The pending Event Card must be resolved')
  })

  const endOfTurnCards = [
    ['evt_06', 'centralLake'],
    ['evt_07', 'pinnacle'],
    ['evt_12', 'marsh'],
    ['evt_13', 'lakeshore'],
    ['evt_14', 'centralLake'],
    ['evt_21', 'hazard-plant'],
    ['evt_22', 'landmark-apetown'],
    ['evt_23', 'indianCaves'],
  ] as const

  it('covers every optional card printed for the end of a turn', () => {
    const printed = EVENT_CARDS.filter(
      (card) => !card.isImmediate && /ending your turn|turn you end/.test(card.rulesText ?? ''),
    ).map((card) => card.id)
    expect(printed).toEqual(endOfTurnCards.map(([id]) => id))
  })

  it.each(endOfTurnCards)('plays %s only at the end of the turn', (cardId, place) => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    const player = state.players[0]
    const lakeshore = Object.values(HEX_MAP).find((hex) => hex.isLakeshore)!.id
    const tileHex = getUnexploredSiteHexIds()[0]
    player.pawnInCamp = false
    player.pawnHexId = place === 'lakeshore' ? lakeshore : place
    if (place === 'hazard-plant' || place === 'landmark-apetown') {
      player.pawnHexId = tileHex
      state.revealedHexes[tileHex] = place
    }
    player.eventCards = [cardId]
    player.completedAdventures = ['A', 'K']
    player.tools = ['fishTank', 'hose', 'net', 'specimenCage', 'lariat', 'pole']

    for (const turnPhase of EVENT_CARD_PLAY_PHASES) {
      expect([turnPhase, canPlayEventCardNow({ ...state, turnPhase }, 0, cardId)])
        .toEqual([turnPhase, turnPhase === 'endTurn'])
    }
    expect(() =>
      advanceTurn({ ...state, turnPhase: 'rollDice' }, { type: 'playEventCard', cardId }),
    ).toThrow('Card can only be played when ending your turn')
  })

  function stateWithBowCardInBamboo(): GameState {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    const bambooHex = getUnexploredSiteHexIds()[0]
    state.revealedHexes[bambooHex] = 'hazard-bamboo'
    Object.assign(state.players[0], {
      pawnHexId: bambooHex,
      pawnInCamp: false,
      eventCards: ['evt_28'],
      tools: ['rifle'],
      rifleAmmo: [0],
    })
    return state
  }

  it('makes the evt_28 bow instead of rolling and ends the turn in the Bamboo Brake', () => {
    const state = stateWithBowCardInBamboo()
    const crafted = advanceTurn(state, { type: 'playEventCard', cardId: 'evt_28' })

    expect(crafted.players[0].craftedBattleBonus).toEqual({ sourceCardId: 'evt_28', remainingUses: 2 })
    expect(crafted.players[0].pawnHexId).toBe(state.players[0].pawnHexId)
    expect(crafted.turnPhase).toBe('endTurn')
    expect(() => advanceTurn(crafted, { type: 'rollDice', diceRoll: [1, 2] })).toThrow('Invalid action')
    expect(advanceTurn(crafted, { type: 'endTurn' }).currentPlayerIndex).toBe(1)
  })

  it('allows evt_28 only before the roll and without rifle ammunition', () => {
    const state = stateWithBowCardInBamboo()
    for (const turnPhase of EVENT_CARD_PLAY_PHASES) {
      expect([turnPhase, canPlayEventCardNow({ ...state, turnPhase }, 0, 'evt_28')])
        .toEqual([turnPhase, turnPhase === 'rollDice'])
    }
    state.players[0].rifleAmmo = [1]
    expect(canPlayEventCardNow(state, 0, 'evt_28')).toBe(false)
  })
})
