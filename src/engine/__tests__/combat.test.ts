import { describe, it, expect } from 'vitest'
import {
  calculateCreatureStrength,
  calculateExpeditionStrength,
  resolveCombat,
  resolveExpeditionCombat,
  getExpeditionCombatLootOptions,
  takeExpeditionCombatLoot,
  initializeChase,
  advanceChase,
  abandonChaseItem,
  getChaseDropOptions,
  getChaseEndReason,
  CHASE_SPECIAL_SPACES,
} from '../combat'
import type { WeaponChoice } from '../combat'
import { createInitialGameState, type GameState, type PlayerState } from '../gameState'
import { getCreature } from '../creatures'

/**
 * Helper: create a minimal 2-player game state for combat tests.
 */
function makeTestState(overrides?: Partial<GameState>): GameState {
  const state = createInitialGameState({
    playerCount: 2,
    aiPlayers: [],
    playerNames: ['Alice', 'Bob'],
  })
  return { ...state, ...overrides }
}

/**
 * Helper: give a player specific tools / cards for testing.
 */
function equipPlayer(
  state: GameState,
  playerIndex: number,
  equip: Partial<PlayerState>,
): GameState {
  const players = state.players.map((p, i) =>
    i === playerIndex ? { ...p, ...equip } : p,
  )
  return { ...state, players }
}

// ---------------------------------------------------------------------------
// Battle Strength
// ---------------------------------------------------------------------------

describe('calculateCreatureStrength', () => {
  it('returns base strength + die roll for a normal creature', () => {
    const trex = getCreature('tyrannosaurus')
    // T-Rex strength 6 + die 4 = 10
    expect(calculateCreatureStrength(trex, 4)).toBe(10)
  })

  it('returns base strength + die roll for a weak creature', () => {
    const ptero = getCreature('pterodactyl')
    // Pterodactyl strength 2 + die 3 = 5
    expect(calculateCreatureStrength(ptero, 3)).toBe(5)
  })

  it('uses normal strength when variableStrength creature is NOT at home', () => {
    const indians = getCreature('indians')
    // normal=5, die=3 => 8
    expect(calculateCreatureStrength(indians, 3, false)).toBe(8)
  })

  it('uses home strength when variableStrength creature IS at home', () => {
    const indians = getCreature('indians')
    // home=7, die=3 => 10
    expect(calculateCreatureStrength(indians, 3, true)).toBe(10)
  })
})

describe('calculateExpeditionStrength', () => {
  it('returns single die roll when no weapons used', () => {
    const state = makeTestState()
    const player = state.players[0]
    expect(calculateExpeditionStrength(player, [4], [])).toBe(4)
  })

  it('adds rifle die rolls', () => {
    const state = makeTestState()
    const player = { ...state.players[0], tools: ['rifle', 'rifle'], rifleAmmo: [5, 5] }
    const weapons: WeaponChoice[] = [
      { type: 'rifle', rifleIndex: 0 },
      { type: 'rifle', rifleIndex: 1 },
    ]
    // 3 dice: expedition(4) + rifle0(3) + rifle1(5) = 12
    expect(calculateExpeditionStrength(player, [4, 3, 5], weapons)).toBe(12)
  })

  it('enforces max 2 rifles per battle', () => {
    const state = makeTestState()
    const player = { ...state.players[0], tools: ['rifle', 'rifle', 'rifle'], rifleAmmo: [5, 5, 5] }
    const weapons: WeaponChoice[] = [
      { type: 'rifle', rifleIndex: 0 },
      { type: 'rifle', rifleIndex: 1 },
      { type: 'rifle', rifleIndex: 2 },  // this one should be ignored
    ]
    // Only 2 rifles counted + base = 3 dice total
    expect(calculateExpeditionStrength(player, [4, 3, 5, 2], weapons)).toBe(12)
  })

  it('adds ally die rolls', () => {
    const state = makeTestState()
    const player: PlayerState = { ...state.players[0], allies: ['indianAlly'] }
    const weapons: WeaponChoice[] = [{ type: 'ally', allyIndex: 0 }]
    // expedition(3) + ally(5) = 8
    expect(calculateExpeditionStrength(player, [3, 5], weapons)).toBe(8)
  })

  it('counts at most one Allies weapon', () => {
    const state = makeTestState()
    const player: PlayerState = {
      ...state.players[0],
      allies: ['indianAlly', 'apemenAlly'],
    }
    const weapons: WeaponChoice[] = [
      { type: 'ally', allyIndex: 0 },
      { type: 'ally', allyIndex: 1 },
    ]
    expect(calculateExpeditionStrength(player, [3, 5, 6], weapons)).toBe(8)
  })
})

// ---------------------------------------------------------------------------
// Creature Combat
// ---------------------------------------------------------------------------

