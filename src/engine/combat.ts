/**
 * Combat system and Chase Track for Dinosaurs of the Lost World.
 *
 * Covers:
 * - Battle strength calculation (section 8.5)
 * - Creature combat (section 8.41)
 * - Expedition vs expedition combat (section 8.42)
 * - Chase Track for fleeing after lost battles (section 9)
 */

import type { Creature, CreatureId } from './creatures'
import { CREATURES } from './creatures'
import type { GameState, PlayerState } from './gameState'
import tileData from './tiles.json'
import { exitCurrentAdventureInPlace } from './adventureExit'
import { groupToolLots, spliceToolLot, TOOLS } from './tools'
import type { ChaseDropChoice, ExpeditionCombatLootChoice, WeaponChoice } from './combatTypes'
import { canUseAllyHere, consumeAllyUse } from './allies'
import { removeToolOrVP } from './losses'
import { canCreatureEnterHex } from './creatureMovement'

export type { ChaseDropChoice, ExpeditionCombatLootChoice, WeaponChoice } from './combatTypes'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CombatResult {
  state: GameState
  outcome: 'win' | 'lose' | 'draw' // from expedition's perspective
  creatureStrength: number
  expeditionStrength: number
  startChase: boolean
  attackAvoided: boolean
}

export interface ExpeditionCombatResult {
  state: GameState
  outcome: 'attackerWins' | 'defenderWins' | 'draw'
  attackerStrength: number
  defenderStrength: number
}

export function canDeclareExpeditionAttack(
  state: GameState,
  attackerIndex: number,
  defenderIndex: number,
): boolean {
  const attacker = state.players[attackerIndex]
  const defender = state.players[defenderIndex]
  return Boolean(
    attacker &&
    defender &&
    attackerIndex !== defenderIndex &&
    !state.hasDeclaredAttackThisTurn &&
    !attacker.capturedByApemen &&
    !attacker.pawnInCamp &&
    !defender.pawnInCamp &&
    attacker.pawnHexId !== 'camp' &&
    attacker.pawnHexId === defender.pawnHexId,
  )
}

// ---------------------------------------------------------------------------
// Chase Track constants
// ---------------------------------------------------------------------------

export const CHASE_TRACK_LENGTH = 15

export const CHASE_SPECIAL_SPACES = {
  shortcut: 5,
  dinosaurEncounter: 8,
  roughTerrain: 10,
} as const

// ---------------------------------------------------------------------------
// Creature home landmarks (for variable-strength creatures)
// ---------------------------------------------------------------------------

/**
 * Creature home landmarks that are PRINTED on the board (always visible). The
 * hex id equals the landmark name, and the creature starts there.
 */
const CREATURE_HOME_PRINTED_HEX: Record<string, string> = {
  indians: 'indianCaves',
  elasmosaurus: 'centralLake',
  dimetrodon: 'marsh',
  ankylosaurus: 'rockyTract',
}

/**
 * Creature home landmarks that are Unexplored Site TILES (e.g. Apetown). These
 * are only "home" once revealed, and the creature then lives on a real hex id
 * (`hex_q_r`), not the landmark name — derived here from the tile data.
 */
const CREATURE_HOME_TILE: Record<string, string> = Object.fromEntries(
  tileData.landmarks
    .filter((l): l is typeof l & { creatureId: string } => Boolean(l.creatureId))
    .map((l) => [l.creatureId, l.id]),
)

/**
 * Resolve the hex a creature currently calls home, or null if it has no visible
 * home (chart-only creatures, or a lair tile not yet revealed). Used both for
 * the home-strength bonus (#62) and for returning a creature after a chase (#51).
 */
export function getCreatureHomeHex(state: GameState, creatureId: string): string | null {
  const printedHex = CREATURE_HOME_PRINTED_HEX[creatureId]
  if (printedHex) return printedHex

  const tileId = CREATURE_HOME_TILE[creatureId]
  if (tileId) {
    for (const hexId of Object.keys(state.revealedHexes)) {
      if (state.revealedHexes[hexId] === tileId) return hexId
    }
  }
  return null
}

