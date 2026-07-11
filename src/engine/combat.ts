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

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type WeaponChoice =
  | { type: 'rifle'; rifleIndex: number }
  | { type: 'gasBomb' }
  | { type: 'ally'; allyIndex: number }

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
  // Count valid weapon choices (max 2 rifles)
  let rifleCount = 0
  const validChoices: WeaponChoice[] = []

  for (const choice of weaponChoices) {
    if (choice.type === 'rifle') {
      if (rifleCount < 2) {
        rifleCount++
        validChoices.push(choice)
      }
      // else: skip, max 2 rifles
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

// ---------------------------------------------------------------------------
// Creature Combat (section 8.41)
// ---------------------------------------------------------------------------

/**
 * Resolve combat between an expedition and a creature.
 */
export function resolveCombat(
  state: GameState,
  attackingCreatureId: string,
  defendingPlayerIndex: number,
  weaponChoices: WeaponChoice[],
  creatureDieRoll: number,
  expeditionDieRolls: number[],
): CombatResult {
  const creature = CREATURES[attackingCreatureId as CreatureId]
  let newState = structuredClone(state)
  const player = newState.players[defendingPlayerIndex]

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

  if (
    player.protectedFromAttacksIn.includes(player.pawnHexId)
  ) {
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
  const expeditionStrength = calculateExpeditionStrength(player, expeditionDieRolls, weaponChoices)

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
 * Resolve combat between two expeditions.
 */
export function resolveExpeditionCombat(
  state: GameState,
  attackerIndex: number,
  defenderIndex: number,
  attackerWeapons: WeaponChoice[],
  defenderWeapons: WeaponChoice[],
  attackerDice: number[],
  defenderDice: number[],
): ExpeditionCombatResult {
  // Gas bombs cannot be used against expeditions
  if (attackerWeapons.some((w) => w.type === 'gasBomb')) {
    throw new Error('Gas Bomb cannot be used against expeditions')
  }
  if (defenderWeapons.some((w) => w.type === 'gasBomb')) {
    throw new Error('Gas Bomb cannot be used against expeditions')
  }

  const newState = structuredClone(state)
  const attacker = newState.players[attackerIndex]
  const defender = newState.players[defenderIndex]

  const attackerStrength = calculateExpeditionStrength(attacker, attackerDice, attackerWeapons)
  const defenderStrength = calculateExpeditionStrength(defender, defenderDice, defenderWeapons)

  // Consume ammo
  consumeWeapons(attacker, attackerWeapons)
  consumeWeapons(defender, defenderWeapons)

  let outcome: 'attackerWins' | 'defenderWins' | 'draw'

  if (attackerStrength > defenderStrength) {
    outcome = 'attackerWins'
    applyExpeditionCombatLoss(attacker, defender)
  } else if (attackerStrength < defenderStrength) {
    outcome = 'defenderWins'
    applyExpeditionCombatLoss(defender, attacker)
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

/**
 * Apply the effects of losing expedition combat:
 * - Winner takes one item (experience card, non-weapon tool, or event card)
 * - Loser returns to camp and loses next turn
 */
function applyExpeditionCombatLoss(winner: PlayerState, loser: PlayerState): void {
  // Auto-take first available item: experience card > non-weapon tool > event card
  let taken = false

  if (!taken && loser.experienceCards.length > 0) {
    const card = loser.experienceCards.shift()!
    winner.experienceCards.push(card)
    taken = true
  }

  if (!taken) {
    // Non-weapon tools
    const toolIdx = loser.tools.findIndex((t) => t !== 'rifle' && t !== 'gasBomb')
    if (toolIdx !== -1) {
      const tool = loser.tools.splice(toolIdx, 1)[0]
      winner.tools.push(tool)
      taken = true
    }
  }

  if (!taken && loser.eventCards.length > 0) {
    const card = loser.eventCards.shift()!
    winner.eventCards.push(card)
    taken = true
  }

  // Loser returns to camp and loses next turn
  loser.pawnHexId = 'camp'
  loser.pawnInCamp = true
  loser.lostTurn = true
}

// ---------------------------------------------------------------------------
// Weapon Consumption
// ---------------------------------------------------------------------------

/**
 * Consume ammo/uses for weapons used in combat.
 * Max 2 rifles enforced here as well.
 */
function consumeWeapons(player: PlayerState, weaponChoices: WeaponChoice[]): void {
  // Collect the entries to consume by their *original* index first, then mutate
  // the arrays afterwards. Splicing while iterating by index shifts the indices
  // of later choices, which silently dropped a rifle clip / ally (issue #53).
  let rifleCount = 0
  const alliesToRemove = new Set<number>()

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
        alliesToRemove.add(idx)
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

  // Remove consumed allies from highest index down for the same reason.
  for (const idx of [...alliesToRemove].sort((a, b) => b - a)) {
    player.allies.splice(idx, 1)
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
    endChase(newState, player)
    return newState
  }

  // 4. Check if expedition reached camp
  if (chase.expeditionPosition >= CHASE_TRACK_LENGTH) {
    endChase(newState, player)
    return newState
  }

  // 5. Move creature
  chase.creaturePosition += creatureDieRoll

  // 6. Check if creature caught expedition
  if (chase.creaturePosition >= chase.expeditionPosition) {
    chase.creaturePosition = chase.expeditionPosition

    // Rule 9.2: the caught Expedition abandons one Tool or Experience Card (never
    // an Event Card or Escape item); with neither, it forfeits 1 VP. Log every
    // outcome and send caught Experience Cards to the discard pile so the deck is
    // conserved through reshuffles (#51).
    const creatureName = CREATURES[chase.pursuingCreatureId as CreatureId]?.name ?? 'The creature'
    const loseableToolIdx = player.tools.findIndex(
      (t) => t !== 'rope' && t !== 'tarpaulin', // not escape items
    )

    if (loseableToolIdx !== -1) {
      const lost = player.tools.splice(loseableToolIdx, 1)[0]
      newState.gameLog.push(`${creatureName} catches up — ${player.name} drops ${lost}.`)
    } else if (player.experienceCards.length > 0) {
      const lost = player.experienceCards.shift()!
      newState.experienceDiscard.push(lost)
      newState.gameLog.push(`${creatureName} catches up — ${player.name} loses an Experience Card.`)
    } else {
      // No loseable items — lose 1 VP (min 0)
      player.victoryPoints = Math.max(0, player.victoryPoints - 1)
      newState.gameLog.push(`${creatureName} catches up — ${player.name} loses 1 VP.`)
    }
  }

  return newState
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
function endChase(state: GameState, player: PlayerState): void {
  // Return the pursuing creature to its home Landmark if visible, else off-board.
  const chase = state.chaseState
  if (chase) {
    const homeHex = getCreatureHomeHex(state, chase.pursuingCreatureId)
    state.creaturePositions[chase.pursuingCreatureId] = homeHex ?? ''
  }

  // A chase that began inside an Adventure exits it now (rules 7.3, 14.3):
  // return all Experience Cards to the discard pile and clear adventure state.
  if (player.currentAdventure) {
    state.experienceDiscard.push(...player.experienceCards)
    player.experienceCards = []
    player.currentAdventure = null
    player.currentAdventureFrame = 0
  }

  player.pawnHexId = 'camp'
  player.pawnInCamp = true
  player.lostTurn = true // rule 9 EXIT / 16.4: loses its next turn
  state.chaseState = null
  state.turnPhase = 'endTurn'
  state.gameLog.push(
    `${player.name}'s expedition escapes to Camp and will lose its next turn.`,
  )
}
