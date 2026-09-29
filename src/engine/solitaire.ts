/**
 * Solitaire variant rules for Dinosaurs of the Lost World (section 17).
 *
 * Covers:
 * - Creature Chart movement after each Movement Track roll
 * - Solitaire defeat condition (turn limit)
 * - Volcano destruction (Event Card + dice roll)
 * - Solitaire rule changes (tool loss, turn loss, creature movement)
 */

import type { GameState } from './gameState'
import type { CreatureId } from './creatures'
import { getCreatureByDiceRoll, CREATURES } from './creatures'
import { HEX_MAP, getHex, getNeighbors, getHexesByLandmarkId, hexDistance } from './hexMap'
import { canCreatureEnterHex } from './creatureMovement'
import { rollSingleDie } from './dice'
import type { RandomSource } from './utils'

// ---------------------------------------------------------------------------
// Creature Chart: dice roll -> creature mapping
// ---------------------------------------------------------------------------

/**
 * Look up which creature moves based on the Movement Track dice roll.
 * - 2-9: specific creature
 * - 10: Indians or Apemen (player/AI chooses)
 * - 11-12: no creature moves
 *
 * Returns the creature ID, 'choose' for roll 10, or null for 11-12.
 */
export function creatureChartLookup(
  diceRoll: number,
): CreatureId | 'choose' | null {
  if (diceRoll >= 11) return null
  if (diceRoll === 10) return 'choose'
  return getCreatureByDiceRoll(diceRoll)
}

// ---------------------------------------------------------------------------
// Hex direction from die roll
// ---------------------------------------------------------------------------

/**
 * The 6 hex directions mapped to die values 1-6.
 * These correspond to the AXIAL_DIRECTIONS in hexMap.ts.
 */
const AXIAL_DIRECTIONS = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
] as const

const HEX_ID_BY_COORD = new Map(
  Object.values(HEX_MAP).map((hex) => [`${hex.coord.q},${hex.coord.r}`, hex.id]),
)

/**
 * Get the neighbor hex in a specific direction (die roll 1-6).
 * Returns null if the neighbor doesn't exist (edge of map).
 */
export function getHexInDirection(hexId: string, directionDie: number): string | null {
  const hex = getHex(hexId)
  const direction = AXIAL_DIRECTIONS[directionDie - 1]
  if (!hex || !direction) return null
  return HEX_ID_BY_COORD.get(
    `${hex.coord.q + direction.q},${hex.coord.r + direction.r}`,
  ) ?? null
}

/**
 * One step of §17.4 movement: go one hex in the current direction; if that hex
 * is off the board or can't be entered, turn one hexside to the right until a
 * step is possible. Returns the new hex and the (possibly turned) direction, or
 * null if every direction is blocked.
 */
export function stepWithRightTurns(
  fromHex: string,
  directionIndex: number,
  canEnter: (hexId: string) => boolean,
): { hexId: string; directionIndex: number } | null {
  let direction = directionIndex
  for (let rightTurns = 0; rightTurns < AXIAL_DIRECTIONS.length; rightTurns++) {
    const candidate = getHexInDirection(fromHex, direction + 1)
    if (candidate && canEnter(candidate)) return { hexId: candidate, directionIndex: direction }
    // AXIAL_DIRECTIONS runs counter-clockwise; a right turn is one index back.
    direction = (direction + AXIAL_DIRECTIONS.length - 1) % AXIAL_DIRECTIONS.length
  }
  return null
}

/** Rule 16.7: an existing alliance forces the other group to move on a 10. */
export function getForcedCreatureChoice(
  state: GameState,
): 'indians' | 'apemen' | null {
  const player = state.players[state.currentPlayerIndex]
  const alliedToIndians = player.allies.includes('indianAlly')
  const alliedToApemen = player.allies.includes('apemenAlly')
  if (alliedToIndians && !alliedToApemen) return 'apemen'
  if (alliedToApemen && !alliedToIndians) return 'indians'
  return null
}

