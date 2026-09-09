import { describe, expect, it } from 'vitest'
import { createInitialGameState } from '../gameState'
import { getInteractionPlayerIndex } from '../interaction'

function makeState() {
  const state = createInitialGameState({ playerCount: 3, aiPlayers: [1] })
  state.currentPlayerIndex = 0
  return state
}

describe('getInteractionPlayerIndex', () => {
  it('returns the turn owner when no interrupting interaction is active', () => {
    expect(getInteractionPlayerIndex(makeState())).toBe(0)
  })

  it('returns the player resolving a pending Event', () => {
    const state = makeState()
    state.pendingEventResolution = {
      kind: 'gainChosenToolAtHex',
      cardId: 'evt_07',
      playerIndex: 2,
    }

    expect(getInteractionPlayerIndex(state)).toBe(2)
  })

  it('returns the attacked player during creature combat', () => {
    const state = makeState()
    state.turnPhase = 'combat'
    state.pendingCreatureAttack = {
      creatureId: 'pterodactyl',
      playerIndex: 1,
    }

    expect(getInteractionPlayerIndex(state)).toBe(1)
  })

  it.each([
    ['attackerWeapons', 0],
    ['defenderWeapons', 2],
  ] as const)('returns the correct expedition during %s', (subPhase, expected) => {
    const state = makeState()
    state.pendingExpeditionCombat = {
      attackerIndex: 0,
      defenderIndex: 2,
      subPhase,
      attackerWeapons: [],
      result: null,
    }

    expect(getInteractionPlayerIndex(state)).toBe(expected)
  })

  it('returns the winner while expedition-combat loot is chosen', () => {
    const state = makeState()
    state.pendingExpeditionCombat = {
      attackerIndex: 0,
      defenderIndex: 2,
      subPhase: 'loot',
      attackerWeapons: [],
      result: {
        outcome: 'defenderWins',
        attackerStrength: 2,
        defenderStrength: 6,
        winnerIndex: 2,
        loserIndex: 0,
      },
    }

    expect(getInteractionPlayerIndex(state)).toBe(2)
  })

  it('returns the fleeing player during a chase', () => {
    const state = makeState()
    state.turnPhase = 'chase'
    state.chaseState = {
      fleeingPlayerId: 1,
      pursuingCreatureId: 'iguanodon',
      expeditionPosition: 0,
      creaturePosition: -2,
    }

    expect(getInteractionPlayerIndex(state)).toBe(1)
  })
})
