import { describe, expect, it } from 'vitest'
import { createInitialGameState, type GameState } from '../gameState'
import {
  applyTradeInPlace,
  canProposeTrade,
  describeTrade,
  getToolLots,
  getTradePartners,
  validateTradeAcceptance,
  validateTradeOffer,
  type PendingTrade,
  type TradeOffer,
} from '../trading'

function sharedHexState(): GameState {
  const state = createInitialGameState({
    playerCount: 3,
    aiPlayers: [],
    playerNames: ['Alice', 'Bob', 'Cara'],
  })
  for (const player of state.players) {
    player.pawnHexId = 'marsh'
    player.pawnInCamp = false
  }
  state.players[2].pawnHexId = 'pinnacle'
  state.turnPhase = 'endTurn'
  return state
}

function offer(partial: Partial<TradeOffer> = {}): TradeOffer {
  return {
    partnerIndex: 1,
    give: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardIds: [] },
    request: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardCount: 0 },
    ...partial,
  }
}

function pending(partial: Partial<TradeOffer> = {}): PendingTrade {
  return { proposerIndex: 0, ...offer(partial) }
}

describe('getTradePartners', () => {
  it('lists other expeditions in the same hex', () => {
    expect(getTradePartners(sharedHexState())).toEqual([1])
  })

  it('allows trading in Camp, unlike attacks', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.turnPhase = 'endTurn'
    expect(getTradePartners(state)).toEqual([1])
  })

  it('includes partners who have lost their turn', () => {
    const state = sharedHexState()
    state.players[1].lostTurn = true
    expect(getTradePartners(state)).toEqual([1])
  })

  it('closes trading once an attack is declared', () => {
    const state = sharedHexState()
    state.hasDeclaredAttackThisTurn = true
    expect(canProposeTrade(state)).toBe(false)
    expect(getTradePartners(state)).toEqual([])
  })

  it('blocks a mover captured by Apemen', () => {
    const state = sharedHexState()
    state.players[0].capturedByApemen = true
    expect(getTradePartners(state)).toEqual([])
  })

  it('is only available in the endTurn phase', () => {
    const state = sharedHexState()
    state.turnPhase = 'moveOnPlateau'
    expect(getTradePartners(state)).toEqual([])
  })

  it('blocks a second offer while one is pending', () => {
    const state = sharedHexState()
    state.pendingTrade = pending({ give: { toolIndices: [], escapeItems: [], victoryPoints: 1, experienceCardIds: [] } })
    expect(canProposeTrade(state)).toBe(false)
  })
})

describe('getToolLots', () => {
  it('groups combined markers into a single tradeable lot', () => {
    const state = sharedHexState()
    state.players[0].tools = ['machete', 'foodStores', 'rifle', 'flashlight']
    expect(getToolLots(state.players[0])).toEqual([
      { anchorIndex: 0, indices: [0], toolIds: ['machete'], label: 'Machete' },
      { anchorIndex: 1, indices: [1, 3], toolIds: ['foodStores', 'flashlight'], label: 'Food Stores & Flashlight' },
      { anchorIndex: 2, indices: [2], toolIds: ['rifle'], label: 'Rifle' },
    ])
  })

  it('keeps a lone half of a combined marker as its own lot', () => {
    const state = sharedHexState()
    state.players[0].tools = ['hose']
    expect(getToolLots(state.players[0])).toEqual([
      { anchorIndex: 0, indices: [0], toolIds: ['hose'], label: 'Hose' },
    ])
  })
})

