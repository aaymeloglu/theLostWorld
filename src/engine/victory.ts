/**
 * Victory and escape system for Dinosaurs of the Lost World.
 *
 * Covers:
 * - VP tracking (award / deduct)
 * - Escape conditions for the three escape Adventures (section 13)
 */

import type { GameState, PlayerState } from './gameState'

// ---------------------------------------------------------------------------
// VP Tracking
// ---------------------------------------------------------------------------

/**
 * Get the current VP for a player.
 */
export function getPlayerVP(state: GameState, playerIndex: number): number {
  return state.players[playerIndex].victoryPoints
}

/**
 * Award VP to a player and log the reason.
 */
export function awardVP(
  state: GameState,
  playerIndex: number,
  amount: number,
  reason: string,
): GameState {
  const newState = structuredClone(state)
  const player = newState.players[playerIndex]
  player.victoryPoints += amount
  newState.gameLog.push(`${player.name} gains ${amount} VP (${reason}).`)
  return newState
}

/**
 * Deduct VP from a player (minimum 0) and log the reason.
 */
export function deductVP(
  state: GameState,
  playerIndex: number,
  amount: number,
  reason: string,
): GameState {
  const newState = structuredClone(state)
  const player = newState.players[playerIndex]
  player.victoryPoints = Math.max(0, player.victoryPoints - amount)
  newState.gameLog.push(`${player.name} loses ${amount} VP (${reason}).`)
  return newState
}

// ---------------------------------------------------------------------------
// Escape Conditions
// ---------------------------------------------------------------------------

export type EscapeAdventureId = 'D' | 'F' | 'I'

interface EscapeRequirement {
  landmarkName: string
  itemIds: readonly [string, string]
}

/** Each escape Adventure accepts either its discovered item or declared Event Card. */
export const ESCAPE_REQUIREMENTS: Record<EscapeAdventureId, EscapeRequirement> = {
  D: { landmarkName: 'Geyser', itemIds: ['tarpaulin', 'evt_23'] },
  F: { landmarkName: 'Indian Caves', itemIds: ['lostMap', 'evt_22'] },
  I: { landmarkName: 'Pinnacle', itemIds: ['rope', 'evt_21'] },
}

export function isEscapeAdventure(adventureId: string): adventureId is EscapeAdventureId {
  return adventureId in ESCAPE_REQUIREMENTS
}

/**
 * Check the victory requirements at an escape Adventure's final frame.
 * Players may begin the Adventure below 25 VP; only their score here matters.
 */
export function canEscapeFromAdventure(
  player: PlayerState,
  adventureId: EscapeAdventureId,
): boolean {
  const requirement = ESCAPE_REQUIREMENTS[adventureId]
  return player.victoryPoints >= 25 && requirement.itemIds.some((itemId) =>
    player.escapeItems.includes(itemId),
  )
}
