/**
 * How an AI Expedition answers a §11 trade offer. AIs never propose trades
 * (just as they never declare expedition attacks); they only respond. RandomAI
 * uses this deterministic rule; JevAI asks Jev and falls back to it.
 */

import type { GameState } from '../engine/gameState'
import { getExperienceCard } from '../engine/cards'
import { validateTradeAcceptance, type PendingTrade } from '../engine/trading'

const VALUE = { victoryPoint: 2, escapeItem: 5, tool: 1, experienceCard: 1 } as const

export type TradeResponse =
  | { accept: true; experienceCardIds: string[] }
  | { accept: false }

function sideValue(
  tools: number,
  escapeItems: number,
  experienceCards: number,
  victoryPoints: number,
): number {
  return tools * VALUE.tool +
    escapeItems * VALUE.escapeItem +
    experienceCards * VALUE.experienceCard +
    victoryPoints * VALUE.victoryPoint
}

export function chooseTradeResponse(state: GameState, trade: PendingTrade): TradeResponse {
  const partner = state.players[trade.partnerIndex]
  const { give, request } = trade

  const escapeItemsAfter =
    partner.escapeItems.length - request.escapeItems.length + give.escapeItems.length
  if (partner.escapeItems.length > 0 && escapeItemsAfter === 0) {
    return { accept: false }
  }

  // Tool indices name lots, so a combined marker counts once, as the rules do.
  const received = sideValue(
    give.toolIndices.length,
    give.escapeItems.length,
    give.experienceCardIds.length,
    give.victoryPoints,
  )
  const given = sideValue(
    request.toolIndices.length,
    request.escapeItems.length,
    request.experienceCardCount,
    request.victoryPoints,
  )
  if (received < given) return { accept: false }

  const experienceCardIds = chooseCardsToHandOver(state, trade)
  if (validateTradeAcceptance(state, trade, experienceCardIds)) {
    return { accept: false }
  }
  return { accept: true, experienceCardIds }
}

/** The partner's requested Experience Cards, lowest movement value first. */
export function chooseCardsToHandOver(state: GameState, trade: PendingTrade): string[] {
  return [...state.players[trade.partnerIndex].experienceCards]
    .sort((a, b) => getExperienceCard(a).movementValue - getExperienceCard(b).movementValue)
    .slice(0, trade.request.experienceCardCount)
}
