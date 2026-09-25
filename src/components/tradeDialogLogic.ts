/** Pure helpers for building a §11 trade offer in TradeDialog. */

import type { PlayerState } from '../engine/gameState'
import { getToolLots, type TradeOffer } from '../engine/trading'

export function createEmptyOffer(partnerIndex: number): TradeOffer {
  return {
    partnerIndex,
    give: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardIds: [] },
    request: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardCount: 0 },
  }
}

/** Add `item` if absent, otherwise remove it. */
export function toggleItem<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((entry) => entry !== item) : [...list, item]
}

/** Move a stepper value by `delta`, kept within 0..max. */
export function stepAmount(value: number, delta: number, max: number): number {
  return Math.min(Math.max(value + delta, 0), Math.max(max, 0))
}

export interface TradeToolOption {
  anchorIndex: number
  label: string
}

/** One option per tradeable Tool lot; rifles show their remaining ammunition. */
export function getTradeToolOptions(player: PlayerState): TradeToolOption[] {
  return getToolLots(player).map((lot) => {
    if (lot.toolIds[0] !== 'rifle') return { anchorIndex: lot.anchorIndex, label: lot.label }
    const ordinal = player.tools.slice(0, lot.anchorIndex).filter((id) => id === 'rifle').length
    const ammo = player.rifleAmmo[ordinal] ?? 0
    return { anchorIndex: lot.anchorIndex, label: `${lot.label} (${ammo} ammo)` }
  })
}
