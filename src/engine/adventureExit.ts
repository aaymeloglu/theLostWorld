import type { GameState } from './gameState'

/**
 * Exit a player's current Adventure and return every Experience Card they
 * hold, as required whenever an Adventure is exited or completed (rule 14.3).
 *
 * Mutates the supplied state so it can be shared by the Adventure, Event Card,
 * and combat state machines without cloning the state a second time.
 */
export function exitCurrentAdventureInPlace(
  state: GameState,
  playerIndex: number,
): boolean {
  const player = state.players[playerIndex]
  if (!player.currentAdventure) return false

  state.experienceDiscard.push(...player.experienceCards)
  player.experienceCards = []
  player.currentAdventure = null
  player.currentAdventureFrame = 0
  player.adventureMoveRequirement = null
  state.pendingAdventureResolution = null
  return true
}
