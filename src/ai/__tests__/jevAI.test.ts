import { describe, it, expect, vi } from 'vitest'
import { JevAI, describeHex } from '../jevAI'
import { RandomAI } from '../aiPlayer'
import type { JevClient, JevResponse } from '../jevClient'
import { createInitialGameState, type GameState } from '../../engine/gameState'
import { MOVEMENT_TRACK } from '../../engine/board'
import { getValidCreatureMoveTargets } from '../../engine/creatureMovement'
import type { PendingTrade } from '../../engine/trading'
import { chooseTradeResponse } from '../tradeEvaluation'
import { guardJevProxyRequest } from '../jevProxyGuard'
import { advanceTurn } from '../../engine/turnMachine'

function makeState(): GameState {
  const state = createInitialGameState({
    playerCount: 2,
    aiPlayers: [1],
    playerNames: ['Human', 'Jev Bot'],
  })
  state.players[1].tools = ['rifle', 'rifle', 'camera']
  state.players[1].rifleAmmo = [5, 5]
  state.currentPlayerIndex = 1
  return state
}

function fakeClient(answers: JevResponse['answers'] | ((state: unknown) => JevResponse['answers'])) {
  const ask = vi.fn(async (state: unknown, questions: unknown) => {
    void questions
    return {
      model: 'jev-test',
      answers: typeof answers === 'function' ? answers(state) : answers,
    }
  })
  return { client: { ask } as unknown as JevClient, ask }
}

function choice(pick: string, confidence = 0.9) {
  return { pick: { type: 'choice' as const, choice: pick, confidence, probabilities: { [pick]: confidence } } }
}

describe('describeHex', () => {
  it('never reveals the identity of a face-down tile', () => {
    const state = makeState()
    const unexploredHex = Object.keys(state.unexploredTileAssignments)[0]
    const hiddenTileId = state.unexploredTileAssignments[unexploredHex]
    const desc = describeHex(state, unexploredHex, 1)
    expect(desc).toContain('Unexplored Site')
    expect(desc).not.toContain(hiddenTileId)
  })

  it('names landmarks and their adventure availability', () => {
    const state = makeState()
    const desc = describeHex(state, 'centralLake', 1)
    expect(desc).toContain('centralLake')
    expect(desc).toContain('Central Lake')
    expect(desc).toContain('can be started')
  })

  it('flags creatures on a hex', () => {
    const state = makeState()
    expect(describeHex(state, 'indianCaves', 1)).toContain('Indians (strength 5)')
  })
})

describe('JevAI.chooseHexMove', () => {
  it('returns the option Jev picked and records a note', async () => {
    const { client, ask } = fakeClient(choice('hex_-2_3'))
    const ai = new JevAI({ client, fallback: new RandomAI() })
    const state = makeState()
    const picked = await ai.chooseHexMove(state, ['camp', 'hex_-2_3', 'hex_-1_3'])
    expect(picked).toBe('hex_-2_3')
    expect(ask).toHaveBeenCalledTimes(1)
    const notes = ai.drainNotes()
    expect(notes).toHaveLength(1)
    expect(notes[0]).toMatch(/^Jev: moves to hex_-2_3/)
    expect(ai.drainNotes()).toEqual([])
  })

  it('sends one criterion per legal hex and the expedition summary as state', async () => {
    let seenState: unknown
    const { client, ask } = fakeClient((state) => {
      seenState = state
      return choice('camp')
    })
    const ai = new JevAI({ client, fallback: new RandomAI() })
    const state = makeState()
    await ai.chooseHexMove(state, ['camp', 'hex_-2_3'])
    const questions = ask.mock.calls[0][1] as Record<string, { criteria: Record<string, string> }>
    expect(Object.keys(questions.pick.criteria).sort()).toEqual(['camp', 'hex_-2_3'])
    expect(seenState).toMatchObject({ expedition: { name: 'Jev Bot', victoryTarget: 25 } })
  })

  it('skips the API when there is only one legal hex', async () => {
    const { client, ask } = fakeClient(choice('x'))
    const ai = new JevAI({ client, fallback: new RandomAI() })
    expect(await ai.chooseHexMove(makeState(), ['camp'])).toBe('camp')
    expect(ask).not.toHaveBeenCalled()
  })

  it('falls back when Jev answers off-menu', async () => {
    const { client } = fakeClient(choice('not_a_hex'))
    const fallback = new RandomAI(() => 0)
    const ai = new JevAI({ client, fallback })
    const picked = await ai.chooseHexMove(makeState(), ['camp', 'hex_-2_3'])
    expect(['camp', 'hex_-2_3']).toContain(picked)
    expect(ai.drainNotes()[0]).toContain('off-menu')
  })

  it('falls back when confidence is below the floor', async () => {
    const { client } = fakeClient(choice('hex_-2_3', 0.1))
    const ai = new JevAI({ client, fallback: new RandomAI(() => 0), confidenceFloor: 0.3 })
    await ai.chooseHexMove(makeState(), ['camp', 'hex_-2_3'])
    expect(ai.drainNotes()[0]).toContain('unsure')
  })

  it('falls back when the client throws', async () => {
    const client = { ask: vi.fn(async () => { throw new Error('boom') }) } as unknown as JevClient
    const ai = new JevAI({ client, fallback: new RandomAI(() => 0) })
    const picked = await ai.chooseHexMove(makeState(), ['camp', 'hex_-2_3'])
    expect(['camp', 'hex_-2_3']).toContain(picked)
    expect(ai.drainNotes()[0]).toContain('boom')
  })
})