function startCreatureAttack(
  state: GameState,
  creatureId: CreatureId,
): void {
  const playerIndex = state.currentPlayerIndex
  state.pendingCreatureAttack = { creatureId, playerIndex }
  state.combatResumePhase = 'resolveTrackAction'
  state.combatSubPhase = 'creatureRoll'
  state.combatCreatureDieRoll = null
  state.lastCombatResult = null
  state.turnPhase = 'combat'
  state.gameLog.push(`${CREATURES[creatureId].name} attacks!`)
}

function reconstructPath(parent: Map<string, string>, destination: string): string[] {
  const path = [destination]
  let current = destination
  while (parent.has(current)) {
    current = parent.get(current)!
    path.push(current)
  }
  return path.reverse()
}

/**
 * Find a creature-only path toward the expedition. Unexplored sites and other
 * creatures never block this search; only Camp and species-specific lake rules do.
 * If the expedition's hex cannot be entered, return a path to the closest legal hex.
 */
function getCreaturePathTowardPlayer(
  creatureId: CreatureId,
  fromHexId: string,
  playerHexId: string,
): string[] {
  const queue = [fromHexId]
  const visited = new Set([fromHexId])
  const parent = new Map<string, string>()
  let closestHex = fromHexId
  let closestDistance = hexDistance(fromHexId, playerHexId)

  while (queue.length > 0) {
    const current = queue.shift()!
    if (current === playerHexId) return reconstructPath(parent, current)

    for (const neighbor of getNeighbors(current)) {
      if (visited.has(neighbor) || !canCreatureEnterHex(creatureId, neighbor)) continue
      visited.add(neighbor)
      parent.set(neighbor, current)
      queue.push(neighbor)

      const distance = hexDistance(neighbor, playerHexId)
      if (distance >= 0 && (closestDistance < 0 || distance < closestDistance)) {
        closestHex = neighbor
        closestDistance = distance
      }
    }
  }

  return reconstructPath(parent, closestHex)
}

// ---------------------------------------------------------------------------
// Solitaire Creature Movement
// ---------------------------------------------------------------------------

/**
 * Apply solitaire creature movement after the player moves on the Movement Track.
 *
 * Uses the SAME dice roll from the Movement Track to look up which creature moves.
 * Then rolls for direction and distance. If creature enters player's hex, it attacks.
 *
 * @param state Current game state
 * @param movementTrackDiceRoll Sum of the 2d6 rolled for Movement Track
 * @param onMoveCreatureSquare True if player landed on a "Move a Creature" square
 * @param directionDie Optional pre-rolled direction die (1-6), for testing
 * @param distanceDie Optional pre-rolled distance die (1-6), for testing
 * @param creatureChoice Optional choice for roll 10 ('indians' | 'apemen'), for AI
 * @param random Injectable source for direction/distance rolls
 */