/**
 * Whether the given creature is currently standing on its home landmark.
 */
export function isCreatureAtHome(state: GameState, creatureId: string): boolean {
  const homeHex = getCreatureHomeHex(state, creatureId)
  return homeHex !== null && state.creaturePositions[creatureId] === homeHex
}

// ---------------------------------------------------------------------------
// Battle Strength Calculation
// ---------------------------------------------------------------------------

/**
 * Calculate a creature's total battle strength.
 *
 * @param creature   The creature data
 * @param dieRoll    The die roll for the creature
 * @param isHome     Whether the creature is fighting at its home landmark
 */
export function calculateCreatureStrength(
  creature: Creature,
  dieRoll: number,
  isHome = false,
): number {
  let base = creature.strength
  if (creature.variableStrength && creature.baseStrengths) {
    base = isHome ? creature.baseStrengths.home : creature.baseStrengths.normal
  }
  return base + dieRoll
}

/**
 * Calculate an expedition's total battle strength.
 *
 * @param player       The player state
 * @param dieRolls     Array of die rolls: first is expedition's own die, rest are for weapons/allies
 * @param weaponChoices Weapons/allies chosen for this battle
 */
export function calculateExpeditionStrength(
  player: PlayerState,
  dieRolls: number[],
  weaponChoices: WeaponChoice[],
): number {
  void player
  // Count valid weapon choices (max 2 rifles and 1 Allies weapon)
  let rifleCount = 0
  let allyCount = 0
  const validChoices: WeaponChoice[] = []

  for (const choice of weaponChoices) {
    if (choice.type === 'rifle') {
      if (rifleCount < 2) {
        rifleCount++
        validChoices.push(choice)
      }
      // else: skip, max 2 rifles
    } else if (choice.type === 'ally') {
      if (allyCount < 1) {
        allyCount++
        validChoices.push(choice)
      }
    } else {
      validChoices.push(choice)
    }
  }

  // Total dice used: 1 (expedition base) + validChoices.length
  const totalDice = 1 + validChoices.length
  let total = 0
  for (let i = 0; i < totalDice && i < dieRolls.length; i++) {
    total += dieRolls[i]
  }

  return total
}

/** Number of dice required for a weapon declaration (base die + legal weapons). */
export function getExpeditionCombatDiceCount(weaponChoices: WeaponChoice[]): number {
  let rifleCount = 0
  let allyCount = 0
  let weaponDice = 0
  for (const choice of weaponChoices) {
    if (choice.type === 'gasBomb') continue
    if (choice.type === 'rifle') {
      if (rifleCount >= 2) continue
      rifleCount++
    } else if (choice.type === 'ally') {
      if (allyCount >= 1) continue
      allyCount++
    }
    weaponDice++
  }
  return 1 + weaponDice
}

/** Reveal and record the creature's strength before the expedition picks weapons. */
export function revealCreatureStrength(state: GameState, dieRoll: number): GameState {
  if (dieRoll < 1 || dieRoll > 6) {
    throw new Error(`Creature die roll must be between 1 and 6, got ${dieRoll}`)
  }
  const attack = state.pendingCreatureAttack
  if (
    state.turnPhase !== 'combat' ||
    state.combatSubPhase !== 'creatureRoll' ||
    !attack
  ) {
    throw new Error('Creature combat is not awaiting a strength roll')
  }

  const next = structuredClone(state)
  const creature = CREATURES[attack.creatureId as CreatureId]
  if (!creature) {
    throw new Error(`Unknown attacking creature: ${attack.creatureId}`)
  }
  const isHome = isCreatureAtHome(next, attack.creatureId)
  const baseStrength = calculateCreatureStrength(creature, 0, isHome)
  const totalStrength = calculateCreatureStrength(creature, dieRoll, isHome)
  next.combatCreatureDieRoll = dieRoll
  next.combatSubPhase = 'weaponSelect'
  next.gameLog.push(
    `${creature.name} rolls ${dieRoll} (strength: ${baseStrength}${isHome ? ' at home' : ''} + ${dieRoll} = ${totalStrength}).`,
  )
  return next
}