describe('resolveCombat', () => {
  it('expedition wins when stronger', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      tools: ['rifle'],
      rifleAmmo: [5],
      pawnHexId: 'someHex',
      pawnInCamp: false,
    })
    state.creaturePositions['pterodactyl'] = 'someHex'

    const weapons: WeaponChoice[] = [{ type: 'rifle', rifleIndex: 0 }]
    // Expedition: die(6) + rifle(6) = 12 vs Pterodactyl: 2 + 1 = 3
    const result = resolveCombat(state, 'pterodactyl', 0, weapons, 1, [6, 6])

    expect(result.outcome).toBe('win')
    expect(result.startChase).toBe(false)
    expect(result.expeditionStrength).toBeGreaterThan(result.creatureStrength)
  })

  it('returns a defeated creature to its visible home Landmark', () => {
    const state = makeTestState()
    state.revealedHexes['hex_home'] = 'landmark-pterodactyl-rookery'
    state.creaturePositions.pterodactyl = 'hex_battle'
    state.players[0].pawnHexId = 'hex_battle'
    state.players[0].pawnInCamp = false

    const result = resolveCombat(state, 'pterodactyl', 0, [], 1, [6])

    expect(result.outcome).toBe('win')
    expect(result.state.creaturePositions.pterodactyl).toBe('hex_home')
  })

  it('returns a defeated creature off-board while its home is hidden', () => {
    const state = makeTestState()
    state.creaturePositions.pterodactyl = 'hex_battle'
    state.players[0].pawnHexId = 'hex_battle'
    state.players[0].pawnInCamp = false

    const result = resolveCombat(state, 'pterodactyl', 0, [], 1, [6])

    expect(result.outcome).toBe('win')
    expect(result.state.creaturePositions.pterodactyl).toBe('')
  })

  it('expedition loses when weaker — chase initiated', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      pawnHexId: 'someHex',
      pawnInCamp: false,
    })
    state.creaturePositions['tyrannosaurus'] = 'someHex'

    // Expedition: die(1) = 1 vs T-Rex: 6 + 6 = 12
    const result = resolveCombat(state, 'tyrannosaurus', 0, [], 6, [1])

    expect(result.outcome).toBe('lose')
    expect(result.startChase).toBe(true)
    expect(result.state.turnPhase).toBe('chase')
    expect(result.state.chaseState).not.toBeNull()
    expect(result.state.players[0].lostTurn).toBe(true)
  })

  it('draw means expedition stays, no chase', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      pawnHexId: 'someHex',
      pawnInCamp: false,
    })
    state.creaturePositions['pterodactyl'] = 'someHex'

    // Expedition: die(5) = 5 vs Pterodactyl: 2 + 3 = 5
    const result = resolveCombat(state, 'pterodactyl', 0, [], 3, [5])

    expect(result.outcome).toBe('draw')
    expect(result.startChase).toBe(false)
    expect(result.state.creaturePositions.pterodactyl).toBe('someHex')
  })

  it('gas bomb causes auto-win and is removed from inventory', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      tools: ['gasBomb'],
      pawnHexId: 'someHex',
      pawnInCamp: false,
    })
    state.creaturePositions['tyrannosaurus'] = 'someHex'

    const weapons: WeaponChoice[] = [{ type: 'gasBomb' }]
    const result = resolveCombat(state, 'tyrannosaurus', 0, weapons, 6, [1])

    expect(result.outcome).toBe('win')
    expect(result.startChase).toBe(false)
    // Gas bomb should be removed
    expect(result.state.players[0].tools).not.toContain('gasBomb')
  })

  it('avoids combat in Rocky Tract when evt_25 protection is active', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      pawnHexId: 'rockyTract',
      pawnInCamp: false,
      protectedFromAttacksIn: ['rockyTract'],
    })
    state.creaturePositions['pterodactyl'] = 'rockyTract'

    const result = resolveCombat(state, 'pterodactyl', 0, [], 3, [5])

    expect(result.attackAvoided).toBe(true)
    expect(result.outcome).toBe('draw')
    expect(result.startChase).toBe(false)
  })

  it('avoids exactly one attack when a summoned defender won evt_01', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      pawnHexId: 'someHex',
      pawnInCamp: false,
      avoidNextAttack: true,
    })
    state.creaturePositions['pterodactyl'] = 'someHex'

    const result = resolveCombat(state, 'pterodactyl', 0, [], 3, [5])

    expect(result.attackAvoided).toBe(true)
    expect(result.state.players[0].avoidNextAttack).toBe(false)
  })

  it('rifle ammo is consumed on use', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      tools: ['rifle'],
      rifleAmmo: [3],
      pawnHexId: 'someHex',
      pawnInCamp: false,
    })
    state.creaturePositions['pterodactyl'] = 'someHex'

    const weapons: WeaponChoice[] = [{ type: 'rifle', rifleIndex: 0 }]
    const result = resolveCombat(state, 'pterodactyl', 0, weapons, 1, [6, 6])

    expect(result.state.players[0].rifleAmmo[0]).toBe(2)
  })

  it('rifle with 1 ammo left is removed after use', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      tools: ['rifle'],
      rifleAmmo: [1],
      pawnHexId: 'someHex',
      pawnInCamp: false,
    })
    state.creaturePositions['pterodactyl'] = 'someHex'

    const weapons: WeaponChoice[] = [{ type: 'rifle', rifleIndex: 0 }]
    const result = resolveCombat(state, 'pterodactyl', 0, weapons, 1, [6, 6])

    // Rifle should be removed since ammo is now 0
    expect(result.state.players[0].tools).not.toContain('rifle')
    expect(result.state.players[0].rifleAmmo).toHaveLength(0)
  })

  it('uses the Bamboo Brake Bow as one extra die exactly twice', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      pawnHexId: 'someHex',
      pawnInCamp: false,
      craftedBattleBonus: { sourceCardId: 'evt_28', remainingUses: 2 },
    })
    const bow: WeaponChoice[] = [{ type: 'craftedBow' }]

    const first = resolveCombat(state, 'pterodactyl', 0, bow, 4, [1, 6])
    expect(first.outcome).toBe('win')
    expect(first.state.players[0].craftedBattleBonus?.remainingUses).toBe(1)

    const second = resolveCombat(first.state, 'pterodactyl', 0, bow, 4, [1, 6])
    expect(second.state.players[0].craftedBattleBonus).toBeNull()
    expect(() => resolveCombat(second.state, 'pterodactyl', 0, bow, 4, [1, 6]))
      .toThrow('Invalid Bamboo Brake Bow')
  })

  it('enforces max 2 rifles per battle', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      tools: ['rifle', 'rifle', 'rifle'],
      rifleAmmo: [5, 5, 5],
      pawnHexId: 'someHex',
      pawnInCamp: false,
    })
    state.creaturePositions['pterodactyl'] = 'someHex'

    const weapons: WeaponChoice[] = [
      { type: 'rifle', rifleIndex: 0 },
      { type: 'rifle', rifleIndex: 1 },
      { type: 'rifle', rifleIndex: 2 },
    ]
    expect(() =>
      resolveCombat(state, 'pterodactyl', 0, weapons, 1, [6, 6, 6, 6]),
    ).toThrow(/at most two rifles/i)
  })

  it('requires exactly the dice declared before the battle roll', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      tools: ['rifle', 'rifle'],
      rifleAmmo: [5, 5],
      pawnHexId: 'someHex',
      pawnInCamp: false,
    })

    expect(() => resolveCombat(
      state,
      'pterodactyl',
      0,
      [{ type: 'rifle', rifleIndex: 0 }],
      1,
      [6, 6, 6],
    )).toThrow(/exactly 2 expedition dice/i)
  })
})

