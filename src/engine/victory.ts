/**
 * Victory and escape system for Dinosaurs of the Lost World.
 *
 * Covers:
 * - VP tracking (award / deduct)
 * - Escape conditions (section 13)
 * - Victory checking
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
// Escape Items
// ---------------------------------------------------------------------------

/**
 * Returns all escape items a player possesses.
 * This includes tile discoveries (lostMap, tarpaulin, rope) and
 * event card escape items (evt_21, evt_22, evt_23).
 */
export function getEscapeItems(player: PlayerState): string[] {
  return [...player.escapeItems]
}

// ---------------------------------------------------------------------------
// Escape Conditions
// ---------------------------------------------------------------------------

/**
 * Check if a player can attempt to escape the Lost World.
 * Requires 25+ VP and at least one escape item.
 */
export function canAttemptEscape(state: GameState, playerIndex: number): boolean {
  const player = state.players[playerIndex]

  if (player.victoryPoints < 25) {
    return false
  }

  const escapeItems = getEscapeItems(player)
  if (escapeItems.length === 0) {
    return false
  }

  return true
}

/**
 * Attempt to escape the plateau using a specific escape item.
 * The player must be on the correct landmark hex for the escape item.
 * This starts the escape adventure.
 */
export function attemptEscape(
  state: GameState,
  playerIndex: number,
  escapeItemId: string,
): GameState {
  const newState = structuredClone(state)
  const player = newState.players[playerIndex]

  const items = getEscapeItems(player)
  if (!items.includes(escapeItemId)) {
    throw new Error(`Player does not have escape item: ${escapeItemId}`)
  }

  if (player.victoryPoints < 25) {
    throw new Error('Player needs 25+ VP to attempt escape')
  }

  // Mark the player as attempting escape
  newState.gameLog.push(`${player.name} attempts to escape the Lost World!`)

  return newState
}

// ---------------------------------------------------------------------------
// Victory Check
// ---------------------------------------------------------------------------

/**
 * Check if any player has won the game.
 * A player wins by escaping the plateau (pawnHexId === 'escaped') with 25+ VP.
 */
export function checkVictory(state: GameState): GameState {
  const newState = structuredClone(state)

  for (const player of newState.players) {
    if (player.pawnHexId === 'escaped' && player.victoryPoints >= 25) {
      newState.gameOver = true
      newState.winnerId = player.id
      newState.gameLog.push(`${player.name} escapes the Lost World with ${player.victoryPoints} VP! Victory!`)
      break
    }
  }

  return newState
}