export function applySolitaireCreatureMovement(
  state: GameState,
  movementTrackDiceRoll: number,
  onMoveCreatureSquare = false,
  directionDie?: number,
  distanceDie?: number,
  creatureChoice?: 'indians' | 'apemen',
  random: RandomSource = Math.random,
): GameState {
  const next = structuredClone(state)

  // Look up creature from chart
  const chartResult = creatureChartLookup(movementTrackDiceRoll)
  if (chartResult === null) {
    // 11-12: no creature moves
    return next
  }

  let creatureId: CreatureId
  if (chartResult === 'choose') {
    creatureId = getForcedCreatureChoice(next) ?? creatureChoice ?? 'indians'
  } else {
    creatureId = chartResult
  }

  // If creature is not on board, place it at Watering Place
  const wateringPlace = getHexesByLandmarkId('wateringPlace')
  if (!next.creaturePositions[creatureId] || next.creaturePositions[creatureId] === '') {
    next.creaturePositions[creatureId] = wateringPlace.id
    next.gameLog.push(`${CREATURES[creatureId].name} placed at Watering Place.`)
    return next
  }

  const currentHex = next.creaturePositions[creatureId]

  const playerHex = next.players[next.currentPlayerIndex].pawnHexId
  if (currentHex === playerHex) {
    startCreatureAttack(next, creatureId)
    return next
  }

  // Roll for direction and distance
  const dDir = directionDie ?? rollSingleDie(random)
  const dDist = distanceDie ?? rollSingleDie(random)

  if (onMoveCreatureSquare) {
    // EXCEPTION (section 17.3): on "Move a Creature" squares, creature moves
    // directly toward the player instead of random direction
    const path = getCreaturePathTowardPlayer(creatureId, currentHex, playerHex)
    if (path.length > 1) {
      // Move up to dDist hexes along the path toward the player
      const stepsToTake = Math.min(dDist, path.length - 1)
      const targetHex = path[stepsToTake]
      next.creaturePositions[creatureId] = targetHex
      next.gameLog.push(
        `${CREATURES[creatureId].name} moves ${stepsToTake} hex(es) toward player.`,
      )

      // Check if creature enters player's hex
      if (targetHex === playerHex) {
        startCreatureAttack(next, creatureId)
      }
    }
  } else {
    // Normal movement: random direction, then move dDist hexes
    let currentPos = currentHex
    let directionIndex = dDir - 1
    for (let step = 0; step < dDist; step++) {
      const moved = stepWithRightTurns(
        currentPos,
        directionIndex,
        (hexId) => canCreatureEnterHex(creatureId, hexId),
      )
      if (!moved) break
      directionIndex = moved.directionIndex
      currentPos = moved.hexId

      // Check if creature enters player's hex
      if (currentPos === playerHex) {
        next.creaturePositions[creatureId] = currentPos
        startCreatureAttack(next, creatureId)
        return next
      }
    }
    next.creaturePositions[creatureId] = currentPos
    next.gameLog.push(
      `${CREATURES[creatureId].name} moves to ${currentPos}.`,
    )
  }

  return next
}

// ---------------------------------------------------------------------------
// Solitaire Defeat Condition
// ---------------------------------------------------------------------------

/**
 * Check if the solitaire game has been lost due to exceeding the turn limit.
 * Default max turns is 40.
 */
export function checkSolitaireDefeat(state: GameState): boolean {
  return state.turnNumber > state.maxTurns
}

// ---------------------------------------------------------------------------
// Volcano Destruction
// ---------------------------------------------------------------------------

/**
 * Check if the volcano destroys the Lost World.
 * This occurs when the Volcano Event Card has been drawn (volcanoActive is true)
 * AND the dice roll is 11 or 12.
 */
export function checkVolcanoDestruction(
  state: GameState,
  diceRoll: number,
): boolean {
  return state.volcanoActive && (diceRoll === 11 || diceRoll === 12)
}

// ---------------------------------------------------------------------------
// Solitaire Rule Changes (section 17.3)
// ---------------------------------------------------------------------------

/**
 * Rule change 1: If ordered to lose a Tool and you don't have one,
 * the expedition is killed — game over.
 *
 * Returns true if the expedition is killed (has no tools to lose).
 */
export function checkToolLossKillsSolitaire(state: GameState): boolean {
  if (!state.solitaire) return false
  const player = state.players[state.currentPlayerIndex]
  return player.tools.length === 0
}

/**
 * Rule change 2: If ordered to lose a turn, must record passage of a turn
 * (decrement remaining turns effectively by incrementing turnNumber).
 *
 * Returns updated state with turnNumber incremented to reflect the lost turn.
 */
export function applySolitaireTurnLoss(state: GameState): GameState {
  if (!state.solitaire) return state
  const next = structuredClone(state)
  next.turnNumber++
  next.gameLog.push('Turn lost — turn counter advanced (solitaire rule).')
  return next
}