// ---------------------------------------------------------------------------
// Expedition vs Expedition Combat
// ---------------------------------------------------------------------------

describe('resolveExpeditionCombat', () => {
  it('allows the Bamboo Brake Bow in expedition combat and spends one use', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      craftedBattleBonus: { sourceCardId: 'evt_28', remainingUses: 2 },
    })

    const result = resolveExpeditionCombat(
      state,
      0,
      1,
      [{ type: 'craftedBow' }],
      [],
      [1, 6],
      [5],
    )

    expect(result.outcome).toBe('attackerWins')
    expect(result.attackerStrength).toBe(7)
    expect(result.state.players[0].craftedBattleBonus?.remainingUses).toBe(1)
  })

  it('attacker wins and takes item from defender', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      pawnHexId: 'someHex',
      pawnInCamp: false,
    })
    state = equipPlayer(state, 1, {
      pawnHexId: 'someHex',
      pawnInCamp: false,
      experienceCards: ['expCard1'],
    })

    // Attacker: die(6) = 6 vs Defender: die(1) = 1
    const result = resolveExpeditionCombat(state, 0, 1, [], [], [6], [1])
    const looted = takeExpeditionCombatLoot(result.state, 0, 1, {
      type: 'experienceCard',
    })

    expect(result.outcome).toBe('attackerWins')
    expect(result.attackerStrength).toBe(6)
    expect(result.defenderStrength).toBe(1)
    // Winner takes one item from loser
    expect(looted.players[0].experienceCards).toContain('expCard1')
    expect(looted.players[1].experienceCards).not.toContain('expCard1')
    // Loser returns to camp and loses next turn
    expect(result.state.players[1].pawnInCamp).toBe(true)
    expect(result.state.players[1].pawnHexId).toBe('camp')
    expect(result.state.players[1].lostTurn).toBe(true)
  })

  it('defender wins and takes item from attacker', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      pawnHexId: 'someHex',
      pawnInCamp: false,
      tools: ['binoculars'],
    })
    state = equipPlayer(state, 1, {
      pawnHexId: 'someHex',
      pawnInCamp: false,
    })

    // Attacker: die(1) = 1 vs Defender: die(6) = 6
    const result = resolveExpeditionCombat(state, 0, 1, [], [], [1], [6])
    const looted = takeExpeditionCombatLoot(result.state, 1, 0, {
      type: 'nonWeaponTool',
      itemId: 'binoculars',
    })

    expect(result.outcome).toBe('defenderWins')
    // Loser (attacker) returns to camp
    expect(result.state.players[0].pawnInCamp).toBe(true)
    expect(result.state.players[0].pawnHexId).toBe('camp')
    expect(result.state.players[0].lostTurn).toBe(true)
    // Winner takes a non-weapon tool
    expect(looted.players[1].tools).toContain('binoculars')
    expect(looted.players[0].tools).not.toContain('binoculars')
  })

  it('draw has no effect', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      pawnHexId: 'someHex',
      pawnInCamp: false,
      experienceCards: ['expCard1'],
    })
    state = equipPlayer(state, 1, {
      pawnHexId: 'someHex',
      pawnInCamp: false,
      experienceCards: ['expCard2'],
    })

    const result = resolveExpeditionCombat(state, 0, 1, [], [], [3], [3])

    expect(result.outcome).toBe('draw')
    // No items change hands
    expect(result.state.players[0].experienceCards).toEqual(['expCard1'])
    expect(result.state.players[1].experienceCards).toEqual(['expCard2'])
    // Nobody returns to camp
    expect(result.state.players[0].pawnInCamp).toBe(false)
    expect(result.state.players[1].pawnInCamp).toBe(false)
  })

  it('gas bomb cannot be used against expeditions', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      tools: ['gasBomb'],
      pawnHexId: 'someHex',
      pawnInCamp: false,
    })
    state = equipPlayer(state, 1, {
      pawnHexId: 'someHex',
      pawnInCamp: false,
    })

    const weapons: WeaponChoice[] = [{ type: 'gasBomb' }]

    expect(() =>
      resolveExpeditionCombat(state, 0, 1, weapons, [], [6], [1]),
    ).toThrow(/gas bomb/i)
  })

  it('honours an old standing evt_25 protection once, then clears it', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, { pawnHexId: 'rockyTract', pawnInCamp: false, protectedFromAttacksIn: ['rockyTract'] })

    const first = resolveCombat(state, 'tyrannosaurus', 0, [], 6, [1])
    expect(first.attackAvoided).toBe(true)
    expect(first.state.players[0].protectedFromAttacksIn).toEqual([])
    expect(resolveCombat(first.state, 'tyrannosaurus', 0, [], 6, [1]).outcome).toBe('lose')
  })

  it('offers only Experience Cards, non-weapon Tools, and declared escape Event Cards as loot', () => {
    let state = makeTestState()
    state = equipPlayer(state, 1, {
      experienceCards: ['exp_01'],
      eventCards: ['evt_06'],
      tools: ['camera', 'rifle', 'gasBomb'],
      escapeItems: ['rope', 'evt_21'],
    })

    expect(getExpeditionCombatLootOptions(state, 1)).toEqual([
      { type: 'experienceCard' },
      { type: 'nonWeaponTool', itemId: 'camera' },
      { type: 'escapeEventCard', itemId: 'evt_21' },
    ])
  })

  it('takes an Experience Card unseen, as the random source picks it', () => {
    let state = makeTestState()
    state = equipPlayer(state, 1, { experienceCards: ['exp_01', 'exp_02', 'exp_03'] })

    const looted = takeExpeditionCombatLoot(state, 0, 1, { type: 'experienceCard' }, () => 0.5)
    expect(looted.players[0].experienceCards).toEqual(['exp_02'])
    expect(looted.players[1].experienceCards).toEqual(['exp_01', 'exp_03'])
  })

  it('loots a combined marker whole (§2.61)', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, { tools: ['net'] })
    state = equipPlayer(state, 1, { tools: ['protectiveClothing', 'camera', 'hose'] })

    expect(getExpeditionCombatLootOptions(state, 1)).toEqual([
      { type: 'nonWeaponTool', itemId: 'protectiveClothing' },
      { type: 'nonWeaponTool', itemId: 'camera' },
    ])
    const looted = takeExpeditionCombatLoot(state, 0, 1, { type: 'nonWeaponTool', itemId: 'protectiveClothing' })
    expect(looted.players[0].tools).toEqual(['net', 'protectiveClothing', 'hose'])
    expect(looted.players[1].tools).toEqual(['camera'])
  })

  it('rejects hidden Event Cards and weapons as loot', () => {
    let state = makeTestState()
    state = equipPlayer(state, 1, {
      eventCards: ['evt_06'],
      tools: ['rifle'],
    })

    // No Experience Cards to take; an Event Card is never loot.
    expect(() => takeExpeditionCombatLoot(state, 0, 1, {
      type: 'experienceCard',
    })).toThrow(/illegal expedition combat loot/i)
    expect(() => takeExpeditionCombatLoot(state, 0, 1, {
      type: 'nonWeaponTool',
      itemId: 'rifle',
    })).toThrow(/illegal expedition combat loot/i)
  })
})

