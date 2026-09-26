import { describe, expect, it } from 'vitest'
import { chooseAIAction, RandomAI } from '../aiPlayer'
import { createInitialGameState, type GameState } from '../../engine/gameState'
import { advanceTurn, type TurnAction } from '../../engine/turnMachine'
import { AI_DEFAULT_LOADOUT } from '../../engine/tools'

function deterministicRandom(seed: number): () => number {
  let value = seed >>> 0
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    return value / 0x100000000
  }
}

/** Every Rifle has exactly one clip counter, and an empty Rifle is discarded (§8.51). */
function rifleAmmoProblems(state: GameState): string[] {
  return state.players.flatMap((player) => {
    const rifles = player.tools.filter((toolId) => toolId === 'rifle').length
    const problems: string[] = []
    if (rifles !== player.rifleAmmo.length) {
      problems.push(`${player.name} has ${rifles} Rifle(s) but ammo [${player.rifleAmmo.join(', ')}]`)
    }
    if (player.rifleAmmo.some((ammo) => ammo <= 0)) {
      problems.push(`${player.name} keeps an empty Rifle: [${player.rifleAmmo.join(', ')}]`)
    }
    return problems
  })
}

describe('Rifles and their ammunition stay paired through whole games', () => {
  // AI loadouts start with two Rifles, so every chase catch, battle, and trade
  // exercises the pairing. 12 seeded games of 2-4 players, checked after every action.
  it.each(Array.from({ length: 12 }, (_, i) => ({ seed: 101 + i, players: 2 + (i % 3) })))(
    'seed $seed with $players players',
    ({ seed, players }) => {
      const random = deterministicRandom(seed)
      const ai = new RandomAI(random)
      let state = createInitialGameState({
        playerCount: players,
        aiPlayers: [...Array(players).keys()],
        toolSelections: Array.from({ length: players }, () => [...AI_DEFAULT_LOADOUT]),
      }, random)

      for (let step = 0; step < 1500 && !state.gameOver; step++) {
        const action = chooseAIAction(state, ai, random) as TurnAction | null
        expect(action, `no AI action at step ${step} in ${state.turnPhase}`).not.toBeNull()
        state = advanceTurn(state, action!, random)
        expect(rifleAmmoProblems(state), `after step ${step} (${action!.type})`).toEqual([])
      }
    },
  )
})