// ---------------------------------------------------------------------------
// Creature Combat (section 8.41)
// ---------------------------------------------------------------------------

/**
 * Resolve combat between an expedition and a creature.
 *
 * `expeditionStrengthBonus` is added to the strength total, not to a die, so an
 * "Add" Experience Card can push a 5 past 6 without failing dice validation.
 */
export function resolveCombat(
  state: GameState,
  attackingCreatureId: string,
  defendingPlayerIndex: number,
  weaponChoices: WeaponChoice[],
  creatureDieRoll: number,
  expeditionDieRolls: number[],
  expeditionStrengthBonus = 0,
): CombatResult {
  const creature = CREATURES[attackingCreatureId as CreatureId]
  let newState = structuredClone(state)
  const player = newState.players[defendingPlayerIndex]

  assertValidCombatWeapons(player, weaponChoices, true)

  if (player.avoidNextAttack) {
    player.avoidNextAttack = false
    return {
      state: newState,
      outcome: 'draw',
      creatureStrength: 0,
      expeditionStrength: 0,
      startChase: false,
      attackAvoided: true,
    }
  }

  // Saves from before evt_25 became a one-attack response hold a standing
  // protection; honour it once, then clear it.
  if (player.protectedFromAttacksIn.includes(player.pawnHexId)) {
    player.protectedFromAttacksIn = player.protectedFromAttacksIn.filter((hexId) => hexId !== player.pawnHexId)
    return {
      state: newState,
      outcome: 'draw',
      creatureStrength: 0,
      expeditionStrength: 0,
      startChase: false,
      attackAvoided: true,
    }
  }

  // Check for gas bomb — auto-win
  const hasGasBomb = weaponChoices.some((w) => w.type === 'gasBomb')
  if (hasGasBomb) {
    // Remove gas bomb from inventory
    const gasBombIdx = player.tools.indexOf('gasBomb')
    if (gasBombIdx !== -1) {
      player.tools.splice(gasBombIdx, 1)
    }
    returnCreatureHome(newState, attackingCreatureId)

    return {
      state: newState,
      outcome: 'win',
      creatureStrength: 0,
      expeditionStrength: 0,
      startChase: false,
      attackAvoided: false,
    }
  }

  // Calculate strengths
  const isHome = isCreatureAtHome(state, attackingCreatureId)
  const creatureStrength = calculateCreatureStrength(creature, creatureDieRoll, isHome)
  assertValidCombatDice(expeditionDieRolls, weaponChoices)
  const expeditionStrength =
    calculateExpeditionStrength(player, expeditionDieRolls, weaponChoices) + expeditionStrengthBonus

  // Consume ammo/weapons
  consumeWeapons(player, weaponChoices)

  // Determine outcome
  let outcome: 'win' | 'lose' | 'draw'
  if (expeditionStrength > creatureStrength) {
    outcome = 'win'
  } else if (expeditionStrength < creatureStrength) {
    outcome = 'lose'
  } else {
    outcome = 'draw'
  }

  let startChase = false

  if (outcome === 'lose') {
    startChase = true
    player.lostTurn = true
    newState = initializeChase(newState, defendingPlayerIndex, attackingCreatureId)
  } else if (outcome === 'win') {
    // Rule 12.2(4): a defeated creature immediately returns to its visible
    // home Landmark, or leaves the board while that Landmark is still hidden.
    returnCreatureHome(newState, attackingCreatureId)
  }

  return {
    state: newState,
    outcome,
    creatureStrength,
    expeditionStrength,
    startChase,
    attackAvoided: false,
  }
}