// ---------------------------------------------------------------------------
// Chase Track
// ---------------------------------------------------------------------------

describe('Chase Track', () => {
  describe('initializeChase', () => {
    it('places expedition at position 0', () => {
      let state = makeTestState()
      state = equipPlayer(state, 0, {
        pawnHexId: 'someHex',
        pawnInCamp: false,
      })
      state.creaturePositions['pterodactyl'] = 'someHex'

      const result = initializeChase(state, 0, 'pterodactyl')

      expect(result.chaseState).not.toBeNull()
      expect(result.chaseState!.expeditionPosition).toBe(0)
      expect(result.chaseState!.fleeingPlayerId).toBe(0)
      expect(result.chaseState!.pursuingCreatureId).toBe('pterodactyl')
    })

    it('creature starts behind based on speed — speed 3 creature at -3', () => {
      const state = makeTestState()
      state.creaturePositions['pterodactyl'] = 'someHex'

      const result = initializeChase(state, 0, 'pterodactyl')
      // Pterodactyl speed = 3, so creature at -3
      expect(result.chaseState!.creaturePosition).toBe(-3)
    })

    it('creature starts behind based on speed — speed 1 creature at -1', () => {
      const state = makeTestState()
      state.creaturePositions['tyrannosaurus'] = 'someHex'

      const result = initializeChase(state, 0, 'tyrannosaurus')
      // T-Rex speed = 1, so creature at -1
      expect(result.chaseState!.creaturePosition).toBe(-1)
    })

    it('creature starts behind based on speed — speed 2 creature at -2', () => {
      const state = makeTestState()
      state.creaturePositions['iguanodon'] = 'someHex'

      const result = initializeChase(state, 0, 'iguanodon')
      expect(result.chaseState!.creaturePosition).toBe(-2)
    })
  })

  describe('advanceChase', () => {
    it('expedition moves first, then creature', () => {
      const state = makeTestState()
      state.chaseState = {
        fleeingPlayerId: 0,
        pursuingCreatureId: 'tyrannosaurus',
        expeditionPosition: 0,
        creaturePosition: -1,
      }
      state.turnPhase = 'chase'

      // Expedition rolls 3, creature rolls 2
      const result = advanceChase(state, 3, 2)

      expect(result.chaseState!.expeditionPosition).toBe(3)
      expect(result.chaseState!.creaturePosition).toBe(1) // -1 + 2
    })

    it('creature catching expedition causes item loss', () => {
      let state = makeTestState()
      state = equipPlayer(state, 0, {
        tools: ['binoculars'],
      })
      state.chaseState = {
        fleeingPlayerId: 0,
        pursuingCreatureId: 'tyrannosaurus',
        expeditionPosition: 2,
        creaturePosition: 1,
      }
      state.turnPhase = 'chase'

      // Expedition rolls 1, creature rolls 5 => creature catches up
      // Expedition: 2+1=3, Creature: 1+5=6 (catches at 3)
      const result = advanceChase(state, 1, 5)

      // Should have lost a tool or experience card
      const player = result.players[0]
      const totalItems = player.tools.length + player.experienceCards.length
      expect(totalItems).toBeLessThan(1 + 0) // started with 1 tool, 0 cards
    })

    it('creature catching expedition when no items: lose 1 VP', () => {
      let state = makeTestState()
      state = equipPlayer(state, 0, {
        tools: [],
        experienceCards: [],
        victoryPoints: 3,
      })
      state.chaseState = {
        fleeingPlayerId: 0,
        pursuingCreatureId: 'tyrannosaurus',
        expeditionPosition: 2,
        creaturePosition: 1,
      }
      state.turnPhase = 'chase'

      const result = advanceChase(state, 1, 5)

      expect(result.players[0].victoryPoints).toBe(2)
    })

    it('VP cannot go below 0 from chase', () => {
      let state = makeTestState()
      state = equipPlayer(state, 0, {
        tools: [],
        experienceCards: [],
        victoryPoints: 0,
      })
      state.chaseState = {
        fleeingPlayerId: 0,
        pursuingCreatureId: 'tyrannosaurus',
        expeditionPosition: 2,
        creaturePosition: 1,
      }
      state.turnPhase = 'chase'

      const result = advanceChase(state, 1, 5)

      expect(result.players[0].victoryPoints).toBe(0)
    })

    it('chase ends when expedition reaches camp (position >= CHASE_TRACK_LENGTH)', () => {
      const state = makeTestState()
      state.chaseState = {
        fleeingPlayerId: 0,
        pursuingCreatureId: 'pterodactyl',
        expeditionPosition: 13,
        creaturePosition: 5,
      }
      state.turnPhase = 'chase'

      // Expedition rolls 4 => 13+4=17 >= 15
      const result = advanceChase(state, 4, 2)

      expect(result.chaseState).toBeNull()
      expect(result.players[0].pawnInCamp).toBe(true)
      expect(result.players[0].pawnHexId).toBe('camp')
      expect(result.turnPhase).not.toBe('chase')
    })

    it('dinosaur encounter space causes escape to camp', () => {
      const dinoEncounterPos = CHASE_SPECIAL_SPACES.dinosaurEncounter
      const state = makeTestState()
      state.chaseState = {
        fleeingPlayerId: 0,
        pursuingCreatureId: 'tyrannosaurus',
        expeditionPosition: dinoEncounterPos - 2,
        creaturePosition: dinoEncounterPos - 5,
      }
      state.turnPhase = 'chase'

      // Expedition rolls exactly enough to hit the dinosaur encounter
      const result = advanceChase(state, 2, 1)

      expect(result.chaseState).toBeNull()
      expect(result.players[0].pawnInCamp).toBe(true)
    })

    // Issue #50: rule 9.3 — the Dinosaur Encounter only fires on an exact landing.
    it('does not end the chase when the expedition passes through space 8', () => {
      const state = makeTestState()
      state.chaseState = {
        fleeingPlayerId: 0,
        pursuingCreatureId: 'tyrannosaurus',
        expeditionPosition: 6,
        creaturePosition: -1,
      }
      state.turnPhase = 'chase'

      // Roll 4 => 10 => rough terrain => 9. Passed through 8 without landing.
      const result = advanceChase(state, 4, 1)

      expect(result.chaseState).not.toBeNull()
      expect(result.chaseState!.expeditionPosition).toBe(9)
      expect(result.turnPhase).toBe('chase')
    })

    it('ends the chase on an exact landing on space 8', () => {
      const state = makeTestState()
      state.chaseState = {
        fleeingPlayerId: 0,
        pursuingCreatureId: 'tyrannosaurus',
        expeditionPosition: 6,
        creaturePosition: -1,
      }
      state.turnPhase = 'chase'

      const result = advanceChase(state, 2, 1) // 6 + 2 = 8 exactly

      expect(result.chaseState).toBeNull()
      expect(result.turnPhase).toBe('endTurn')
    })

    it('getChaseEndReason returns null when passing through space 8', () => {
      expect(getChaseEndReason(6, 4)).toBeNull() // 10 -> rough -> 9
    })

    it('getChaseEndReason returns dinosaurEncounter only on exact landing', () => {
      expect(getChaseEndReason(6, 2)).toBe('dinosaurEncounter')
    })

    it('shortcut space jumps expedition ahead 2 spaces', () => {
      const shortcutPos = CHASE_SPECIAL_SPACES.shortcut
      const state = makeTestState()
      state.chaseState = {
        fleeingPlayerId: 0,
        pursuingCreatureId: 'tyrannosaurus',
        expeditionPosition: shortcutPos - 1,
        creaturePosition: -1,
      }
      state.turnPhase = 'chase'

      // Expedition rolls 1 to land on shortcut
      const result = advanceChase(state, 1, 1)

      // Should be at shortcut + 2
      expect(result.chaseState!.expeditionPosition).toBe(shortcutPos + 2)
    })

    it('rough terrain moves expedition back 1 space', () => {
      const roughPos = CHASE_SPECIAL_SPACES.roughTerrain
      const state = makeTestState()
      state.chaseState = {
        fleeingPlayerId: 0,
        pursuingCreatureId: 'tyrannosaurus',
        expeditionPosition: roughPos - 1,
        creaturePosition: -1,
      }
      state.turnPhase = 'chase'

      // Expedition rolls 1 to land on rough terrain
      const result = advanceChase(state, 1, 1)

      expect(result.chaseState!.expeditionPosition).toBe(roughPos - 1)
    })
  })

  // Issue #51: chase-end cleanup cluster.
  describe('chase end cleanup (#51)', () => {
    function chaseToCamp(overrides: Partial<GameState> = {}) {
      const state = makeTestState(overrides)
      state.chaseState = {
        fleeingPlayerId: 0,
        pursuingCreatureId: 'tyrannosaurus',
        expeditionPosition: 13,
        creaturePosition: 5,
      }
      state.turnPhase = 'chase'
      return state
    }

    it('returns the pursuing creature off-board when its home is not visible', () => {
      const state = chaseToCamp()
      state.creaturePositions['tyrannosaurus'] = 'hex_1_0'

      const result = advanceChase(state, 3, 1) // 13 + 3 = 16 >= 15 -> camp

      expect(result.chaseState).toBeNull()
      expect(result.creaturePositions['tyrannosaurus']).toBe('')
    })

    it('returns the pursuing creature to its visible home landmark', () => {
      const state = chaseToCamp()
      state.chaseState!.pursuingCreatureId = 'indians'
      state.creaturePositions['indians'] = 'hex_1_0'

      const result = advanceChase(state, 3, 1)

      expect(result.creaturePositions['indians']).toBe('indianCaves')
    })

    it('sets lostTurn on the fleeing player at chase end', () => {
      const state = chaseToCamp()
      state.players[0].lostTurn = false

      const result = advanceChase(state, 3, 1)

      expect(result.players[0].lostTurn).toBe(true)
      expect(result.players[0].pawnHexId).toBe('camp')
    })

    it('exits the adventure and returns Experience Cards to the discard when the chase ends', () => {
      const state = chaseToCamp()
      state.players[0].currentAdventure = 'B'
      state.players[0].currentAdventureFrame = 6
      state.players[0].experienceCards = ['exp_01', 'exp_02']

      const result = advanceChase(state, 3, 1)

      expect(result.players[0].currentAdventure).toBeNull()
      expect(result.players[0].currentAdventureFrame).toBe(0)
      expect(result.players[0].experienceCards).toEqual([])
      expect(result.experienceDiscard).toEqual(expect.arrayContaining(['exp_01', 'exp_02']))
    })

    function caughtNextRoll(tools: string[], rifleAmmo: number[], experienceCards: string[] = []): GameState {
      const state = makeTestState()
      state.chaseState = {
        fleeingPlayerId: 0,
        pursuingCreatureId: 'tyrannosaurus',
        expeditionPosition: 2,
        creaturePosition: 1,
      }
      state.turnPhase = 'chase'
      state.players[0].tools = tools
      state.players[0].rifleAmmo = rifleAmmo
      state.players[0].experienceCards = experienceCards
      // Expedition 2 + 1 = 3; creature 1 + 5 = 6 catches it.
      return advanceChase(state, 1, 5)
    }

    it('waits for the owner to choose what to abandon (§9.2)', () => {
      const caught = caughtNextRoll(['rifle', 'machete'], [5], ['exp_01'])

      expect(caught.chaseState?.awaitingDrop).toBe(true)
      expect(caught.players[0].tools).toEqual(['rifle', 'machete'])
      expect(caught.players[0].experienceCards).toEqual(['exp_01'])
      expect(getChaseDropOptions(caught.players[0])).toEqual([
        { kind: 'tool', toolIndex: 0 },
        { kind: 'tool', toolIndex: 1 },
        { kind: 'experience', cardId: 'exp_01' },
      ])
      expect(caught.gameLog.at(-1)).toBe('Tyrannosaurus catches up — Alice must abandon a Tool or Experience Card.')
      expect(() => advanceChase(caught, 1, 1)).toThrow('Choose what to abandon')

      const dropped = abandonChaseItem(caught, { kind: 'tool', toolIndex: 1 })
      expect(dropped.players[0].tools).toEqual(['rifle'])
      expect(dropped.players[0].rifleAmmo).toEqual([5])
      expect(dropped.chaseState?.awaitingDrop).toBe(false)
      expect(dropped.gameLog.at(-1)).toBe('Tyrannosaurus catches up — Alice drops the Machete.')
      expect(() => advanceChase(dropped, 1, 1)).not.toThrow()
    })

    it('discards an abandoned Experience Card without naming it in the journal', () => {
      const caught = caughtNextRoll(['machete'], [], ['exp_01', 'exp_02'])
      const dropped = abandonChaseItem(caught, { kind: 'experience', cardId: 'exp_02' })

      expect(dropped.players[0].experienceCards).toEqual(['exp_01'])
      expect(dropped.experienceDiscard).toContain('exp_02')
      expect(dropped.gameLog.at(-1)).toBe('Tyrannosaurus catches up — Alice loses an Experience Card.')
    })

    it('drops a caught Rifle together with its ammunition', () => {
      const caught = caughtNextRoll(['rifle', 'rifle', 'machete'], [2, 5])
      const dropped = abandonChaseItem(caught, { kind: 'tool', toolIndex: 0 })

      expect(dropped.players[0].tools).toEqual(['rifle', 'machete'])
      expect(dropped.players[0].rifleAmmo).toEqual([5])
      expect(dropped.gameLog.at(-1)).toBe('Tyrannosaurus catches up — Alice drops the Rifle.')
    })

    it('leaves no phantom Rifle to fire after the last one is dropped', () => {
      const caught = caughtNextRoll(['rifle'], [5])
      expect(caught.chaseState?.awaitingDrop).toBeFalsy() // one option: dropped at once
      expect(caught.players[0].tools).toEqual([])
      expect(caught.players[0].rifleAmmo).toEqual([])

      expect(() => resolveCombat(
        { ...caught, chaseState: null },
        'pterodactyl',
        0,
        [{ type: 'rifle', rifleIndex: 0 }],
        1,
        [6, 6],
      )).toThrow('Invalid Rifle declaration')
    })

    it('offers and abandons a combined marker as one Tool (§2.61)', () => {
      const caught = caughtNextRoll(['foodStores', 'camera', 'flashlight'], [])
      expect(getChaseDropOptions(caught.players[0])).toEqual([
        { kind: 'tool', toolIndex: 0 },
        { kind: 'tool', toolIndex: 1 },
      ])

      const dropped = abandonChaseItem(caught, { kind: 'tool', toolIndex: 0 })
      expect(dropped.players[0].tools).toEqual(['camera'])
      expect(dropped.gameLog.at(-1)).toBe('Tyrannosaurus catches up — Alice drops the Food Stores & Flashlight.')
    })

    it('never abandons Escape items, and rejects items that are not options', () => {
      const escapeOnly = caughtNextRoll(['rope', 'tarpaulin'], [])
      expect(escapeOnly.players[0].tools).toEqual(['rope', 'tarpaulin'])
      expect(escapeOnly.chaseState?.awaitingDrop).toBeFalsy()

      const caught = caughtNextRoll(['rope', 'machete'], [], ['exp_01'])
      expect(() => abandonChaseItem(caught, { kind: 'tool', toolIndex: 0 })).toThrow('cannot be abandoned')
      expect(() => abandonChaseItem(caught, { kind: 'experience', cardId: 'exp_09' })).toThrow('cannot be abandoned')
      expect(() => abandonChaseItem(
        abandonChaseItem(caught, { kind: 'tool', toolIndex: 1 }),
        { kind: 'experience', cardId: 'exp_01' },
      )).toThrow('has not been caught')
    })

    it('discards a caught Experience Card instead of leaking it from the deck', () => {
      const state = makeTestState()
      state.chaseState = {
        fleeingPlayerId: 0,
        pursuingCreatureId: 'tyrannosaurus',
        expeditionPosition: 3,
        creaturePosition: 2,
      }
      state.turnPhase = 'chase'
      state.players[0].tools = []
      state.players[0].experienceCards = ['exp_01']

      // Expedition rolls 1 -> 4; creature rolls 3 -> 5 >= 4, so it catches up.
      const result = advanceChase(state, 1, 3)

      expect(result.players[0].experienceCards).toEqual([])
      expect(result.experienceDiscard).toContain('exp_01')
      expect(result.chaseState).not.toBeNull() // chase continues after a catch
    })
  })
})

