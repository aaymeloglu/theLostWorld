import { describe, it, expect } from 'vitest'
import { advanceTurn } from '../turnMachine'
import { createInitialGameState } from '../gameState'

function combatReadyState() {
  const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
  state.turnPhase = 'combat'
  state.combatSubPhase = 'weaponSelect'
  state.combatCreatureDieRoll = 1
  state.pendingCreatureAttack = { creatureId: 'pterodactyl', playerIndex: 0 }
  state.players[0].tools = ['rifle']
  state.players[0].rifleAmmo = [5]
  state.players[0].pawnHexId = 'hex_1'
  state.players[0].pawnInCamp = false
  return state
}

describe('resolveCombat action', () => {
  it('resolves combat and transitions to result sub-phase', () => {
    const state = combatReadyState()
    const next = advanceTurn(state, {
      type: 'resolveCombat',
      weaponChoices: [],
      expeditionDieRolls: [6],
    })
    expect(next.combatSubPhase).toBe('result')
    expect(next.lastCombatResult).not.toBeNull()
    expect(next.turnPhase).toBe('combat')
  })

  it('rejects resolveCombat in wrong phase', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.turnPhase = 'rollDice'
    expect(() =>
      advanceTurn(state, {
        type: 'resolveCombat',
        weaponChoices: [],
        expeditionDieRolls: [3],
      }),
    ).toThrow(/Invalid action/)
  })
})

describe('continueCombat action', () => {
  it('transitions to adventure on win if player is in adventure', () => {
    const state = combatReadyState()
    state.players[0].currentAdventure = 'E'
    state.players[0].currentAdventureFrame = 5
    // pterodactyl strength 2 + die 1 = 3, expedition roll 6 > 3 = win
    const afterFight = advanceTurn(state, {
      type: 'resolveCombat',
      weaponChoices: [],
      expeditionDieRolls: [6],
    })
    expect(afterFight.lastCombatResult?.outcome).toBe('win')
    // Then continue
    const afterContinue = advanceTurn(afterFight, { type: 'continueCombat' })
    expect(afterContinue.turnPhase).toBe('adventure')
    expect(afterContinue.combatSubPhase).toBeNull()
    expect(afterContinue.pendingCreatureAttack).toBeNull()
  })

  it('transitions to endTurn on win if not in adventure', () => {
    const state = combatReadyState()
    // pterodactyl strength 2 + die 1 = 3, expedition roll 6 > 3 = win
    const afterFight = advanceTurn(state, {
      type: 'resolveCombat',
      weaponChoices: [],
      expeditionDieRolls: [6],
    })
    expect(afterFight.lastCombatResult?.outcome).toBe('win')
    const afterContinue = advanceTurn(afterFight, { type: 'continueCombat' })
    expect(afterContinue.turnPhase).toBe('endTurn')
  })

  it('transitions to chase on lose', () => {
    const state = combatReadyState()
    // Use tyrannosaurus for guaranteed lose
    state.pendingCreatureAttack = { creatureId: 'tyrannosaurus', playerIndex: 0 }
    state.combatCreatureDieRoll = 6
    // tyrannosaurus strength 8 + die 6 = 14, expedition roll 1 = 1 < 14 = lose
    const afterFight = advanceTurn(state, {
      type: 'resolveCombat',
      weaponChoices: [],
      expeditionDieRolls: [1],
    })
    expect(afterFight.lastCombatResult?.outcome).toBe('lose')
    expect(afterFight.turnPhase).toBe('combat') // still showing result
    const afterContinue = advanceTurn(afterFight, { type: 'continueCombat' })
    expect(afterContinue.turnPhase).toBe('chase')
    expect(afterContinue.chaseState).not.toBeNull()
  })
})

describe('advanceChase action', () => {
  it('advances chase track positions', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.turnPhase = 'chase'
    state.chaseState = {
      fleeingPlayerId: 0,
      pursuingCreatureId: 'iguanodon',
      expeditionPosition: 0,
      creaturePosition: -2,
    }
    const next = advanceTurn(state, {
      type: 'advanceChase',
      expeditionDieRoll: 3,
      creatureDieRoll: 2,
    })
    expect(next.chaseState!.expeditionPosition).toBe(3)
  })

  it('rejects advanceChase in wrong phase', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.turnPhase = 'rollDice'
    expect(() =>
      advanceTurn(state, {
        type: 'advanceChase',
        expeditionDieRoll: 3,
        creatureDieRoll: 2,
      }),
    ).toThrow(/Invalid action/)
  })
})
