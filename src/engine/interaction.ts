import type { GameState } from './gameState'

/**
 * Return the player who owns the next decision. This differs from the turn
 * owner while another expedition defends, resolves an Event, chooses combat
 * loot, answers a trade offer, or flees on the Chase Track.
 */
export function getInteractionPlayerIndex(state: GameState): number {
  if (state.pendingAdventureResolution) {
    return state.pendingAdventureResolution.playerIndex
  }

  if (state.pendingEventResolution) {
    return state.pendingEventResolution.playerIndex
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