describe('JevAI circuit breaker', () => {
  it('stops calling Jev after repeated failures and plays as the fallback', async () => {
    const ask = vi.fn(async () => { throw new Error('502') })
    const ai = new JevAI({ client: { ask } as unknown as JevClient, fallback: new RandomAI(() => 0), maxConsecutiveFailures: 2 })
    const state = makeState()
    await ai.chooseHexMove(state, ['camp', 'hex_-2_3'])
    expect(ai.isDisabled).toBe(false)
    await ai.chooseHexMove(state, ['camp', 'hex_-2_3'])
    expect(ai.isDisabled).toBe(true)
    expect(ai.drainNotes().at(-1)).toContain('without Jev')
    await ai.chooseHexMove(state, ['camp', 'hex_-2_3'])
    expect(ask).toHaveBeenCalledTimes(2)
  })

  it('resets the failure count after a success', async () => {
    let calls = 0
    const ask = vi.fn(async () => {
      calls++
      if (calls === 2) return { model: 't', answers: choice('camp') }
      throw new Error('boom')
    })
    const ai = new JevAI({ client: { ask } as unknown as JevClient, fallback: new RandomAI(() => 0), maxConsecutiveFailures: 2 })
    const state = makeState()
    await ai.chooseHexMove(state, ['camp', 'hex_-2_3'])
    await ai.chooseHexMove(state, ['camp', 'hex_-2_3'])
    await ai.chooseHexMove(state, ['camp', 'hex_-2_3'])
    expect(ai.isDisabled).toBe(false)
  })
})

describe('JevAI.chooseAdventureOrMove', () => {
  function atCentralLake(): GameState {
    const state = makeState()
    state.players[1].pawnHexId = 'centralLake'
    state.players[1].pawnInCamp = false
    return state
  }

  it('starts the adventure when the Noul says yes', async () => {
    const { client } = fakeClient({ startAdventure: { type: 'noul', noul: 0.82 } })
    const ai = new JevAI({ client, fallback: new RandomAI() })
    expect(await ai.chooseAdventureOrMove(atCentralLake(), 1)).toBe('adventure')
    expect(ai.drainNotes()[0]).toContain('starts "Central Lake"')
  })

  it('moves when the Noul says no', async () => {
    const { client } = fakeClient({ startAdventure: { type: 'noul', noul: 0.2 } })
    const ai = new JevAI({ client, fallback: new RandomAI() })
    expect(await ai.chooseAdventureOrMove(atCentralLake(), 1)).toBe('move')
  })

  it('returns move without calling Jev when no adventure is available', async () => {
    const { client, ask } = fakeClient({ startAdventure: { type: 'noul', noul: 1 } })
    const ai = new JevAI({ client, fallback: new RandomAI() })
    expect(await ai.chooseAdventureOrMove(makeState(), 1)).toBe('move')
    expect(ask).not.toHaveBeenCalled()
  })
})