describe('validateTradeOffer', () => {
  it('accepts a simple tool-for-VP trade', () => {
    const state = sharedHexState()
    state.players[0].tools = ['machete']
    state.players[1].victoryPoints = 3
    expect(validateTradeOffer(state, 0, offer({
      give: { toolIndices: [0], escapeItems: [], victoryPoints: 0, experienceCardIds: [] },
      request: { toolIndices: [], escapeItems: [], victoryPoints: 2, experienceCardCount: 0 },
    }))).toBeNull()
  })

  it('allows a one-sided gift', () => {
    const state = sharedHexState()
    state.players[0].victoryPoints = 1
    expect(validateTradeOffer(state, 0, offer({
      give: { toolIndices: [], escapeItems: [], victoryPoints: 1, experienceCardIds: [] },
    }))).toBeNull()
  })

  it('rejects an empty offer', () => {
    expect(validateTradeOffer(sharedHexState(), 0, offer())).toMatch(/at least one/i)
  })

  it('rejects a partner outside the hex', () => {
    const state = sharedHexState()
    state.players[0].victoryPoints = 1
    expect(validateTradeOffer(state, 0, offer({
      partnerIndex: 2,
      give: { toolIndices: [], escapeItems: [], victoryPoints: 1, experienceCardIds: [] },
    }))).toMatch(/same hex/i)
  })

  it('rejects giving VP the proposer does not have', () => {
    const state = sharedHexState()
    state.players[0].victoryPoints = 1
    expect(validateTradeOffer(state, 0, offer({
      give: { toolIndices: [], escapeItems: [], victoryPoints: 2, experienceCardIds: [] },
    }))).toMatch(/VP/)
  })

  it('rejects requesting VP the partner does not have', () => {
    const state = sharedHexState()
    expect(validateTradeOffer(state, 0, offer({
      request: { toolIndices: [], escapeItems: [], victoryPoints: 1, experienceCardCount: 0 },
    }))).toMatch(/VP/)
  })

  it('rejects tool indices that are not lot anchors or are missing', () => {
    const state = sharedHexState()
    state.players[0].tools = ['foodStores', 'flashlight']
    expect(validateTradeOffer(state, 0, offer({
      give: { toolIndices: [1], escapeItems: [], victoryPoints: 0, experienceCardIds: [] },
    }))).toMatch(/Tool/)
    expect(validateTradeOffer(state, 0, offer({
      request: { toolIndices: [0], escapeItems: [], victoryPoints: 0, experienceCardCount: 0 },
    }))).toMatch(/Tool/)
  })

  it('rejects duplicate tool indices', () => {
    const state = sharedHexState()
    state.players[0].tools = ['machete']
    expect(validateTradeOffer(state, 0, offer({
      give: { toolIndices: [0, 0], escapeItems: [], victoryPoints: 0, experienceCardIds: [] },
    }))).toMatch(/Tool/)
  })

  it('rejects escape items and Experience Cards that are not held', () => {
    const state = sharedHexState()
    expect(validateTradeOffer(state, 0, offer({
      give: { toolIndices: [], escapeItems: ['rope'], victoryPoints: 0, experienceCardIds: [] },
    }))).toMatch(/Escape/)
    expect(validateTradeOffer(state, 0, offer({
      request: { toolIndices: [], escapeItems: ['rope'], victoryPoints: 0, experienceCardCount: 0 },
    }))).toMatch(/Escape/)
    expect(validateTradeOffer(state, 0, offer({
      give: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardIds: ['exp_01'] },
    }))).toMatch(/Experience/)
  })

  it('rejects requesting more Experience Cards than the partner holds', () => {
    const state = sharedHexState()
    state.players[1].experienceCards = ['exp_01']
    expect(validateTradeOffer(state, 0, offer({
      request: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardCount: 2 },
    }))).toMatch(/Experience/)
  })

  it('rejects trades that leave either hand above five Experience Cards', () => {
    const state = sharedHexState()
    state.players[0].experienceCards = ['exp_01', 'exp_02', 'exp_03', 'exp_04', 'exp_05']
    state.players[1].experienceCards = ['exp_06']
    expect(validateTradeOffer(state, 0, offer({
      request: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardCount: 1 },
    }))).toMatch(/five/i)

    state.players[0].experienceCards = ['exp_01']
    state.players[1].experienceCards = ['exp_02', 'exp_03', 'exp_04', 'exp_05', 'exp_06']
    expect(validateTradeOffer(state, 0, offer({
      give: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardIds: ['exp_01'] },
    }))).toMatch(/five/i)

    // A one-for-one swap at the limit is fine.
    expect(validateTradeOffer(state, 0, offer({
      give: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardIds: ['exp_01'] },
      request: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardCount: 1 },
    }))).toBeNull()
  })

  it('rejects negative or fractional amounts', () => {
    const state = sharedHexState()
    state.players[0].victoryPoints = 3
    expect(validateTradeOffer(state, 0, offer({
      give: { toolIndices: [], escapeItems: [], victoryPoints: -1, experienceCardIds: [] },
    }))).not.toBeNull()
    expect(validateTradeOffer(state, 0, offer({
      give: { toolIndices: [], escapeItems: [], victoryPoints: 1.5, experienceCardIds: [] },
    }))).not.toBeNull()
  })
})

