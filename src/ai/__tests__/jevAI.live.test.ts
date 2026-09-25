// @vitest-environment node
/**
 * Live smoke test against the real TypeSafe API. Skipped unless
 * TYPESAFE_API_KEY is set, so CI never calls out. Run locally with:
 *   TYPESAFE_API_KEY=... npx vitest run jevAI.live
 */
import { describe, it, expect } from 'vitest'
import { JevAI } from '../jevAI'
import { RandomAI } from '../aiPlayer'
import { createJevClient, type JevClient } from '../jevClient'
import { createInitialGameState, type GameState } from '../../engine/gameState'
import { MOVEMENT_TRACK } from '../../engine/board'
import type { PendingTrade } from '../../engine/trading'

const apiKey = process.env.TYPESAFE_API_KEY

describe.skipIf(!apiKey)('JevAI against the live API', () => {
  const client = createJevClient({ endpoint: 'https://api.typesafe.ai/v1/systemone', apiKey, timeoutMs: 15000 })

  function makeState(): GameState {
    const state = createInitialGameState({
      playerCount: 2,
      aiPlayers: [1],
      playerNames: ['Human', 'Jev'],
    })
    state.players[1].tools = ['rifle', 'rifle', 'camera', 'gasBomb']
    state.players[1].rifleAmmo = [5, 5]
    state.currentPlayerIndex = 1
    return state
  }

  it('prefers a fresh adventure landmark over going back to Camp', async () => {
    const state = makeState()
    state.players[1].pawnHexId = 'hex_-1_1'
    state.players[1].pawnInCamp = false
    state.players[1].tools.push('canoe')
    // Log the full distribution so the question wording can be judged.
    const probe: JevClient = {
      ask: async (s, q) => {
        const res = await client.ask(s, q)
        console.log('hex move probabilities ->', JSON.stringify(res.answers.pick))
        return res
      },
    }
    const ai = new JevAI({ client: probe, fallback: new RandomAI() })
    // Offer: Camp (wasted turn), open ground, and Central Lake (adventure C available)
    const pick = await ai.chooseHexMove(state, ['camp', 'hex_-1_1', 'centralLake'])
    console.log('hex move ->', pick, ai.drainNotes())
    expect(pick).not.toBe('camp')
  })

  it('shoves a creature toward the rival, not onto our own pawn', async () => {
    const state = makeState()
    const square = MOVEMENT_TRACK.find((s) => s.type === 'moveCreature')!
    state.players[1].movementTrackPosition = square.index
    state.players[1].pawnInCamp = false
    state.players[1].pawnHexId = 'hex_3_-2' // next to Rocky Tract, far from the Indians
    state.players[0].pawnInCamp = false
    state.players[0].pawnHexId = 'hex_-2_-1' // adjacent to Indian Caves
    const ai = new JevAI({ client, fallback: new RandomAI() })
    const action = await ai.chooseTrackActionTarget(state, 1)
    console.log('creature move ->', JSON.stringify(action), ai.drainNotes())
    expect(action?.type).toBe('moveCreature')
    if (action?.type === 'moveCreature') {
      expect(action.targetHex).not.toBe('hex_3_-2')
    }
  })

  it('spends the gas bomb against a Tyrannosaurus it cannot out-roll', async () => {
    const state = makeState()
    state.players[1].tools = ['gasBomb']
    state.players[1].rifleAmmo = []
    state.turnPhase = 'combat'
    state.combatSubPhase = 'weaponSelect'
    state.combatCreatureDieRoll = 6 // 6 + 6 = 12 vs our single die
    state.pendingCreatureAttack = { creatureId: 'tyrannosaurus', playerIndex: 1 }
    const ai = new JevAI({ client, fallback: new RandomAI() })
    const weapons = await ai.chooseCombatWeapons(state, 1)
    console.log('weapons ->', weapons, ai.drainNotes())
    expect(weapons).toEqual([{ type: 'gasBomb' }])
  })

  it('keeps the gas bomb against a Pterodactyl it can beat with two rifles', async () => {
    const state = makeState()
    state.players[1].tools = ['rifle', 'rifle', 'gasBomb']
    state.players[1].rifleAmmo = [5, 5]
    state.turnPhase = 'combat'
    state.combatSubPhase = 'weaponSelect'
    state.combatCreatureDieRoll = 1 // 2 + 1 = 3 vs our three dice
    state.pendingCreatureAttack = { creatureId: 'pterodactyl', playerIndex: 1 }
    const ai = new JevAI({ client, fallback: new RandomAI() })
    const weapons = await ai.chooseCombatWeapons(state, 1)
    console.log('weapons ->', weapons, ai.drainNotes())
    expect(weapons.some((w) => w.type === 'gasBomb')).toBe(false)
  })

  function offerTo(state: GameState, trade: Omit<PendingTrade, 'proposerIndex' | 'partnerIndex'>): PendingTrade {
    state.currentPlayerIndex = 0
    state.turnPhase = 'endTurn'
    for (const player of state.players) {
      player.pawnHexId = 'marsh'
      player.pawnInCamp = false
    }
    const pending = { proposerIndex: 0, partnerIndex: 1, ...trade }
    state.pendingTrade = pending
    return pending
  }

  async function answer(state: GameState, trade: PendingTrade) {
    const ai = new JevAI({ client, fallback: new RandomAI() })
    const response = await ai.respondToTrade(state, trade)
    const notes = ai.drainNotes()
    console.log('trade ->', response, notes)
    // The fallback would give the same answers here, so require a real Jev reply.
    expect(notes[0]).toMatch(/in favour/)
    return response
  }

  it('accepts a lopsided trade in its favour', async () => {
    const state = makeState()
    state.players[0].victoryPoints = 8
    state.players[1].victoryPoints = 6
    state.players[1].tools.push('lariat')
    const trade = offerTo(state, {
      give: { toolIndices: [], escapeItems: [], victoryPoints: 4, experienceCardIds: [] },
      request: { toolIndices: [4], escapeItems: [], victoryPoints: 0, experienceCardCount: 0 },
    })
    expect((await answer(state, trade)).accept).toBe(true)
  })

  it('refuses to hand a leading rival its only Escape item and the win', async () => {
    const state = makeState()
    state.players[0].victoryPoints = 23
    state.players[1].victoryPoints = 20
    state.players[1].escapeItems = ['rope']
    state.players[0].tools = ['net']
    const trade = offerTo(state, {
      give: { toolIndices: [0], escapeItems: [], victoryPoints: 0, experienceCardIds: [] },
      request: { toolIndices: [], escapeItems: ['rope'], victoryPoints: 3, experienceCardCount: 0 },
    })
    expect((await answer(state, trade)).accept).toBe(false)
  })
})