describe('JevAI.chooseCombatWeapons', () => {
  function inCombat(tools: string[], ammo: number[]): GameState {
    const state = makeState()
    state.players[1].tools = tools
    state.players[1].rifleAmmo = ammo
    state.turnPhase = 'combat'
    state.combatSubPhase = 'weaponSelect'
    state.combatCreatureDieRoll = 6
    state.pendingCreatureAttack = { creatureId: 'tyrannosaurus', playerIndex: 1 }
    return state
  }

  it('uses rifles without asking when there is nothing to decide', async () => {
    const { client, ask } = fakeClient({})
    const ai = new JevAI({ client, fallback: new RandomAI() })
    const weapons = await ai.chooseCombatWeapons(inCombat(['rifle', 'rifle'], [5, 5]), 1)
    expect(weapons).toEqual([{ type: 'rifle', rifleIndex: 0 }, { type: 'rifle', rifleIndex: 1 }])
    expect(ask).not.toHaveBeenCalled()
  })

  it('throws the gas bomb when Jev says so', async () => {
    const { client } = fakeClient({ useGasBomb: { type: 'noul', noul: 0.95 } })
    const ai = new JevAI({ client, fallback: new RandomAI() })
    const weapons = await ai.chooseCombatWeapons(inCombat(['rifle', 'gasBomb'], [5]), 1)
    expect(weapons).toEqual([{ type: 'gasBomb' }])
    expect(ai.drainNotes()[0]).toContain('Gas Bomb')
  })

  it('commits a single ally even when the expedition holds two', async () => {
    const { client } = fakeClient({ commitAllies: { type: 'noul', noul: 0.9 } })
    const ai = new JevAI({ client, fallback: new RandomAI() })
    const state = inCombat(['rifle'], [5])
    state.players[1].allies = ['indianAlly', 'apemenAlly']
    state.players[1].allyUses = { indianAlly: 3, apemenAlly: 3 }

    const weapons = await ai.chooseCombatWeapons(state, 1)

    expect(weapons).toEqual([{ type: 'rifle', rifleIndex: 0 }, { type: 'ally', allyIndex: 0 }])
    expect(() => advanceTurn(state, {
      type: 'resolveCombat',
      weaponChoices: weapons,
      expeditionDieRolls: [1, 1, 1],
    })).not.toThrow()
  })

  it('saves the gas bomb and fights with rifles when Jev says no', async () => {
    const { client } = fakeClient({ useGasBomb: { type: 'noul', noul: 0.1 } })
    const ai = new JevAI({ client, fallback: new RandomAI() })
    const weapons = await ai.chooseCombatWeapons(inCombat(['rifle', 'gasBomb'], [5]), 1)
    expect(weapons).toEqual([{ type: 'rifle', rifleIndex: 0 }])
  })
})

describe('JevAI.chooseTrackActionTarget', () => {
  it('turns a Choice key into a moveCreature action', async () => {
    const state = makeState()
    const square = MOVEMENT_TRACK.find((s) => s.type === 'moveCreature')!
    state.players[1].movementTrackPosition = square.index
    state.players[1].pawnInCamp = false
    state.players[1].pawnHexId = 'hex_-2_3'
    const target = getValidCreatureMoveTargets('indians', 'indianCaves')[0]
    const { client, ask } = fakeClient(choice(`indians>${target}`))
    const ai = new JevAI({ client, fallback: new RandomAI() })

    const action = await ai.chooseTrackActionTarget(state, 1)
    expect(action).toEqual({ type: 'moveCreature', creatureId: 'indians', targetHex: target })
    const questions = ask.mock.calls[0][1] as Record<string, { criteria: Record<string, string> }>
    expect(Object.keys(questions.pick.criteria).every((k) => k.includes('>'))).toBe(true)
  })

  it('delegates non-creature squares to the fallback without calling Jev', async () => {
    const state = makeState()
    const square = MOVEMENT_TRACK.find((s) => s.type === 'findTool')!
    state.players[1].movementTrackPosition = square.index
    const { client, ask } = fakeClient({})
    const ai = new JevAI({ client, fallback: new RandomAI() })
    expect(await ai.chooseTrackActionTarget(state, 1)).toEqual({ type: 'findTool' })
    expect(ask).not.toHaveBeenCalled()
  })
})