// ---------------------------------------------------------------------------
// Expedition vs Expedition Combat (section 8.42)
// ---------------------------------------------------------------------------

/**
 * Resolve combat between two expeditions. Strength bonuses (from "Add"
 * Experience Cards) are added to each side's total, not to a die.
 */
export function resolveExpeditionCombat(
  state: GameState,
  attackerIndex: number,
  defenderIndex: number,
  attackerWeapons: WeaponChoice[],
  defenderWeapons: WeaponChoice[],
  attackerDice: number[],
  defenderDice: number[],
  attackerStrengthBonus = 0,
  defenderStrengthBonus = 0,
): ExpeditionCombatResult {
  const newState = structuredClone(state)
  const attacker = newState.players[attackerIndex]
  const defender = newState.players[defenderIndex]
  assertValidExpeditionWeapons(attacker, attackerWeapons)
  assertValidExpeditionWeapons(defender, defenderWeapons)
  assertValidCombatDice(attackerDice, attackerWeapons)
  assertValidCombatDice(defenderDice, defenderWeapons)

  const attackerStrength =
    calculateExpeditionStrength(attacker, attackerDice, attackerWeapons) + attackerStrengthBonus
  const defenderStrength =
    calculateExpeditionStrength(defender, defenderDice, defenderWeapons) + defenderStrengthBonus

  // Consume ammo
  consumeWeapons(attacker, attackerWeapons)
  consumeWeapons(defender, defenderWeapons)

  let outcome: 'attackerWins' | 'defenderWins' | 'draw'

  if (attackerStrength > defenderStrength) {
    outcome = 'attackerWins'
    applyExpeditionCombatLoss(defender)
  } else if (attackerStrength < defenderStrength) {
    outcome = 'defenderWins'
    applyExpeditionCombatLoss(attacker)
  } else {
    outcome = 'draw'
  }

  return {
    state: newState,
    outcome,
    attackerStrength,
    defenderStrength,
  }
}

function assertValidCombatDice(
  dieRolls: number[],
  weaponChoices: WeaponChoice[],
): void {
  const expected = getExpeditionCombatDiceCount(weaponChoices)
  if (dieRolls.length !== expected) {
    throw new Error(`Battle requires exactly ${expected} expedition ${expected === 1 ? 'die' : 'dice'}`)
  }
  if (dieRolls.some((roll) => !Number.isInteger(roll) || roll < 1 || roll > 6)) {
    throw new Error('Battle dice must be integers between 1 and 6')
  }
}

/**
 * §12.1 / §12.2 #2: a Creature summoned to fight an Expedition by an Adventure
 * Frame or Event Card is placed in the Expedition's hex. That is also what
 * decides home strength (§16.6): the Indians summoned to the Pinnacle fight at
 * their normal strength, and at full strength only in the Indian Caves. A
 * Creature that may not enter the hex (e.g. the Central Lake, §16.2) stays put.
 */
export function summonCreatureToBattle(state: GameState, creatureId: string, playerIndex: number): void {
  const hexId = state.players[playerIndex].pawnHexId
  if (hexId !== 'camp' && canCreatureEnterHex(creatureId, hexId)) {
    state.creaturePositions[creatureId] = hexId
  }
}

export function returnCreatureHome(state: GameState, creatureId: string): void {
  state.creaturePositions[creatureId] = getCreatureHomeHex(state, creatureId) ?? ''
}

export function assertValidExpeditionWeapons(
  player: PlayerState,
  weaponChoices: WeaponChoice[],
): void {
  assertValidCombatWeapons(player, weaponChoices, false)
}

