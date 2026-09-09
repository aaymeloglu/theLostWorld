import { describe, expect, it } from 'vitest'
import { canPlayEventCardNow } from '../cards'
import { createInitialGameState, type GameState } from '../gameState'
import { getUnexploredSiteHexIds } from '../hexMap'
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
})
