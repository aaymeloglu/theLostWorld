import type { GameState } from '../engine/gameState'
import type { Hex } from '../engine/hexMap'
import { getTileById } from '../engine/tiles'

// A star identifies the site even after a player completes its adventure.
// Only look at the hidden assignment during a peek at that particular hex.
export function getVisibleSite(
  hex: Hex,
  state: GameState,
  peekedHexId?: string | null,
) {
  const tileId =
    hex.id === peekedHexId
      ? state.unexploredTileAssignments[hex.id]
      : state.revealedHexes[hex.id]
  const tile = tileId ? getTileById(tileId) : undefined
  return { tile, chart: hex.adventureChartId ?? tile?.adventureChartId }
}

// Both renderers use the same five-point star with room for a chart letter.
export const STAR_POINTS = [
  [50, 0],
  [65, 30],
  [100, 36],
  [75, 61],
  [81, 97],
  [50, 80],
  [19, 97],
  [25, 61],
  [0, 36],
  [35, 30],
] as const