function assertValidCombatWeapons(
  player: PlayerState,
  weaponChoices: WeaponChoice[],
  allowGasBomb: boolean,
): void {
  const rifleIndexes = new Set<number>()
  const allyIndexes = new Set<number>()
  let gasBombCount = 0
  let craftedBowCount = 0

  for (const choice of weaponChoices) {
    if (choice.type === 'gasBomb') {
      if (!allowGasBomb) {
        throw new Error('Gas Bomb cannot be used against expeditions')
      }
      gasBombCount++
      if (gasBombCount > 1 || !player.tools.includes('gasBomb')) {
        throw new Error('Invalid Gas Bomb declaration')
      }
      continue
    }
    if (choice.type === 'craftedBow') {
      craftedBowCount++
      if (craftedBowCount > 1 || !player.craftedBattleBonus) {
        throw new Error('Invalid Bamboo Brake Bow declaration')
      }
      continue
    }
    if (choice.type === 'rifle') {
      if (
        rifleIndexes.has(choice.rifleIndex) ||
        choice.rifleIndex < 0 ||
        (player.rifleAmmo[choice.rifleIndex] ?? 0) <= 0
      ) {
        throw new Error('Invalid Rifle declaration for expedition combat')
      }
      rifleIndexes.add(choice.rifleIndex)
      if (rifleIndexes.size > 2) {
        throw new Error('At most two Rifles may be used in expedition combat')
      }
    } else if (
      allyIndexes.has(choice.allyIndex) ||
      choice.allyIndex < 0 ||
      choice.allyIndex >= player.allies.length
    ) {
      throw new Error('Invalid Allies declaration for expedition combat')
    } else if (!canUseAllyHere(player, player.allies[choice.allyIndex])) {
      throw new Error('The Apemen Allies cannot fight in the Central Lake')
    } else {
      allyIndexes.add(choice.allyIndex)
      if (allyIndexes.size > 1) {
        throw new Error('At most one Allies weapon may be used in a battle')
      }
    }
  }
}

/**
 * Legal winner-selected loot under section 8.42. Saved black Event Cards stay
 * hidden and cannot be stolen; only already-declared escape Event Cards can.
 */
export function getExpeditionCombatLootOptions(
  state: GameState,
  loserIndex: number,
): ExpeditionCombatLootChoice[] {
  const loser = state.players[loserIndex]
  if (!loser) return []

  return [
    // One blind choice: the winner can't see which cards the loser holds.
    ...(loser.experienceCards.length > 0 ? [{ type: 'experienceCard' } as const] : []),
    // One option per Tool: a combined marker is looted whole (§2.61).
    ...groupToolLots(loser.tools)
      .filter((lot) => lot.toolIds.every((toolId) => TOOLS[toolId]?.category === 'tool'))
      .map((lot): ExpeditionCombatLootChoice => ({
        type: 'nonWeaponTool',
        itemId: lot.toolIds[0],
      })),
    ...loser.escapeItems
      .filter((itemId) => ['evt_21', 'evt_22', 'evt_23'].includes(itemId))
      .map((itemId): ExpeditionCombatLootChoice => ({
        type: 'escapeEventCard',
        itemId,
      })),
  ]
}

export function takeExpeditionCombatLoot(
  state: GameState,
  winnerIndex: number,
  loserIndex: number,
  choice: ExpeditionCombatLootChoice,
  random: () => number = Math.random,
): GameState {
  const newState = structuredClone(state)
  const winner = newState.players[winnerIndex]
  const loser = newState.players[loserIndex]
  if (!winner || !loser || winnerIndex === loserIndex) {
    throw new Error('Invalid expedition combat winner or loser')
  }

  const isLegal = getExpeditionCombatLootOptions(newState, loserIndex).some(
    (option) => option.type === choice.type &&
      (option.type === 'experienceCard' || option.itemId === (choice as { itemId: string }).itemId),
  )
  if (!isLegal) {
    throw new Error(`Illegal expedition combat loot: ${choice.type}${'itemId' in choice ? ` ${choice.itemId}` : ''}`)
  }

  if (choice.type === 'experienceCard') {
    const [cardId] = loser.experienceCards.splice(Math.floor(random() * loser.experienceCards.length), 1)
    winner.experienceCards.push(cardId)
    return newState
  }

  if (choice.type === 'nonWeaponTool') {
    const lotStart = groupToolLots(loser.tools)
      .find((lot) => lot.toolIds[0] === choice.itemId)!.anchorIndex
    winner.tools.push(...spliceToolLot(loser.tools, lotStart))
    return newState
  }

  loser.escapeItems.splice(loser.escapeItems.indexOf(choice.itemId), 1)
  winner.escapeItems.push(choice.itemId)
  return newState
}

