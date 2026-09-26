import { describe, expect, it } from 'vitest'
import { getExpeditionCombatLootOptions } from '../combat'
import { MOVEMENT_TRACK } from '../board'
import { createInitialGameState } from '../gameState'
import { getValidCreatureMoveTargets } from '../creatureMovement'
import { advanceTurn } from '../turnMachine'
import { canPlayEventCardNow } from '../cards'

describe('missing combat routes', () => {
  it('moves a creature into a rival expedition attack and fights with the defender', () => {
    let state = createInitialGameState({
      playerCount: 2,
      aiPlayers: [],
      playerNames: ['Alice', 'Bob'],
    })
    state.creaturePositions.pterodactyl = 'indianCaves'
    const sourceHex = state.creaturePositions.pterodactyl
    const targetHex = getValidCreatureMoveTargets('pterodactyl', sourceHex)[0]
    state.turnPhase = 'resolveTrackAction'
    state.players[0].movementTrackPosition = MOVEMENT_TRACK.findIndex(
      (square) => square.type === 'moveCreature',
    )
    state.players[0].pawnInCamp = false
    state.players[1].pawnHexId = targetHex
    state.players[1].pawnInCamp = false
    state.players[1].tools = ['rifle']
    state.players[1].rifleAmmo = [5]

    state = advanceTurn(state, {
      type: 'resolveTrackAction',
      choice: {
        type: 'moveCreature',
        creatureId: 'pterodactyl',
        targetHex,
        attackExpeditionId: state.players[1].id,
      },
    })

    expect(state.currentPlayerIndex).toBe(0)
    expect(state.creaturePositions.pterodactyl).toBe(targetHex)
    expect(state.pendingCreatureAttack).toEqual({
      creatureId: 'pterodactyl',
      playerIndex: 1,
    })
    expect(state.combatResumePhase).toBe('moveOnPlateau')
    expect(state.turnPhase).toBe('combat')

    state.combatCreatureDieRoll = 1
    state.combatSubPhase = 'weaponSelect'
    state = advanceTurn(state, {
      type: 'resolveCombat',
      weaponChoices: [{ type: 'rifle', rifleIndex: 0 }],
      expeditionDieRolls: [6, 6],
    })

    expect(state.lastCombatResult?.outcome).toBe('win')
    expect(state.players[1].rifleAmmo).toEqual([4])
    expect(state.players[0].rifleAmmo).toEqual([])

    state = advanceTurn(state, { type: 'continueCombat' })
    expect(state.turnPhase).toBe('moveOnPlateau')
    expect(state.pendingCreatureAttack).toBeNull()
  })

  it('allows a creature to attack without moving', () => {
    let state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.creaturePositions.pterodactyl = 'indianCaves'
    const creatureHex = state.creaturePositions.pterodactyl
    state.turnPhase = 'resolveTrackAction'
    state.players[0].movementTrackPosition = MOVEMENT_TRACK.findIndex(
      (square) => square.type === 'moveCreature',
    )
    state.players[0].pawnInCamp = false
    state.players[1].pawnHexId = creatureHex
    state.players[1].pawnInCamp = false

    state = advanceTurn(state, {
      type: 'resolveTrackAction',
      choice: {
        type: 'moveCreature',
        creatureId: 'pterodactyl',
        attackExpeditionId: state.players[1].id,
      },
    })

    expect(state.creaturePositions.pterodactyl).toBe(creatureHex)
    expect(state.pendingCreatureAttack?.playerIndex).toBe(1)
  })

  it('lets a non-current defender play a reactive Event Card', () => {
    let state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.turnPhase = 'resolveTrackAction'
    state.players[0].movementTrackPosition = MOVEMENT_TRACK.findIndex(
      (square) => square.type === 'moveCreature',
    )
    state.players[0].pawnInCamp = false
    state.players[1].pawnHexId = 'rockyTract'
    state.players[1].pawnInCamp = false
    state.players[1].eventCards = ['evt_25']

    state = advanceTurn(state, {
      type: 'resolveTrackAction',
      choice: {
        type: 'moveCreature',
        creatureId: 'ankylosaurus',
        attackExpeditionId: state.players[1].id,
      },
    })

    expect(state.currentPlayerIndex).toBe(0)
    expect(canPlayEventCardNow(state, 1, 'evt_25')).toBe(true)
    state = advanceTurn(state, {
      type: 'playEventCard',
      cardId: 'evt_25',
      playerIndex: 1,
    })
    // The Ankylosaurus attack is called off without a battle.
    expect(state.combatSubPhase).toBe('result')
    expect(state.lastCombatResult).toEqual({
      outcome: 'draw',
      creatureStrength: 0,
      expeditionStrength: 0,
      avoided: true,
    })
    expect(state.players[1].protectedFromAttacksIn).toEqual([])
    state = advanceTurn(state, { type: 'continueCombat' })
    expect(state.turnPhase).toBe('moveOnPlateau')
    expect(state.pendingCreatureAttack).toBeNull()
  })

  it('rejects a creature attack unless the target expedition is in its final hex', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.creaturePositions.pterodactyl = 'indianCaves'
    state.turnPhase = 'resolveTrackAction'
    state.players[0].movementTrackPosition = MOVEMENT_TRACK.findIndex(
      (square) => square.type === 'moveCreature',
    )
    state.players[0].pawnInCamp = false

    expect(() => advanceTurn(state, {
      type: 'resolveTrackAction',
      choice: {
        type: 'moveCreature',
        creatureId: 'pterodactyl',
        attackExpeditionId: state.players[1].id,
      },
    })).toThrow(/cannot attack expedition/i)
  })

  it('resolves expedition combat through ordered weapons, legal loot, and defeat', () => {
    let state = createInitialGameState({
      playerCount: 2,
      aiPlayers: [],
      playerNames: ['Alice', 'Bob'],
    })
    state.turnPhase = 'endTurn'
    state.players[0].pawnHexId = 'pinnacle'
    state.players[0].pawnInCamp = false
    state.players[1].pawnHexId = 'pinnacle'
    state.players[1].pawnInCamp = false
    state.players[1].experienceCards = ['exp_01']
    state.players[1].eventCards = ['evt_06']
    state.players[1].tools = ['camera', 'rifle']
    state.players[1].rifleAmmo = [5]
    state.players[1].escapeItems = ['evt_21', 'rope']

    state = advanceTurn(state, { type: 'declareExpeditionAttack', defenderIndex: 1 })
    expect(state.pendingExpeditionCombat?.subPhase).toBe('attackerWeapons')

    state = advanceTurn(state, {
      type: 'selectExpeditionAttackerWeapons',
      weaponChoices: [],
    })
    expect(state.pendingExpeditionCombat?.subPhase).toBe('defenderWeapons')

    state = advanceTurn(state, {
      type: 'resolveExpeditionCombat',
      defenderWeapons: [],
      attackerDice: [6],
      defenderDice: [1],
    })

    expect(state.pendingExpeditionCombat?.subPhase).toBe('loot')
    expect(state.players[1]).toMatchObject({
      pawnHexId: 'camp',
      pawnInCamp: true,
      lostTurn: true,
    })
    expect(getExpeditionCombatLootOptions(state, 1)).toEqual([
      { type: 'experienceCard', itemId: 'exp_01' },
      { type: 'nonWeaponTool', itemId: 'camera' },
      { type: 'escapeEventCard', itemId: 'evt_21' },
    ])

    state = advanceTurn(state, {
      type: 'chooseExpeditionCombatLoot',
      choice: { type: 'escapeEventCard', itemId: 'evt_21' },
    })

    expect(state.players[0].escapeItems).toContain('evt_21')
    expect(state.players[1].escapeItems).toEqual(['rope'])
    expect(state.players[1].eventCards).toEqual(['evt_06'])
    expect(state.pendingExpeditionCombat?.subPhase).toBe('result')

    state = advanceTurn(state, { type: 'continueExpeditionCombat' })
    expect(state.pendingExpeditionCombat).toBeNull()
    expect(state.turnPhase).toBe('endTurn')
  })

  it('lets an Add card push an expedition battle roll past 6', () => {
    let state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.turnPhase = 'endTurn'
    for (const player of state.players) {
      player.pawnHexId = 'pinnacle'
      player.pawnInCamp = false
    }
    state.players[0].experienceCards = ['exp_01']
    state.players[1].experienceCards = ['exp_04']

    state = advanceTurn(state, { type: 'declareExpeditionAttack', defenderIndex: 1 })
    state = advanceTurn(state, { type: 'selectExpeditionAttackerWeapons', weaponChoices: [] })
    state = advanceTurn(state, {
      type: 'resolveExpeditionCombat',
      defenderWeapons: [],
      attackerDice: [5],
      defenderDice: [6],
      attackerExperienceSpecial: { cardId: 'exp_01' },
      defenderExperienceSpecial: { cardId: 'exp_04' },
    })

    // 5 + 3 (Jungle Path) against 6 + 2 (Cave Discovery): a draw at 8.
    expect(state.pendingExpeditionCombat?.result).toMatchObject({
      outcome: 'draw',
      attackerStrength: 8,
      defenderStrength: 8,
    })
  })

  it('applies each expedition\'s declared Experience Card special to battle', () => {
    let state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.turnPhase = 'endTurn'
    for (const player of state.players) {
      player.pawnHexId = 'pinnacle'
      player.pawnInCamp = false
    }
    state.players[0].experienceCards = ['exp_01']
    state.players[1].experienceCards = ['exp_02']

    state = advanceTurn(state, { type: 'declareExpeditionAttack', defenderIndex: 1 })
    state = advanceTurn(state, {
      type: 'selectExpeditionAttackerWeapons',
      weaponChoices: [],
    })
    state = advanceTurn(state, {
      type: 'resolveExpeditionCombat',
      defenderWeapons: [],
      attackerDice: [1],
      defenderDice: [1],
      attackerExperienceSpecial: { cardId: 'exp_01' },
      defenderExperienceSpecial: {
        cardId: 'exp_02',
        rerollDieIndex: 0,
        replacementRoll: 6,
      },
    })

    expect(state.pendingExpeditionCombat?.result).toMatchObject({
      outcome: 'defenderWins',
      attackerStrength: 4,
      defenderStrength: 6,
    })
    expect(state.experienceDiscard).toEqual(expect.arrayContaining(['exp_01', 'exp_02']))
  })

  it('rejects expedition attacks in Camp or without a co-located rival', () => {
    const campState = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    campState.turnPhase = 'endTurn'
    expect(() => advanceTurn(campState, {
      type: 'declareExpeditionAttack',
      defenderIndex: 1,
    })).toThrow(/same non-Camp hex/i)

    campState.players[0].pawnHexId = 'pinnacle'
    campState.players[0].pawnInCamp = false
    expect(() => advanceTurn(campState, {
      type: 'declareExpeditionAttack',
      defenderIndex: 1,
    })).toThrow(/same non-Camp hex/i)
  })

  it('allows at most one declared attack per player turn', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.turnPhase = 'endTurn'
    state.players[0].pawnHexId = 'pinnacle'
    state.players[0].pawnInCamp = false
    state.players[1].pawnHexId = 'pinnacle'
    state.players[1].pawnInCamp = false
    state.hasDeclaredAttackThisTurn = true

    expect(() => advanceTurn(state, {
      type: 'declareExpeditionAttack',
      defenderIndex: 1,
    })).toThrow(/same non-Camp hex/i)
  })
})
