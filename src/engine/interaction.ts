import type { GameState } from './gameState'

/**
 * Return the player who owns the next decision. This differs from the turn
 * owner while another expedition defends, resolves an Event, chooses combat
 * loot, answers a trade offer, or flees on the Chase Track.
 */
export function getInteractionPlayerIndex(state: GameState): number {
  if (state.pendingToolLoss) {
    return state.pendingToolLoss.playerIndex
  }

  if (state.pendingAdventureResolution) {
    return state.pendingAdventureResolution.playerIndex
  }

  if (state.pendingEventResolution) {
    const resolution = state.pendingEventResolution
    // Lost! (evt_30): the player on the right moves the expedition.
    if (resolution.kind === 'forcedExpeditionMovement' && resolution.chooserIndex !== undefined) {
      return resolution.chooserIndex
    }
    return resolution.playerIndex
  }

  if (state.pendingTrade) {
    return state.pendingTrade.partnerIndex
  }

  if (state.pendingExpeditionCombat) {
    const combat = state.pendingExpeditionCombat
    if (combat.subPhase === 'attackerWeapons') return combat.attackerIndex
    if (combat.subPhase === 'defenderWeapons') return combat.defenderIndex
    if (combat.subPhase === 'loot' && combat.result?.winnerIndex != null) {
      return combat.result.winnerIndex
    }
  }

  if (state.pendingCreatureAttack && state.turnPhase === 'combat') {
    return state.pendingCreatureAttack.playerIndex
  }

  if (state.chaseState && state.turnPhase === 'chase') {
    return state.chaseState.fleeingPlayerId
  }

  return state.currentPlayerIndex
}