/** Loser returns to Camp and loses their next turn. */
function applyExpeditionCombatLoss(loser: PlayerState): void {
  loser.pawnHexId = 'camp'
  loser.pawnInCamp = true
  loser.lostTurn = true
}

// ---------------------------------------------------------------------------
// Weapon Consumption
// ---------------------------------------------------------------------------

/**
 * Consume ammo/uses for weapons used in combat.
 * Max 2 rifles and 1 Allies weapon are enforced by declaration validation.
 */
function consumeWeapons(player: PlayerState, weaponChoices: WeaponChoice[]): void {
  // Collect the entries to consume by their *original* index first, then mutate
  // the arrays afterwards. Splicing while iterating by index shifts the indices
  // of later choices, which silently dropped a rifle clip / ally (issue #53).
  let rifleCount = 0
  const alliesToConsume = new Set<number>()

  for (const choice of weaponChoices) {
    if (choice.type === 'rifle') {
      if (rifleCount >= 2) continue // max 2 rifles per battle
      rifleCount++
      const idx = choice.rifleIndex
      if (idx >= 0 && idx < player.rifleAmmo.length) {
        player.rifleAmmo[idx]--
      }
    } else if (choice.type === 'gasBomb') {
      const idx = player.tools.indexOf('gasBomb')
      if (idx !== -1) {
        player.tools.splice(idx, 1)
      }
    } else if (choice.type === 'ally') {
      const idx = choice.allyIndex
      if (idx >= 0 && idx < player.allies.length) {
        alliesToConsume.add(idx)
      }
    } else if (choice.type === 'craftedBow') {
      const bonus = player.craftedBattleBonus
      if (bonus) {
        bonus.remainingUses--
        if (bonus.remainingUses <= 0) {
          player.craftedBattleBonus = null
        }
      }
    }
  }

  // Remove any rifle whose clips ran out, plus its matching tool entry. Walk
  // from the end so earlier indices stay valid as we splice.
  for (let idx = player.rifleAmmo.length - 1; idx >= 0; idx--) {
    if (player.rifleAmmo[idx] <= 0) {
      player.rifleAmmo.splice(idx, 1)
      const rifleToolIdx = player.tools.indexOf('rifle')
      if (rifleToolIdx !== -1) {
        player.tools.splice(rifleToolIdx, 1)
      }
    }
  }

  // Allies last for three battles. Walk backwards so expiring an entry cannot
  // change an index that has not yet been processed.
  for (const idx of [...alliesToConsume].sort((a, b) => b - a)) {
    consumeAllyUse(player, idx)
  }
}

// ---------------------------------------------------------------------------
// Chase Track (section 9)
// ---------------------------------------------------------------------------

/**
 * Initialize the chase track after an expedition loses a battle.
 */
export function initializeChase(
  state: GameState,
  fleeingPlayerIndex: number,
  pursuingCreatureId: string,
): GameState {
  const creature = CREATURES[pursuingCreatureId as CreatureId]
  const newState = structuredClone(state)

  newState.turnPhase = 'chase'
  newState.chaseState = {
    fleeingPlayerId: fleeingPlayerIndex,
    pursuingCreatureId,
    expeditionPosition: 0,
    creaturePosition: -creature.speed,
  }

  return newState
}