describe('validateTradeAcceptance', () => {
  it('requires exactly the requested number of the partner’s own cards', () => {
    const state = sharedHexState()
    state.players[1].experienceCards = ['exp_01', 'exp_02']
    const trade = pending({
      request: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardCount: 1 },
    })
    expect(validateTradeAcceptance(state, trade, ['exp_01'])).toBeNull()
    expect(validateTradeAcceptance(state, trade, [])).toMatch(/exactly 1/)
    expect(validateTradeAcceptance(state, trade, ['exp_01', 'exp_02'])).toMatch(/exactly 1/)
    expect(validateTradeAcceptance(state, trade, ['exp_03'])).toMatch(/Experience/)
    expect(validateTradeAcceptance(state, { ...trade, request: { ...trade.request, experienceCardCount: 2 } }, ['exp_01', 'exp_01'])).toMatch(/Experience/)
  })
})

describe('applyTradeInPlace', () => {
  it('swaps every item type and conserves totals', () => {
    const state = sharedHexState()
    const [alice, bob] = state.players
    alice.tools = ['machete', 'foodStores', 'flashlight']
    alice.escapeItems = ['rope']
    alice.experienceCards = ['exp_01', 'exp_02']
    alice.victoryPoints = 4
    bob.tools = ['camera']
    bob.escapeItems = ['evt_21']
    bob.experienceCards = ['exp_03', 'exp_04']
    bob.victoryPoints = 6

    applyTradeInPlace(state, pending({
      give: { toolIndices: [1], escapeItems: ['rope'], victoryPoints: 1, experienceCardIds: ['exp_02'] },
      request: { toolIndices: [0], escapeItems: ['evt_21'], victoryPoints: 3, experienceCardCount: 1 },
    }), ['exp_04'])

    expect(alice.tools).toEqual(['machete', 'camera'])
    expect(bob.tools).toEqual(['foodStores', 'flashlight'])
    expect(alice.escapeItems).toEqual(['evt_21'])
    expect(bob.escapeItems).toEqual(['rope'])
    expect(alice.experienceCards).toEqual(['exp_01', 'exp_04'])
    expect(bob.experienceCards).toEqual(['exp_03', 'exp_02'])
    expect(alice.victoryPoints).toBe(6)
    expect(bob.victoryPoints).toBe(4)
  })

  it('moves each rifle with its own remaining ammunition', () => {
    const state = sharedHexState()
    const [alice, bob] = state.players
    alice.tools = ['rifle', 'machete', 'rifle']
    alice.rifleAmmo = [2, 5]
    bob.tools = ['rifle']
    bob.rifleAmmo = [3]

    applyTradeInPlace(state, pending({
      give: { toolIndices: [2], escapeItems: [], victoryPoints: 0, experienceCardIds: [] },
    }), [])

    expect(alice.tools).toEqual(['rifle', 'machete'])
    expect(alice.rifleAmmo).toEqual([2])
    expect(bob.tools).toEqual(['rifle', 'rifle'])
    expect(bob.rifleAmmo).toEqual([3, 5])
  })
})

describe('describeTrade', () => {
  it('names public items and counts Experience Cards without revealing them', () => {
    const state = sharedHexState()
    state.players[0].tools = ['foodStores', 'flashlight']
    state.players[0].experienceCards = ['exp_01']
    state.players[1].escapeItems = ['lostMap']
    state.players[1].victoryPoints = 2
    const text = describeTrade(state, pending({
      give: { toolIndices: [0], escapeItems: [], victoryPoints: 0, experienceCardIds: ['exp_01'] },
      request: { toolIndices: [], escapeItems: ['lostMap'], victoryPoints: 2, experienceCardCount: 0 },
    }))
    expect(text).toBe('Alice gives Food Stores & Flashlight, 1 Experience Card; Bob gives Lost Map, 2 VP')
    expect(text).not.toContain('Jungle Path')
  })
})
