import { describe, expect, it } from 'vitest'
import { createInitialGameState, type GameState } from '../gameState'
import { getHexesByLandmarkId, getNeighbors } from '../hexMap'
import { advanceTurn } from '../turnMachine'
import { canPlayEventCardNow } from '../cards'
import { getInteractionPlayerIndex } from '../interaction'
import { loadAutoSave, type StorageBackend } from '../saveLoad'
import { chooseAIAction, RandomAI } from '../../ai/aiPlayer'

const HAZARD_HEX = 'hex_0_-2'
const NEXT_DOOR = 'hex_1_-2'

/** An expedition about to move on the plateau, next to (or in) a revealed Hazard. */
function nearHazard(tileId: string, from = NEXT_DOOR): GameState {
  const state = createInitialGameState({ playerCount: 2, aiPlayers: [], playerNames: ['Ann', 'Bo'] })
  delete state.unexploredTileAssignments[HAZARD_HEX]
  state.revealedHexes[HAZARD_HEX] = tileId
  state.turnPhase = 'moveOnPlateau'
  state.players[0].pawnHexId = from
  state.players[0].pawnInCamp = false
  state.players[0].tools = ['camera', 'rifle', 'hose', 'protectiveClothing']
  state.players[0].rifleAmmo = [3]
  return state
}

describe('Pit Trap and Carnivorous Plant Patch Tool losses (§6.12)', () => {
  it('let the expedition choose, and hold every other action until it does', () => {
    const state = advanceTurn(nearHazard('hazard-pit'), { type: 'moveOnPlateau', targetHex: HAZARD_HEX })

    expect(state.pendingToolLoss).toEqual({ playerIndex: 0, source: 'Pit Trap' })
    expect(state.players[0].tools).toHaveLength(4)
    expect(getInteractionPlayerIndex(state)).toBe(0)
    expect(() => advanceTurn(state, { type: 'endTurn' })).toThrow('Choose the Tool to lose')
    state.players[0].eventCards = ['evt_06']
    expect(canPlayEventCardNow(state, 0, 'evt_06')).toBe(false)

    // Index 3 is the second half of the Hose set, not a Tool of its own.
    expect(() => advanceTurn(state, { type: 'chooseToolLoss', toolIndex: 3 })).toThrow('Choose one of your Tools')
    const after = advanceTurn(state, { type: 'chooseToolLoss', toolIndex: 2 })
    expect(after.players[0].tools).toEqual(['camera', 'rifle'])
    expect(after.pendingToolLoss).toBeNull()
    expect(after.gameLog.at(-1)).toBe('Ann loses the Hose & Protective Clothing to the Pit Trap.')
    expect(() => advanceTurn(after, { type: 'endTurn' })).not.toThrow()
  })

  it('have the AI give up a non-weapon Tool', () => {
    const state = advanceTurn(nearHazard('hazard-plant'), { type: 'moveOnPlateau', targetHex: HAZARD_HEX })
    const action = chooseAIAction(state, new RandomAI(() => 0.5))

    expect(action).toEqual({ type: 'chooseToolLoss', toolIndex: 0 })
  })
})

describe('Staying put in a revealed Hazard (§6.12: it strikes on entry)', () => {
  it.each(['hazard-pit', 'hazard-plant', 'hazard-bamboo'])('%s does nothing to an expedition that stays', (tileId) => {
    const state = advanceTurn(nearHazard(tileId, HAZARD_HEX), { type: 'moveOnPlateau', targetHex: HAZARD_HEX })

    expect(state.pendingToolLoss).toBeNull()
    expect(state.players[0].tools).toHaveLength(4)
    expect(state.players[0].lostTurn).toBe(false)
    expect(state.turnPhase).toBe('endTurn')
  })

  it('still strikes an expedition that enters again', () => {
    const state = advanceTurn(nearHazard('hazard-bamboo'), { type: 'moveOnPlateau', targetHex: HAZARD_HEX })
    expect(state.players[0].lostTurn).toBe(true)
  })

  it('still draws an Event Card for ending the turn at the Watering Place', () => {
    const wateringPlace = getHexesByLandmarkId('wateringPlace').id
    const state = nearHazard('hazard-pit', wateringPlace)
    state.eventDeck = ['evt_06', ...state.eventDeck.filter((id) => id !== 'evt_06')]

    const after = advanceTurn(state, { type: 'moveOnPlateau', targetHex: wateringPlace })
    expect(after.players[0].eventCards).toContain('evt_06')
    expect(getNeighbors(wateringPlace).length).toBeGreaterThan(0)
  })
})

describe('Saves from before the Tool-loss choice', () => {
  it('load with nothing pending', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] }) as Partial<GameState>
    delete state.pendingToolLoss
    const items = new Map([['lost-world-autosave', JSON.stringify({ version: 5, state })]])
    const storage: StorageBackend = {
      getItem: (key) => items.get(key) ?? null,
      setItem: (key, value) => { items.set(key, value) },
      removeItem: (key) => { items.delete(key) },
    }

    expect(loadAutoSave(storage)?.pendingToolLoss).toBeNull()
  })
})

describe('Bamboo Brake turn loss', () => {
  it('announces the penalty and skips exactly the next turn', () => {
    const before = nearHazard('hazard-bamboo')
    delete before.revealedHexes[HAZARD_HEX]
    before.unexploredTileAssignments[HAZARD_HEX] = 'hazard-bamboo'
    let state = advanceTurn(before, { type: 'moveOnPlateau', targetHex: HAZARD_HEX })
    expect(state.gameLog.at(-1)).toBe('Ann enters the Bamboo Brake and loses their next turn.')
    state = advanceTurn(state, { type: 'endTurn' })
    expect(state.currentPlayerIndex).toBe(1)
    state = advanceTurn({ ...state, turnPhase: 'endTurn' }, { type: 'endTurn' })
    expect(state.currentPlayerIndex).toBe(1)
    expect(state.gameLog.at(-1)).toBe('Ann skips this turn.')
    expect(state.players[0].lostTurn).toBe(false)
    state = advanceTurn({ ...state, turnPhase: 'endTurn' }, { type: 'endTurn' })
    expect(state.currentPlayerIndex).toBe(0)
  })

  it('consumes a pending extra turn instead of deferring the penalty', () => {
    const before = nearHazard('hazard-bamboo')
    before.extraTurn = 1
    let state = advanceTurn(before, { type: 'moveOnPlateau', targetHex: HAZARD_HEX })
    state = advanceTurn(state, { type: 'endTurn' })
    expect(state.extraTurn).toBe(0)
    expect(state.currentPlayerIndex).toBe(1)
    expect(state.gameLog.at(-1)).toBe('Ann skips their extra turn.')
    expect(state.players[0].lostTurn).toBe(false)
  })
})