/**
 * Advance the chase by one round.
 *
 * Expedition moves first, then creature.
 * Special spaces are resolved after expedition movement.
 * If creature catches or passes expedition, expedition loses an item.
 * Chase ends when expedition reaches CHASE_TRACK_LENGTH or hits Dinosaur Encounter.
 */
export function advanceChase(
  state: GameState,
  expeditionDieRoll: number,
  creatureDieRoll: number,
): GameState {
  const newState = structuredClone(state)
  const chase = newState.chaseState!
  const player = newState.players[chase.fleeingPlayerId]
  if (chase.awaitingDrop) {
    throw new Error('Choose what to abandon before fleeing further')
  }

  // 1. Move expedition
  chase.expeditionPosition += expeditionDieRoll

  // 2. Check special spaces
  if (chase.expeditionPosition === CHASE_SPECIAL_SPACES.shortcut) {
    chase.expeditionPosition += 2
  } else if (chase.expeditionPosition === CHASE_SPECIAL_SPACES.roughTerrain) {
    chase.expeditionPosition -= 1
  }

  // 3. Dinosaur Encounter (space 8): rule 9.3 — the Expedition must END its move
  //    on the space to be affected. Passing through has no effect (#50).
  if (chase.expeditionPosition === CHASE_SPECIAL_SPACES.dinosaurEncounter) {
    endChase(newState, chase.fleeingPlayerId)
    return newState
  }

  // 4. Check if expedition reached camp
  if (chase.expeditionPosition >= CHASE_TRACK_LENGTH) {
    endChase(newState, chase.fleeingPlayerId)
    return newState
  }

  // 5. Move creature
  chase.creaturePosition += creatureDieRoll

  // 6. Check if creature caught expedition
  if (chase.creaturePosition >= chase.expeditionPosition) {
    chase.creaturePosition = chase.expeditionPosition

    // Rule 9.2: the caught Expedition abandons one Tool or Experience Card (never
    // an Event Card or Escape item) of the owner's choice; with neither, it
    // forfeits 1 VP. With more than one option the chase waits for the choice.
    const creatureName = CREATURES[chase.pursuingCreatureId as CreatureId]?.name ?? 'The creature'
    const options = getChaseDropOptions(player)

    if (options.length === 0) {
      player.victoryPoints = Math.max(0, player.victoryPoints - 1)
      newState.gameLog.push(`${creatureName} catches up — ${player.name} loses 1 VP.`)
    } else if (options.length === 1) {
      dropChaseItem(newState, chase.fleeingPlayerId, options[0], creatureName)
    } else {
      chase.awaitingDrop = true
      newState.gameLog.push(`${creatureName} catches up — ${player.name} must abandon a Tool or Experience Card.`)
    }
  }

  return newState
}

/** The Tools and Experience Cards a caught expedition may abandon (§9.2). */
export function getChaseDropOptions(player: PlayerState): ChaseDropChoice[] {
  return [
    // One option per Tool: a combined marker is abandoned whole (§2.61). Rope
    // and Tarpaulin serve as Escape items, which are never abandoned.
    ...groupToolLots(player.tools).flatMap((lot): ChaseDropChoice[] =>
      lot.toolIds.some((toolId) => toolId === 'rope' || toolId === 'tarpaulin')
        ? []
        : [{ kind: 'tool', toolIndex: lot.anchorIndex }]),
    ...player.experienceCards.map((cardId): ChaseDropChoice => ({ kind: 'experience', cardId })),
  ]
}

