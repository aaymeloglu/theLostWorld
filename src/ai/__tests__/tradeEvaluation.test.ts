import { describe, expect, it } from 'vitest'
import { createInitialGameState, type GameState } from '../../engine/gameState'
import type { PendingTrade } from '../../engine/trading'
import { chooseTradeResponse } from '../tradeEvaluation'

function stateWithAIPartner(): GameState {
  const state = createInitialGameState({
    playerCount: 2,
    aiPlayers: [1],
    playerNames: ['Alice', 'Bot'],
  })
  state.turnPhase = 'endTurn'
  return state
}

function trade(partial: Partial<PendingTrade>): PendingTrade {
  return {
    proposerIndex: 0,
    partnerIndex: 1,
    give: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardIds: [] },
    request: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardCount: 0 },
    ...partial,
  }
}

describe('chooseTradeResponse', () => {
  it('accepts a trade that gives it at least as much value', () => {
    const state = stateWithAIPartner()
    state.players[0].victoryPoints = 1
    state.players[1].tools = ['machete', 'net']
    // 1 VP (worth 2) for two Tools (worth 1 each)
    expect(chooseTradeResponse(state, trade({
      give: { toolIndices: [], escapeItems: [], victoryPoints: 1, experienceCardIds: [] },
      request: { toolIndices: [0, 1], escapeItems: [], victoryPoints: 0, experienceCardCount: 0 },
    }))).toEqual({ accept: true, experienceCardIds: [] })
  })

  it('declines a trade that gives it less value', () => {
    const state = stateWithAIPartner()
    state.players[0].tools = ['machete']
    state.players[1].victoryPoints = 1
    expect(chooseTradeResponse(state, trade({
      give: { toolIndices: [0], escapeItems: [], victoryPoints: 0, experienceCardIds: [] },
      request: { toolIndices: [], escapeItems: [], victoryPoints: 1, experienceCardCount: 0 },
    }))).toEqual({ accept: false })
  })

  it('counts a combined Tool marker as one Tool', () => {
    const state = stateWithAIPartner()
    state.players[0].tools = ['foodStores', 'flashlight']
    state.players[1].tools = ['machete', 'net']
    expect(chooseTradeResponse(state, trade({
      give: { toolIndices: [0], escapeItems: [], victoryPoints: 0, experienceCardIds: [] },
      request: { toolIndices: [0, 1], escapeItems: [], victoryPoints: 0, experienceCardCount: 0 },
    }))).toEqual({ accept: false })
  })

  it('never gives away its only Escape item, even for a generous offer', () => {
    const state = stateWithAIPartner()
    state.players[0].victoryPoints = 10
    state.players[1].escapeItems = ['rope']
    expect(chooseTradeResponse(state, trade({
      give: { toolIndices: [], escapeItems: [], victoryPoints: 10, experienceCardIds: [] },
      request: { toolIndices: [], escapeItems: ['rope'], victoryPoints: 0, experienceCardCount: 0 },
    }))).toEqual({ accept: false })
  })

  it('will swap Escape items one for one', () => {
    const state = stateWithAIPartner()
    state.players[0].escapeItems = ['lostMap']
    state.players[1].escapeItems = ['rope']
    expect(chooseTradeResponse(state, trade({
      give: { toolIndices: [], escapeItems: ['lostMap'], victoryPoints: 0, experienceCardIds: [] },
      request: { toolIndices: [], escapeItems: ['rope'], victoryPoints: 0, experienceCardCount: 0 },
    }))).toEqual({ accept: true, experienceCardIds: [] })
  })

  it('hands over its lowest-movement Experience Cards', () => {
    const state = stateWithAIPartner()
    state.players[0].victoryPoints = 1
    state.players[1].experienceCards = ['exp_24', 'exp_05', 'exp_01']
    expect(chooseTradeResponse(state, trade({
      give: { toolIndices: [], escapeItems: [], victoryPoints: 1, experienceCardIds: [] },
      request: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardCount: 2 },
    }))).toEqual({ accept: true, experienceCardIds: ['exp_01', 'exp_05'] })
  })

  it('declines an offer that is no longer legal', () => {
    const state = stateWithAIPartner()
    expect(chooseTradeResponse(state, trade({
      give: { toolIndices: [], escapeItems: [], victoryPoints: 3, experienceCardIds: [] },
    }))).toEqual({ accept: false })
  })
})
