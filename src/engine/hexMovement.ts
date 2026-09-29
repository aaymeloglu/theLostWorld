/**
 * Hex movement validation for the inner Lost World plateau.
 *
 * Implements BFS-based movement with blocking rules:
 * - Unexplored (face-down) tiles: can enter but cannot pass through
 * - Creature hexes: can enter but cannot pass through
 * - Revealed hazard hexes: can enter but cannot pass through
 * - Central Lake: requires 'canoe' tool to enter
 * - Lakeshore hexes: freely accessible
 */

import type { GameState } from './gameState'
import { getHex, getNeighbors } from './hexMap'
import { stepWithRightTurns } from './solitaire'

// ─── Helpers ────────────────────────────────────────────────────────

/**
 * Returns hex IDs that still have face-down (unexplored) tiles.
 * A hex is unexplored if it is in unexploredTileAssignments but NOT in revealedHexes.
 */
export function getHexesWithUnexploredTiles(state: GameState): string[] {
  return Object.keys(state.unexploredTileAssignments).filter(
    (hexId) => !(hexId in state.revealedHexes),
  )
}

/**
 * Returns a map of hexId -> creatureIds for all hexes with creatures on the board.
 * Creatures with empty string position (off-board) are excluded.
 */
export function getHexesWithCreatures(state: GameState): Record<string, string[]> {
  const result: Record<string, string[]> = {}
  for (const [creatureId, hexId] of Object.entries(state.creaturePositions)) {
    if (!hexId) continue // off-board
    if (!result[hexId]) {
      result[hexId] = []
    }
    result[hexId].push(creatureId)
  }
  return result
}

// ─── Movement validation ────────────────────────────────────────────

/** Apply persistent Lost Compass penalties without turning a zero move into one. */
export function getEffectivePlateauMovementAllowance(
  state: GameState,
  playerIndex: number,
  printedAllowance: number,
): number {
  if (printedAllowance <= 0) return 0
  const penalty = Math.max(0, state.players[playerIndex]?.plateauMovementPenalty ?? 0)
  return Math.max(1, printedAllowance - penalty)
}

/**
 * Checks whether a hex blocks passage (can be entered but not passed through).
 */
function isBlockingHex(hexId: string, unexploredSet: Set<string>, creatureHexes: Set<string>): boolean {
  return unexploredSet.has(hexId) || creatureHexes.has(hexId)
}

/** Revealed hazards remain stop-on-entry hexes so their entry effect resolves. */
function getRevealedHazardHexes(state: GameState): Set<string> {
  return new Set(
    Object.entries(state.revealedHexes)
      .filter(([, tileId]) => tileId.startsWith('hazard-'))
      .map(([hexId]) => hexId),
  )
}

/**
 * Checks whether a hex can be entered at all.
 * Central Lake requires the player to have a canoe.
 */
function canEnterHex(hexId: string, hasCanoe: boolean): boolean {
  const hex = getHex(hexId)
  if (!hex) return false
  if (hex.landmarkId === 'centralLake' && !hasCanoe) return false
  return true
}

/**
 * Returns all hex IDs the player's pawn can reach within `movementAllowance` steps.
 * Always includes the current position (move 0 hexes).
 *
 * Uses BFS. Movement stops at hexes with unexplored tiles, creatures, or revealed hazards
 * (can enter but cannot continue past them).
 */
export function getValidHexMoves(
  state: GameState,
  playerIndex: number,
  movementAllowance: number,
): string[] {
  const player = state.players[playerIndex]
  const startHex = player.pawnHexId
  const hasCanoe = player.tools.includes('canoe')

  const unexploredSet = new Set(getHexesWithUnexploredTiles(state))
  const creatureHexes = new Set(Object.keys(getHexesWithCreatures(state)))
  const revealedHazardHexes = getRevealedHazardHexes(state)
  // evt_24 Out of Water: "you may not ... enter an Unexplored Site until you
  // end a turn in such a water hex."
  const mayEnterUnexplored = !player.mustEndTurnInWater

  // BFS
  const visited = new Set<string>([startHex])
  // Queue entries: [hexId, stepsUsed]
  const queue: [string, number][] = [[startHex, 0]]

  while (queue.length > 0) {
    const [currentHex, steps] = queue.shift()!

    // If we're at max depth, don't explore further
    if (steps >= movementAllowance) continue

    // If this hex blocks passage (unexplored tile or creature) and it's not the start,
    // we cannot continue past it
    if (
      currentHex !== startHex &&
      (isBlockingHex(currentHex, unexploredSet, creatureHexes) ||
        revealedHazardHexes.has(currentHex))
    ) {
      continue
    }

    for (const neighbor of getNeighbors(currentHex)) {
      if (visited.has(neighbor)) continue
      if (!canEnterHex(neighbor, hasCanoe)) continue
      if (!mayEnterUnexplored && unexploredSet.has(neighbor)) continue

      visited.add(neighbor)
      queue.push([neighbor, steps + 1])
    }
  }

  return Array.from(visited)
}

/**
 * Quick check if a specific hex is reachable within the given movement allowance.
 */
export function isHexReachable(
  state: GameState,
  playerIndex: number,
  targetHex: string,
  movementAllowance: number,
): boolean {
  const validMoves = getValidHexMoves(state, playerIndex, movementAllowance)
  return validMoves.includes(targetHex)
}

/**
 * Returns a valid shortest path between two hexes, or null if unreachable.
 * Respects the same movement constraints (unexplored tiles, creatures, and hazards block passage;
 * Central Lake requires canoe).
 *
 * The `state` is used to determine blocking conditions. The caller is responsible
 * for providing tools context (the state should reflect the current player's tools
 * if canoe access matters — for pathfinding we check all players' tools against
 * the state's player 0 by default, but the path itself is state-aware).
 */