/** The owner of a caught expedition picks what to abandon; the chase then continues. */
export function abandonChaseItem(state: GameState, choice: ChaseDropChoice): GameState {
  const chase = state.chaseState
  if (!chase?.awaitingDrop) {
    throw new Error('The expedition has not been caught')
  }
  const player = state.players[chase.fleeingPlayerId]
  const isOption = getChaseDropOptions(player).some((option) =>
    option.kind === choice.kind &&
    (option.kind === 'tool'
      ? option.toolIndex === (choice as { toolIndex: number }).toolIndex
      : option.cardId === (choice as { cardId: string }).cardId))
  if (!isOption) {
    throw new Error('That item cannot be abandoned')
  }

  const newState = structuredClone(state)
  newState.chaseState!.awaitingDrop = false
  const creatureName = CREATURES[chase.pursuingCreatureId as CreatureId]?.name ?? 'The creature'
  dropChaseItem(newState, chase.fleeingPlayerId, choice, creatureName)
  return newState
}

function dropChaseItem(
  state: GameState,
  playerIndex: number,
  choice: ChaseDropChoice,
  creatureName: string,
): void {
  const player = state.players[playerIndex]
  if (choice.kind === 'tool') {
    // Through the shared loss helper so a dropped Rifle takes its ammunition with it.
    const lost = removeToolOrVP(player, undefined, choice.toolIndex)
    const lostName = lost.kind === 'tool' ? lost.label : 'a Tool'
    state.gameLog.push(`${creatureName} catches up — ${player.name} drops the ${lostName}.`)
  } else {
    // Discarded, not destroyed, so the deck is conserved through reshuffles (#51).
    player.experienceCards.splice(player.experienceCards.indexOf(choice.cardId), 1)
    state.experienceDiscard.push(choice.cardId)
    // Experience Cards are hidden: the journal only says one was lost.
    state.gameLog.push(`${creatureName} catches up — ${player.name} loses an Experience Card.`)
  }
}

/**
 * Determine the reason a chase ended for a given roll, without mutating state.
 * Returns null if the chase would not end on this roll.
 *
 * Mirrors the position-update logic in advanceChase so the UI can describe
 * the outcome after chaseState has been cleared.
 */
export function getChaseEndReason(
  prevExpeditionPosition: number,
  expeditionDieRoll: number,
): 'dinosaurEncounter' | 'camp' | null {
  let pos = prevExpeditionPosition + expeditionDieRoll
  if (pos === CHASE_SPECIAL_SPACES.shortcut) {
    pos += 2
  } else if (pos === CHASE_SPECIAL_SPACES.roughTerrain) {
    pos -= 1
  }

  // Rule 9.3 (#50): only an exact landing on space 8 ends the chase here.
  if (pos === CHASE_SPECIAL_SPACES.dinosaurEncounter) {
    return 'dinosaurEncounter'
  }
  if (pos >= CHASE_TRACK_LENGTH) {
    return 'camp'
  }
  return null
}

/**
 * End the chase: expedition returns to Camp and loses its next turn (rule 9 EXIT
 * / 16.4). The pursuing creature returns home (rule 12.2#4 / 9.4), and a chase
 * that began inside an Adventure exits it, returning Experience Cards (rule 14.3).
 */
function endChase(state: GameState, playerIndex: number): void {
  const player = state.players[playerIndex]
  // Return the pursuing creature to its home Landmark if visible, else off-board.
  const chase = state.chaseState
  if (chase) {
    returnCreatureHome(state, chase.pursuingCreatureId)
  }

  // A chase that began inside an Adventure exits it now (rules 7.3, 14.3):
  // return all Experience Cards to the discard pile and clear adventure state.
  exitCurrentAdventureInPlace(state, playerIndex)

  player.pawnHexId = 'camp'
  player.pawnInCamp = true
  player.lostTurn = true // rule 9 EXIT / 16.4: loses its next turn
  state.chaseState = null
  // The fleeing expedition's turn is over, but when it was attacked on someone
  // else's turn (Move a Creature) that player carries on where they left off.
  const resume = state.combatResumePhase
  state.combatResumePhase = null
  state.turnPhase = playerIndex !== state.currentPlayerIndex && resume ? resume : 'endTurn'
  state.gameLog.push(
    `${player.name}'s expedition escapes to Camp and will lose its next turn.`,
  )
}
