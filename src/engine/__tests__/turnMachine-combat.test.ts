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

describe('revealCreatureStrength action', () => {
  it('records the creature roll and advances to weapon selection', () => {
    const state = combatReadyState()
    state.combatSubPhase = 'creatureRoll'
    state.combatCreatureDieRoll = null

    const next = advanceTurn(state, {
      type: 'revealCreatureStrength',
      dieRoll: 4,
    })

    expect(next.combatCreatureDieRoll).toBe(4)
    expect(next.combatSubPhase).toBe('weaponSelect')
    expect(next.gameLog.at(-1)).toMatch(/Pterodactyl.*4/i)
  })

  it('rejects an invalid die roll', () => {
    const state = combatReadyState()
    state.combatSubPhase = 'creatureRoll'
    state.combatCreatureDieRoll = null

    expect(() =>
      advanceTurn(state, { type: 'revealCreatureStrength', dieRoll: 7 }),
    ).toThrow(/between 1 and 6/i)
  })

  it('rejects a roll outside the creature-roll sub-phase', () => {
    const state = combatReadyState()

    expect(() =>
      advanceTurn(state, { type: 'revealCreatureStrength', dieRoll: 4 }),
    ).toThrow(/awaiting a strength roll/i)
  })
})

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

  it('applies and consumes an Add Experience Card in creature combat', () => {
    const state = combatReadyState()
    state.combatCreatureDieRoll = 3
    state.players[0].experienceCards = ['exp_01']

    const next = advanceTurn(state, {
      type: 'resolveCombat',
      weaponChoices: [],
      expeditionDieRolls: [3],
      experienceSpecial: { cardId: 'exp_01' },
    })

    expect(next.lastCombatResult?.outcome).toBe('win')
    expect(next.lastCombatResult?.expeditionStrength).toBe(6)
    expect(next.experienceDiscard).toContain('exp_01')
  })

  it('lets an Add card push a high roll past 6 without failing dice validation', () => {
    const state = combatReadyState()
    state.pendingCreatureAttack = { creatureId: 'tyrannosaurus', playerIndex: 0 }
    state.combatCreatureDieRoll = 1
    state.players[0].experienceCards = ['exp_01']

    const next = advanceTurn(state, {
      type: 'resolveCombat',
      weaponChoices: [{ type: 'rifle', rifleIndex: 0 }],
      expeditionDieRolls: [5, 6],
      experienceSpecial: { cardId: 'exp_01' },
    })

    // 5 + 6 + 3 (Jungle Path) = 14 against Tyrannosaurus 8 + 1 = 9.
    expect(next.lastCombatResult).toMatchObject({ outcome: 'win', expeditionStrength: 14 })
  })

  it('rejects a second Fight once the battle is resolved', () => {
    const afterFight = advanceTurn(combatReadyState(), {
      type: 'resolveCombat',
      weaponChoices: [{ type: 'rifle', rifleIndex: 0 }],
      expeditionDieRolls: [1, 1],
    })

    expect(() => advanceTurn(afterFight, {
      type: 'resolveCombat',
      weaponChoices: [{ type: 'rifle', rifleIndex: 0 }],
      expeditionDieRolls: [6, 6],
    })).toThrow(/not awaiting weapons/i)
    expect(afterFight.players[0].rifleAmmo).toEqual([4])
  })

  it('rejects a Fight before the creature has rolled for strength', () => {
    const state = combatReadyState()
    state.combatSubPhase = 'creatureRoll'
    state.combatCreatureDieRoll = null

    expect(() => advanceTurn(state, {
      type: 'resolveCombat',
      weaponChoices: [],
      expeditionDieRolls: [6],
    })).toThrow(/not awaiting weapons/i)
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

describe('Landmark discovery', () => {
  it('summons the Landmark creature without starting a battle', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    const targetHex = 'hex_1_0'
    state.turnPhase = 'moveOnPlateau'
    state.unexploredTileAssignments = {
      [targetHex]: 'landmark-pterodactyl-rookery',
    }
    state.revealedHexes = {}

    const next = advanceTurn(state, { type: 'moveOnPlateau', targetHex })

    expect(next.players[0].pawnHexId).toBe(targetHex)
    expect(next.creaturePositions.pterodactyl).toBe(targetHex)
    expect(next.pendingCreatureAttack).toBeNull()
    expect(next.turnPhase).toBe('endTurn')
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

describe('continueCombat sub-phase guard', () => {
  it('cannot skip a battle that has not been fought', () => {
    const state = combatReadyState()
    state.combatSubPhase = 'creatureRoll'
    state.combatCreatureDieRoll = null

    expect(() => advanceTurn(state, { type: 'continueCombat' })).toThrow(/result is not ready/i)
    expect(() => advanceTurn(combatReadyState(), { type: 'continueCombat' }))
      .toThrow(/result is not ready/i)
  })

  it('cannot end an expedition battle', () => {
    let state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.turnPhase = 'endTurn'
    for (const player of state.players) {
      player.pawnHexId = 'pinnacle'
      player.pawnInCamp = false
    }
    state = advanceTurn(state, { type: 'declareExpeditionAttack', defenderIndex: 1 })

    expect(() => advanceTurn(state, { type: 'continueCombat' })).toThrow(/result is not ready/i)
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

  it('applies and consumes an Add Experience Card during a chase', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.turnPhase = 'chase'
    state.chaseState = {
      fleeingPlayerId: 0,
      pursuingCreatureId: 'iguanodon',
      expeditionPosition: 0,
      creaturePosition: -2,
    }
    state.players[0].experienceCards = ['exp_01']

    const next = advanceTurn(state, {
      type: 'advanceChase',
      expeditionDieRoll: 1,
      creatureDieRoll: 1,
      experienceSpecial: { cardId: 'exp_01' },
    })

    expect(next.chaseState?.expeditionPosition).toBe(4)
    expect(next.experienceDiscard).toContain('exp_01')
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

describe('full combat flow', () => {
  it('goes through weaponSelect → result → continueCombat back to adventure', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.turnPhase = 'combat'
    state.combatSubPhase = 'weaponSelect'
    state.combatCreatureDieRoll = 1
    state.pendingCreatureAttack = { creatureId: 'pterodactyl', playerIndex: 0 }
    state.players[0].pawnHexId = 'hex_1'
    state.players[0].pawnInCamp = false
    state.players[0].currentAdventure = 'E'
    state.players[0].currentAdventureFrame = 5

    // Fight with no weapons — pterodactyl (str 2 + roll 1 = 3) vs expedition (roll 6 = 6) → WIN
    const afterFight = advanceTurn(state, {
      type: 'resolveCombat',
      weaponChoices: [],
      expeditionDieRolls: [6],
    })
    expect(afterFight.combatSubPhase).toBe('result')
    expect(afterFight.lastCombatResult!.outcome).toBe('win')
    expect(afterFight.turnPhase).toBe('combat')

    // Continue after winning — should return to adventure
    const afterContinue = advanceTurn(afterFight, { type: 'continueCombat' })
    expect(afterContinue.turnPhase).toBe('adventure')
    expect(afterContinue.combatSubPhase).toBeNull()
    expect(afterContinue.pendingCreatureAttack).toBeNull()
    expect(afterContinue.lastCombatResult).toBeNull()
    expect(afterContinue.combatCreatureDieRoll).toBeNull()
  })

  it('transitions to chase on combat loss', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.turnPhase = 'combat'
    state.combatSubPhase = 'weaponSelect'
    state.combatCreatureDieRoll = 6
    state.pendingCreatureAttack = { creatureId: 'tyrannosaurus', playerIndex: 0 }
    state.players[0].pawnHexId = 'hex_1'
    state.players[0].pawnInCamp = false

    // Fight T-Rex (str 8 + roll 6 = 14) with bare hands (roll 1 = 1) → LOSE
    const afterFight = advanceTurn(state, {
      type: 'resolveCombat',
      weaponChoices: [],
      expeditionDieRolls: [1],
    })
    expect(afterFight.lastCombatResult!.outcome).toBe('lose')
    expect(afterFight.combatSubPhase).toBe('result')

    // Continue — should transition to chase
    const afterContinue = advanceTurn(afterFight, { type: 'continueCombat' })
    expect(afterContinue.turnPhase).toBe('chase')
    expect(afterContinue.chaseState).not.toBeNull()
    expect(afterContinue.chaseState!.pursuingCreatureId).toBe('tyrannosaurus')
    expect(afterContinue.combatSubPhase).toBeNull()
  })

  it('clears combat state completely after continueCombat', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.turnPhase = 'combat'
    state.combatSubPhase = 'weaponSelect'
    state.combatCreatureDieRoll = 1
    state.pendingCreatureAttack = { creatureId: 'pterodactyl', playerIndex: 0 }
    state.players[0].pawnHexId = 'hex_1'
    state.players[0].pawnInCamp = false

    const afterFight = advanceTurn(state, {
      type: 'resolveCombat',
      weaponChoices: [],
      expeditionDieRolls: [6],
    })
    const afterContinue = advanceTurn(afterFight, { type: 'continueCombat' })

    expect(afterContinue.combatSubPhase).toBeNull()
    expect(afterContinue.combatCreatureDieRoll).toBeNull()
    expect(afterContinue.lastCombatResult).toBeNull()
    expect(afterContinue.pendingCreatureAttack).toBeNull()
  })
})
