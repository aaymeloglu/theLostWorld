import { describe, it, expect, vi } from 'vitest'
import { JevAI, describeHex } from '../jevAI'
import { RandomAI } from '../aiPlayer'
import type { JevClient, JevResponse } from '../jevClient'
import { createInitialGameState, type GameState } from '../../engine/gameState'
import { MOVEMENT_TRACK } from '../../engine/board'
import { getValidCreatureMoveTargets } from '../../engine/creatureMovement'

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
