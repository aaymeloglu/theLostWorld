/**
 * Unexplored Site tile definitions for the 30 face-down hex tiles
 * placed on the Lost World plateau at game start.
 *
 * Tile data is defined in tiles.json and transformed here into typed objects.
 */

import type { CreatureId } from './creatures'
import tileData from './tiles.json'

export type TileType = 'landmark' | 'hazard' | 'discovery' | 'nothingHere' | 'shortcut'

export interface UnexploredTile {
  id: string
  type: TileType
  name: string
  hasRedStar: boolean
  creatureId?: CreatureId
  vpOnDiscovery: number
  hazardEffect?: 'loseTurn' | 'loseTool' | 'loseTurnAndTool'
  discoveryItems?: string[]
  adventureChartId?: string
}

const landmarkTiles: UnexploredTile[] = tileData.landmarks.map((l) => ({
  id: l.id,
  type: 'landmark' as const,
  name: l.name,
  hasRedStar: true,
  creatureId: l.creatureId as CreatureId | undefined,
  vpOnDiscovery: 1,
  adventureChartId: l.adventureChartId,
}))

const hazardTiles: UnexploredTile[] = tileData.hazards.map((h) => ({
  id: h.id,
  type: 'hazard' as const,
  name: h.name,
  hasRedStar: false,
  vpOnDiscovery: 0,
  hazardEffect: h.hazardEffect as UnexploredTile['hazardEffect'],
}))

const discoveryTiles: UnexploredTile[] = tileData.discoveries.map((d) => ({
  id: d.id,
  type: (d.isShortcut ? 'shortcut' : 'discovery') as TileType,
  name: d.name,
  hasRedStar: false,
  vpOnDiscovery: 0,
  discoveryItems: d.discoveryItems,
}))

const nothingHereTiles: UnexploredTile[] = Array.from({ length: tileData.nothingHereCount }, (_, i) => ({
  id: `nothing-${i + 1}`,
  type: 'nothingHere' as const,
  name: 'Nothing Here',
  hasRedStar: false,
  vpOnDiscovery: 0,
}))

/**
 * All 30 unexplored site tiles in their canonical order.
 */
export const ALL_TILES: UnexploredTile[] = [
  ...landmarkTiles,
  ...hazardTiles,
  ...discoveryTiles,
  ...nothingHereTiles,
]

import { shuffle, type RandomSource } from './utils'

/**
 * Returns a shuffled copy of all 30 tiles. Does not mutate ALL_TILES.
 */
export function createShuffledTileDeck(
  random: RandomSource = Math.random,
): UnexploredTile[] {
  return shuffle(ALL_TILES, random)
}

/**
 * Look up a tile by its ID. Throws if not found.
 */
export function getTileById(id: string): UnexploredTile {
  const tile = ALL_TILES.find((t) => t.id === id)
  if (!tile) {
    throw new Error(`Unknown tile ID: ${id}`)
  }
  return tile
}

/**
 * Returns the escape item discovery tiles (Tarpaulin, Lost Map, Rope).
 */
export function getEscapeDiscoveryTiles(): UnexploredTile[] {
  return ALL_TILES.filter((t) =>
    t.type === 'discovery' && tileData.discoveries.find((d) => d.id === t.id)?.isEscapeItem,
  )
}