// ---------------------------------------------------------------------------
// Ally usage tracking in combat
// ---------------------------------------------------------------------------

describe('Ally usage in combat', () => {
  it('removes an ally only after its third combat use', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      pawnHexId: 'indianCaves',
      pawnInCamp: false,
    })
    state.players[0].allies = ['indianAlly']
    state.players[0].allyUses.indianAlly = 3
    state.creaturePositions['pterodactyl'] = 'indianCaves'

    const first = resolveCombat(
      state,
      'pterodactyl',
      0,
      [{ type: 'ally', allyIndex: 0 }],
      1,
      [6, 6],
    )
    expect(first.state.players[0].allies).toContain('indianAlly')
    expect(first.state.players[0].allyUses.indianAlly).toBe(2)

    const second = resolveCombat(
      first.state, 'pterodactyl', 0, [{ type: 'ally', allyIndex: 0 }], 1, [6, 6],
    )
    expect(second.state.players[0].allies).toContain('indianAlly')
    expect(second.state.players[0].allyUses.indianAlly).toBe(1)

    const third = resolveCombat(
      second.state, 'pterodactyl', 0, [{ type: 'ally', allyIndex: 0 }], 1, [6, 6],
    )
    expect(third.state.players[0].allies).not.toContain('indianAlly')
    expect(third.state.players[0].allyUses.indianAlly).toBe(0)
  })

  it('spends a use only from the specified ally', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      pawnHexId: 'indianCaves',
      pawnInCamp: false,
    })
    state.players[0].allies = ['indianAlly', 'apemenAlly']
    state.players[0].allyUses = { indianAlly: 3, apemenAlly: 3 }
    state.creaturePositions['pterodactyl'] = 'indianCaves'

    const result = resolveCombat(
      state,
      'pterodactyl',
      0,
      [{ type: 'ally', allyIndex: 1 }],
      1,
      [6, 6],
    )
    expect(result.state.players[0].allies).toContain('indianAlly')
    expect(result.state.players[0].allies).toContain('apemenAlly')
    expect(result.state.players[0].allyUses.indianAlly).toBe(3)
    expect(result.state.players[0].allyUses.apemenAlly).toBe(2)
  })

  it('rejects selecting two Allies weapons in one battle', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, { pawnHexId: 'indianCaves', pawnInCamp: false })
    state.players[0].allies = ['indianAlly', 'apemenAlly']
    state.players[0].allyUses = { indianAlly: 3, apemenAlly: 3 }
    state.creaturePositions['pterodactyl'] = 'indianCaves'

    expect(() => resolveCombat(
      state, 'pterodactyl', 0,
      [{ type: 'ally', allyIndex: 0 }, { type: 'ally', allyIndex: 1 }],
      1, [6, 6, 6],
    )).toThrow(/at most one allies weapon/i)
  })
})

// ---------------------------------------------------------------------------
// Rifle ammo consumption (issue #53)
// ---------------------------------------------------------------------------

describe('Rifle ammo consumption', () => {
  it('spends a clip from every selected rifle even when an earlier one empties', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      pawnHexId: 'indianCaves',
      pawnInCamp: false,
      tools: ['rifle', 'rifle'],
      rifleAmmo: [1, 5],
    })
    state.creaturePositions['pterodactyl'] = 'indianCaves'

    const result = resolveCombat(
      state,
      'pterodactyl',
      0,
      [
        { type: 'rifle', rifleIndex: 0 },
        { type: 'rifle', rifleIndex: 1 },
      ],
      1,
      [6, 6, 6],
    )

    // First rifle (1 clip) empties and is removed; second rifle spends a clip (5 -> 4).
    expect(result.state.players[0].rifleAmmo).toEqual([4])
    expect(result.state.players[0].tools).toEqual(['rifle'])
  })
})