describe('JevAI.respondToTrade', () => {
  // Human (0) offers the Jev Bot (1) 2 VP for its camera and 1 Experience Card.
  function withOffer(): { state: GameState; trade: PendingTrade } {
    const state = makeState()
    state.currentPlayerIndex = 0
    state.turnPhase = 'endTurn'
    state.players[0].victoryPoints = 5
    state.players[1].escapeItems = ['rope']
    state.players[1].experienceCards = ['exp_24', 'exp_05']
    const trade: PendingTrade = {
      proposerIndex: 0,
      partnerIndex: 1,
      give: { toolIndices: [], escapeItems: [], victoryPoints: 2, experienceCardIds: [] },
      request: { toolIndices: [2], escapeItems: [], victoryPoints: 0, experienceCardCount: 1 },
    }
    state.pendingTrade = trade
    return { state, trade }
  }

  it('accepts when Jev says yes and hands over its lowest-movement card', async () => {
    const { client } = fakeClient({ acceptTrade: { type: 'noul', noul: 0.71 } })
    const ai = new JevAI({ client, fallback: new RandomAI() })
    const { state, trade } = withOffer()
    expect(await ai.respondToTrade(state, trade)).toEqual({ accept: true, experienceCardIds: ['exp_05'] })
    expect(ai.drainNotes()[0]).toBe('Jev: accepts Human’s trade (71% in favour)')
  })

  it('declines when Jev says no, even where the value check would accept', async () => {
    const { client } = fakeClient({ acceptTrade: { type: 'noul', noul: 0.3 } })
    const ai = new JevAI({ client, fallback: new RandomAI() })
    const { state, trade } = withOffer()
    expect(chooseTradeResponse(state, trade).accept).toBe(true)
    expect(await ai.respondToTrade(state, trade)).toEqual({ accept: false })
    expect(ai.drainNotes()[0]).toContain('declines')
  })

  it('describes the offer from its own side without revealing hidden cards', async () => {
    let seenState: unknown
    const { client } = fakeClient((sent) => {
      seenState = sent
      return { acceptTrade: { type: 'noul', noul: 0.9 } }
    })
    const ai = new JevAI({ client, fallback: new RandomAI() })
    const { state, trade } = withOffer()
    state.players[0].experienceCards = ['exp_26']
    await ai.respondToTrade(state, trade)

    const sent = seenState as { trade: Record<string, unknown>; expedition: { name: string } }
    expect(sent.expedition.name).toBe('Jev Bot')
    expect(sent.trade).toMatchObject({
      offeredBy: 'Human',
      weReceive: { tools: [], escapeItems: [], experienceCards: 0, victoryPoints: 2 },
      weGive: { tools: ['Camera'], escapeItems: [], experienceCards: 1, victoryPoints: 0 },
      afterTrade: { ourVictoryPoints: 2, theirVictoryPoints: 3, ourEscapeItems: ['Rope'] },
    })
    expect(JSON.stringify(seenState)).not.toMatch(/Lost Temple|exp_26|Legendary Discovery/)
  })

  it('sends a request the production proxy accepts', async () => {
    const { client, ask } = fakeClient({ acceptTrade: { type: 'noul', noul: 0.9 } })
    const ai = new JevAI({ client, fallback: new RandomAI() })
    const { state, trade } = withOffer()
    await ai.respondToTrade(state, trade)

    const [sentState, questions] = ask.mock.calls[0]
    const guard = guardJevProxyRequest(JSON.stringify({ state: sentState, model: 'jev-latest', questions }))
    expect(guard).toMatchObject({ ok: true })
  })

  it('falls back to the value check when Jev fails', async () => {
    const ask = vi.fn(async () => { throw new Error('502') })
    const ai = new JevAI({ client: { ask } as unknown as JevClient, fallback: new RandomAI() })
    const { state, trade } = withOffer()
    expect(await ai.respondToTrade(state, trade)).toEqual(chooseTradeResponse(state, trade))
    expect(ai.drainNotes()[0]).toContain('unavailable')
  })

  it('declines an illegal offer without calling Jev', async () => {
    const { client, ask } = fakeClient({ acceptTrade: { type: 'noul', noul: 1 } })
    const ai = new JevAI({ client, fallback: new RandomAI() })
    const { state, trade } = withOffer()
    state.players[0].victoryPoints = 1
    expect(await ai.respondToTrade(state, trade)).toEqual({ accept: false })
    expect(ask).not.toHaveBeenCalled()
  })
})

describe('JevAI off-menu answers', () => {
  it('treats an answer that names an object property, like "toString", as off the menu', async () => {
    const state = makeState()
    state.turnPhase = 'moveOnPlateau'
    state.players[1].pawnHexId = 'pinnacle'
    state.players[1].pawnInCamp = false
    const { client } = fakeClient(choice('toString'))
    const fallback = new RandomAI(() => 0)
    const ai = new JevAI({ client, fallback })

    const hex = await ai.chooseHexMove(state, ['pinnacle', 'camp'])
    expect(['pinnacle', 'camp']).toContain(hex)
    expect(ai.drainNotes().join(' ')).toContain('off-menu')
  })
})
