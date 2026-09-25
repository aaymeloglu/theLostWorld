import { describe, expect, it } from 'vitest'
import { createInitialGameState, type GameState } from '../gameState'
import { getInteractionPlayerIndex } from '../interaction'
import { advanceTurn } from '../turnMachine'
import { canDeclareExpeditionAttack } from '../combat'
import { canPlayEventCardNow } from '../cards'
import type { TradeOffer } from '../trading'

function endTurnInSharedHex(): GameState {
  const state = createInitialGameState({
    playerCount: 2,
    aiPlayers: [],
    playerNames: ['Alice', 'Bob'],
  })
  for (const player of state.players) {
    player.pawnHexId = 'marsh'
    player.pawnInCamp = false
  }
  state.players[0].tools = ['machete']
  state.players[1].victoryPoints = 3
  state.players[1].experienceCards = ['exp_01', 'exp_02']
  state.turnPhase = 'endTurn'
  return state
}

const macheteForCardAndVP: TradeOffer = {
  partnerIndex: 1,
  give: { toolIndices: [0], escapeItems: [], victoryPoints: 0, experienceCardIds: [] },
  request: { toolIndices: [], escapeItems: [], victoryPoints: 1, experienceCardCount: 1 },
}

describe('trading through the turn machine', () => {
  it('opens an offer that the partner must answer', () => {
    const state = advanceTurn(endTurnInSharedHex(), { type: 'proposeTrade', offer: macheteForCardAndVP })

    expect(state.pendingTrade).toEqual({ proposerIndex: 0, ...macheteForCardAndVP })
    expect(state.turnPhase).toBe('endTurn')
    expect(getInteractionPlayerIndex(state)).toBe(1)
    expect(state.gameLog.at(-1)).toBe(
      'Alice offers a trade to Bob: Alice gives Machete; Bob gives 1 Experience Card, 1 VP.',
    )
  })

  it('swaps items when the partner accepts, then returns control to the mover', () => {
    let state = advanceTurn(endTurnInSharedHex(), { type: 'proposeTrade', offer: macheteForCardAndVP })
    state = advanceTurn(state, { type: 'respondToTrade', accept: true, experienceCardIds: ['exp_02'] })

    expect(state.pendingTrade).toBeNull()
    expect(state.players[0].tools).toEqual([])
    expect(state.players[1].tools).toEqual(['machete'])
    expect(state.players[0].experienceCards).toEqual(['exp_02'])
    expect(state.players[1].experienceCards).toEqual(['exp_01'])
    expect(state.players[0].victoryPoints).toBe(1)
    expect(state.players[1].victoryPoints).toBe(2)
    expect(getInteractionPlayerIndex(state)).toBe(0)
    expect(state.gameLog.at(-1)).toBe('Bob accepts the trade.')
  })

  it('leaves everything unchanged when the partner declines', () => {
    const before = endTurnInSharedHex()
    let state = advanceTurn(before, { type: 'proposeTrade', offer: macheteForCardAndVP })
    state = advanceTurn(state, { type: 'respondToTrade', accept: false })

    expect(state.pendingTrade).toBeNull()
    expect(state.players).toEqual(before.players)
    expect(state.gameLog.at(-1)).toBe('Bob declines the trade.')
  })

  it('lets the mover withdraw an offer', () => {
    let state = advanceTurn(endTurnInSharedHex(), { type: 'proposeTrade', offer: macheteForCardAndVP })
    state = advanceTurn(state, { type: 'cancelTrade' })

    expect(state.pendingTrade).toBeNull()
    expect(state.gameLog.at(-1)).toBe('Alice withdraws the trade offer.')
  })

  it('blocks every other action while an offer is open', () => {
    const state = advanceTurn(endTurnInSharedHex(), { type: 'proposeTrade', offer: macheteForCardAndVP })

    expect(() => advanceTurn(state, { type: 'endTurn' })).toThrow(/trade/i)
    expect(() => advanceTurn(state, { type: 'declareExpeditionAttack', defenderIndex: 1 })).toThrow(/trade/i)
    expect(() => advanceTurn(state, { type: 'proposeTrade', offer: macheteForCardAndVP })).toThrow(/trade/i)
  })

  it('does not offer Event Card play to either side while an offer is open', () => {
    const before = endTurnInSharedHex()
    // evt_27 (steal from an Expedition in your hex) is playable here by the mover.
    before.players[0].eventCards = ['evt_27']
    before.players[1].eventCards = ['evt_27']
    expect(canPlayEventCardNow(before, 0, 'evt_27')).toBe(true)
    const state = advanceTurn(before, { type: 'proposeTrade', offer: macheteForCardAndVP })

    expect(canPlayEventCardNow(state, 0, 'evt_27')).toBe(false)
    expect(canPlayEventCardNow(state, 1, 'evt_27')).toBe(false)
  })

  it('rejects illegal offers and acceptances', () => {
    const state = endTurnInSharedHex()
    expect(() => advanceTurn(state, {
      type: 'proposeTrade',
      offer: { ...macheteForCardAndVP, request: { ...macheteForCardAndVP.request, victoryPoints: 9 } },
    })).toThrow(/VP/)

    const open = advanceTurn(state, { type: 'proposeTrade', offer: macheteForCardAndVP })
    expect(() => advanceTurn(open, { type: 'respondToTrade', accept: true, experienceCardIds: [] }))
      .toThrow(/exactly 1/)
    expect(() => advanceTurn(open, { type: 'respondToTrade', accept: true })).toThrow(/exactly 1/)
    expect(() => advanceTurn(state, { type: 'respondToTrade', accept: false })).toThrow(/no trade/i)
    expect(() => advanceTurn(state, { type: 'cancelTrade' })).toThrow(/no trade/i)
  })

  it('allows several trades and then an attack in the same turn', () => {
    let state = endTurnInSharedHex()
    state.players[0].victoryPoints = 2
    const gift: TradeOffer = {
      partnerIndex: 1,
      give: { toolIndices: [], escapeItems: [], victoryPoints: 1, experienceCardIds: [] },
      request: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardCount: 0 },
    }
    state = advanceTurn(state, { type: 'proposeTrade', offer: gift })
    state = advanceTurn(state, { type: 'respondToTrade', accept: true })
    state = advanceTurn(state, { type: 'proposeTrade', offer: gift })
    state = advanceTurn(state, { type: 'respondToTrade', accept: true })
    expect(state.players[0].victoryPoints).toBe(0)
    expect(state.players[1].victoryPoints).toBe(5)

    expect(canDeclareExpeditionAttack(state, 0, 1)).toBe(true)
    state = advanceTurn(state, { type: 'declareExpeditionAttack', defenderIndex: 1 })
    expect(state.turnPhase).toBe('combat')
  })

  it('closes trading once an attack is declared', () => {
    let state = endTurnInSharedHex()
    state = advanceTurn(state, { type: 'declareExpeditionAttack', defenderIndex: 1 })
    state.pendingExpeditionCombat = null
    state.turnPhase = 'endTurn'
    expect(() => advanceTurn(state, { type: 'proposeTrade', offer: macheteForCardAndVP }))
      .toThrow(/attack/i)
  })

  it('allows trading in Camp', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [], playerNames: ['Alice', 'Bob'] })
    state.turnPhase = 'endTurn'
    state.players[0].victoryPoints = 1
    const next = advanceTurn(state, {
      type: 'proposeTrade',
      offer: {
        partnerIndex: 1,
        give: { toolIndices: [], escapeItems: [], victoryPoints: 1, experienceCardIds: [] },
        request: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardCount: 0 },
      },
    })
    expect(next.pendingTrade).not.toBeNull()
  })
})