export function getHexPath(
  fromHex: string,
  toHex: string,
  state: GameState,
): string[] | null {
  if (fromHex === toHex) return [fromHex]

  // Determine canoe access: check if any player at fromHex has canoe
  // For general pathfinding, we check player 0's tools (caller should set up state)
  const hasCanoe = state.players.some((p) => p.tools.includes('canoe'))

  const unexploredSet = new Set(getHexesWithUnexploredTiles(state))
  const creatureHexes = new Set(Object.keys(getHexesWithCreatures(state)))
  const revealedHazardHexes = getRevealedHazardHexes(state)

  // BFS with parent pointer map (avoids O(n²) array copies)
  const visited = new Set<string>([fromHex])
  const parent = new Map<string, string>()
  const queue: string[] = [fromHex]

  while (queue.length > 0) {
    const currentHex = queue.shift()!

    // If current hex blocks passage (and is not the start), cannot continue
    if (
      currentHex !== fromHex &&
      (isBlockingHex(currentHex, unexploredSet, creatureHexes) ||
        revealedHazardHexes.has(currentHex))
    ) {
      continue
    }

    for (const neighbor of getNeighbors(currentHex)) {
      if (visited.has(neighbor)) continue
      if (!canEnterHex(neighbor, hasCanoe)) continue

      visited.add(neighbor)
      parent.set(neighbor, currentHex)

      if (neighbor === toHex) {
        // Reconstruct path from parent pointers
        const path: string[] = [neighbor]
        let node = neighbor
        while (parent.has(node)) {
          node = parent.get(node)!
          path.push(node)
        }
        return path.reverse()
      }

      queue.push(neighbor)
    }
  }

  return null // unreachable
}

/**
 * Where an expedition may be moved by exactly `distance` hexes when it is
 * Lost! (evt_30): every hex whose shortest legal path is exactly `distance`,
 * plus any nearer hex where movement must stop on entry (an Unexplored Site,
 * a Creature, or a revealed hazard). Entry rules are the normal ones, so
 * Central Lake still needs a Canoe. If nothing qualifies (hemmed in by the
 * plateau edge), the farthest reachable hexes are used; failing that, the
 * expedition stays where it is.
 */
export function getForcedMoveDestinations(
  state: GameState,
  playerIndex: number,
  distance: number,
): string[] {
  const player = state.players[playerIndex]
  const startHex = player.pawnHexId
  const hasCanoe = player.tools.includes('canoe')
  const unexploredSet = new Set(getHexesWithUnexploredTiles(state))
  const creatureHexes = new Set(Object.keys(getHexesWithCreatures(state)))
  const revealedHazardHexes = getRevealedHazardHexes(state)
  const stopsHere = (hexId: string) =>
    isBlockingHex(hexId, unexploredSet, creatureHexes) || revealedHazardHexes.has(hexId)

  const steps = new Map<string, number>([[startHex, 0]])
  const queue = [startHex]
  while (queue.length > 0) {
    const hexId = queue.shift()!
    const used = steps.get(hexId)!
    if (used >= distance || (hexId !== startHex && stopsHere(hexId))) continue
    for (const neighbor of getNeighbors(hexId)) {
      if (steps.has(neighbor) || !canEnterHex(neighbor, hasCanoe)) continue
      steps.set(neighbor, used + 1)
      queue.push(neighbor)
    }
  }

  const reached = [...steps].filter(([hexId]) => hexId !== startHex)
  const destinations = reached
    .filter(([hexId, used]) => used === distance || stopsHere(hexId))
    .map(([hexId]) => hexId)
  if (destinations.length > 0) return destinations
  const farthest = Math.max(0, ...reached.map(([, used]) => used))
  const fallback = reached.filter(([, used]) => used === farthest).map(([hexId]) => hexId)
  return fallback.length > 0 ? fallback : [startHex]
}

/**
 * Solitaire Lost! (evt_30, §17.4): the expedition walks `distance` hexes in the
 * rolled direction, turning right past the plateau edge, the Camp, and the
 * Central Lake as a Creature would, and stopping early where movement must
 * stop on entry.
 */
export function getSolitaireForcedMoveDestination(
  state: GameState,
  playerIndex: number,
  directionDie: number,
  distance: number,
): string {
  const unexploredSet = new Set(getHexesWithUnexploredTiles(state))
  const creatureHexes = new Set(Object.keys(getHexesWithCreatures(state)))
  const revealedHazardHexes = getRevealedHazardHexes(state)
  const canEnter = (hexId: string) => {
    const landmarkId = getHex(hexId)?.landmarkId
    return landmarkId !== 'camp' && landmarkId !== 'centralLake'
  }

  let position = state.players[playerIndex].pawnHexId
  let directionIndex = directionDie - 1
  for (let step = 0; step < distance; step++) {
    const moved = stepWithRightTurns(position, directionIndex, canEnter)
    if (!moved) break
    position = moved.hexId
    directionIndex = moved.directionIndex
    if (isBlockingHex(position, unexploredSet, creatureHexes) || revealedHazardHexes.has(position)) break
  }
  return position
}

/** The hexes a pending Lost! (evt_30) move may end on. */
export function getLostDestinations(state: GameState): string[] {
  const resolution = state.pendingEventResolution
  if (resolution?.kind !== 'forcedExpeditionMovement' || resolution.distance === undefined) return []
  return state.solitaire && resolution.directionDie !== undefined
    ? [getSolitaireForcedMoveDestination(state, resolution.playerIndex, resolution.directionDie, resolution.distance)]
    : getForcedMoveDestinations(state, resolution.playerIndex, resolution.distance)
}
