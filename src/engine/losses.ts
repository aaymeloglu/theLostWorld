/**
 * Shared "loss" mechanics used by every path that strips a Tool, ammo, or VP.
 *
 * Centralising these keeps `player.tools` and the parallel `player.rifleAmmo`
 * array in sync (#64) and applies the rule 16.3 "lose a VP instead" fallback
 * uniformly (#63). Player-choice of *which* item is lost (rules 6.12/16.3) is a
 * UI concern (Phase 19); the engine removes a deterministic item for now.
 */

import type { GameState, PlayerState } from './gameState'
import { expandToolMarker, getToolLotAt, getToolMarkerName, TOOLS, type ToolId } from './tools'

export type ToolLossResult =
  /** `toolIds` is the whole lot lost; `label` names it for the journal. */
  | { kind: 'tool'; toolId: string; toolIds: string[]; label: string }
  | { kind: 'vp' }
  | { kind: 'none' }
  | { kind: 'killed' }

/**
 * Remove a Tool from a player. If `toolId` is given, that tool is removed;
 * otherwise the first tool is removed. A combined marker (Hose & Protective
 * Clothing, Food Stores & Flashlight) is one Tool, so both halves go together
 * (§2.61). Removing a Rifle also drops one entry from the parallel `rifleAmmo`
 * array so the two never desync (#64). If the tool is absent the player loses
 * a VP instead, or ignores the order if they have none (rule 16.3, #63).
 */
export function removeToolOrVP(
  player: PlayerState,
  toolId?: string,
  toolIndex?: number,
): ToolLossResult {
  const index = toolIndex !== undefined
    ? toolIndex
    : toolId !== undefined
      ? player.tools.indexOf(toolId)
      : (player.tools.length > 0 ? 0 : -1)

  const lot = index >= 0 ? getToolLotAt(player.tools, index) : undefined
  if (lot) {
    const toolId = player.tools[index]
    // Highest index first, so earlier indices and Rifle ordinals stay valid.
    for (const lotIndex of [...lot.indices].sort((a, b) => b - a)) {
      const rifleOrdinal = player.tools
        .slice(0, lotIndex)
        .filter((candidate) => candidate === 'rifle')
        .length
      const [removed] = player.tools.splice(lotIndex, 1)
      if (removed === 'rifle' && rifleOrdinal < player.rifleAmmo.length) {
        player.rifleAmmo.splice(rifleOrdinal, 1)
      }
    }
    return { kind: 'tool', toolId, toolIds: lot.toolIds, label: lot.label }
  }

  if (player.victoryPoints > 0) {
    player.victoryPoints -= 1
    return { kind: 'vp' }
  }
  return { kind: 'none' }
}

/**
 * Apply a Tool-loss instruction with the solitaire death rule. Callers should
 * use this state-aware form whenever the rules explicitly order a Tool loss.
 */
export function removeToolOrEndSolitaire(
  state: GameState,
  playerIndex: number,
  toolId?: string,
  toolIndex?: number,
): ToolLossResult {
  const player = state.players[playerIndex]
  if (state.solitaire && player.tools.length === 0) {
    state.gameOver = true
    state.winnerId = null
    state.gameOutcome = 'solitaireExpeditionKilled'
    state.gameLog.push(
      `${player.name} has no Tool to lose. The expedition is killed.`,
    )
    return { kind: 'killed' }
  }
  return removeToolOrVP(player, toolId, toolIndex)
}

/**
 * Spend up to `amount` rounds of ammunition, keeping tools/rifleAmmo in sync:
 * a rifle whose last clip is spent is removed from `tools`. Returns the number
 * of rounds actually spent.
 */
export function consumeAmmo(player: PlayerState, amount: number): number {
  let consumed = 0

  while (consumed < amount) {
    const rifleIndex = player.rifleAmmo.findIndex((ammo) => ammo > 0)
    if (rifleIndex === -1) break

    player.rifleAmmo[rifleIndex]--
    consumed++

    if (player.rifleAmmo[rifleIndex] <= 0) {
      player.rifleAmmo.splice(rifleIndex, 1)
      const rifleToolIndex = player.tools.indexOf('rifle')
      if (rifleToolIndex !== -1) {
        player.tools.splice(rifleToolIndex, 1)
      }
    }
  }

  return consumed
}

/**
 * Lose `amount` rounds of ammo; every round that cannot be spent costs a VP
 * instead, down to a minimum of 0 (rule 16.3, #63).
 */
export function loseAmmoOrVP(
  player: PlayerState,
  amount: number,
): { consumed: number; vpLost: number } {
  const consumed = consumeAmmo(player, amount)
  let vpLost = 0
  for (let i = consumed; i < amount && player.victoryPoints > 0; i++) {
    player.victoryPoints -= 1
    vpLost++
  }
  return { consumed, vpLost }
}

/**
 * Spend one clip from a specific Rifle. A Rifle whose last clip is spent is
 * discarded along with its counter (§8.51).
 */
export function consumeRifleClip(player: PlayerState, rifleIndex: number): void {
  if (rifleIndex < 0 || rifleIndex >= player.rifleAmmo.length || player.rifleAmmo[rifleIndex] <= 0) {
    throw new Error(`Player does not have rifle ammo slot ${rifleIndex}`)
  }
  player.rifleAmmo[rifleIndex]--
  if (player.rifleAmmo[rifleIndex] <= 0) {
    player.rifleAmmo.splice(rifleIndex, 1)
    const rifleToolIndex = player.tools.indexOf('rifle')
    if (rifleToolIndex !== -1) player.tools.splice(rifleToolIndex, 1)
  }
}

/**
 * Draw the top Tool marker from the face-down pile (Find a Tool square, and
 * Adventure frames that say "Draw/Find a Tool"). Returns the marker drawn, or
 * null if the pile is empty.
 */
export function drawToolFromPileInPlace(state: GameState, playerIndex: number): ToolId | null {
  const player = state.players[playerIndex]
  const toolId = state.toolPile.shift() as ToolId | undefined
  if (!toolId) return null
  player.tools.push(...expandToolMarker(toolId))
  if (toolId === 'rifle') player.rifleAmmo.push(5)
  const toolName = getToolMarkerName(toolId)
  state.gameLog.push(`${player.name} finds ${toolName}!`)
  state.cardNotification = {
    cardType: 'tool',
    playerIndex,
    cardId: toolId,
    name: toolName,
    description: TOOLS[toolId]?.category === 'weapon' ? 'Weapon' : 'Tool',
    immediate: false,
  }
  return toolId
}
