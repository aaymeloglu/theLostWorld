/**
 * Unexplored Site tile definitions for the 30 face-down hex tiles
 * placed on the Lost World plateau at game start.
 */

import type { CreatureId } from './creatures'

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

// --- Landmark tiles (11) ---
// Adventure chart letters A, B, D, E, G, H, J, L, M, N + one extra
// (C, F, I, K are used by the 4 visible landmarks on the board)

const landmarkTiles: UnexploredTile[] = [
  {
    id: 'landmark-a',
    type: 'landmark',
    name: 'Pterodactyl Rookery',
    hasRedStar: true,
    creatureId: 'pterodactyl',
    vpOnDiscovery: 1,
    adventureChartId: 'A',
  },
  {
    id: 'landmark-b',
    type: 'landmark',
    name: 'Apemen Village',
    hasRedStar: true,
    creatureId: 'apemen',
    vpOnDiscovery: 1,
    adventureChartId: 'B',
  },
  {
    id: 'landmark-d',
    type: 'landmark',
    name: 'Stegosaurus Meadow',
    hasRedStar: true,
    creatureId: 'stegosaurus',
    vpOnDiscovery: 1,
    adventureChartId: 'D',
  },
  {
    id: 'landmark-e',
    type: 'landmark',
    name: 'Iguanodon Marsh',
    hasRedStar: true,
    creatureId: 'iguanodon',
    vpOnDiscovery: 1,
    adventureChartId: 'E',
  },
  {
    id: 'landmark-g',
    type: 'landmark',
    name: 'Megalosaurus Ridge',
    hasRedStar: true,
    creatureId: 'megalosaurus',
    vpOnDiscovery: 1,
    adventureChartId: 'G',
  },
  {
    id: 'landmark-h',
    type: 'landmark',
    name: 'Pterodactyl Nesting Cliffs',
    hasRedStar: true,
    creatureId: 'pterodactyl',
    vpOnDiscovery: 1,
    adventureChartId: 'H',
  },
  {
    id: 'landmark-j',
    type: 'landmark',
    name: 'Arthropleura Burrow',
    hasRedStar: true,
    creatureId: 'arthropleura',
    vpOnDiscovery: 1,
    adventureChartId: 'J',
  },
  {
    id: 'landmark-l',
    type: 'landmark',
    name: 'Stegosaurus Hollow',
    hasRedStar: true,
    creatureId: 'stegosaurus',
    vpOnDiscovery: 1,
    adventureChartId: 'L',
  },
  {
    id: 'landmark-m',
    type: 'landmark',
    name: 'Tyrannosaurus Lair',
    hasRedStar: true,
    creatureId: 'tyrannosaurus',
    vpOnDiscovery: 1,
    adventureChartId: 'M',
  },
  {
    id: 'landmark-n',
    type: 'landmark',
    name: 'Apatosaurus Swamp',
    hasRedStar: true,
    creatureId: 'apatosaurus',
    vpOnDiscovery: 1,
    adventureChartId: 'N',
  },
  {
    id: 'landmark-extra',
    type: 'landmark',
    name: 'Megalosaurus Canyon',
    hasRedStar: true,
    creatureId: 'megalosaurus',
    vpOnDiscovery: 1,
    adventureChartId: 'O',
  },
]

// --- Hazard tiles (4) ---

const hazardTiles: UnexploredTile[] = [
  {
    id: 'hazard-bamboo',
    type: 'hazard',
    name: 'Bamboo Brake',
    hasRedStar: false,
    vpOnDiscovery: 0,
    hazardEffect: 'loseTurn',
  },
  {
    id: 'hazard-plant',
    type: 'hazard',
    name: 'Carnivorous Plant Patch',
    hasRedStar: false,
    vpOnDiscovery: 0,
    hazardEffect: 'loseTurnAndTool',
  },
  {
    id: 'hazard-lava',
    type: 'hazard',
    name: 'Lava Pit',
    hasRedStar: false,
    vpOnDiscovery: 0,
    hazardEffect: 'loseTool',
  },
  {
    id: 'hazard-pit',
    type: 'hazard',
    name: 'Pit Trap',
    hasRedStar: false,
    vpOnDiscovery: 0,
    hazardEffect: 'loseTool',
  },
]

// --- Discovery tiles (5: 3 escape items + Abandoned Camp + Shortcut) ---

const discoveryTiles: UnexploredTile[] = [
  {
    id: 'discovery-tarpaulin',
    type: 'discovery',
    name: 'Tarpaulin',
    hasRedStar: false,
    vpOnDiscovery: 0,
  },
  {
    id: 'discovery-map',
    type: 'discovery',
    name: 'Lost Map',
    hasRedStar: false,
    vpOnDiscovery: 0,
  },
  {
    id: 'discovery-rope',
    type: 'discovery',
    name: 'Rope',
    hasRedStar: false,
    vpOnDiscovery: 0,
  },
  {
    id: 'discovery-camp',
    type: 'discovery',
    name: 'Abandoned Camp of the Maple White Expedition',
    hasRedStar: false,
    vpOnDiscovery: 0,
    discoveryItems: ['tool', 'tool', 'tool'],
  },
  {
    id: 'discovery-shortcut',
    type: 'shortcut',
    name: 'Shortcut',
    hasRedStar: false,
    vpOnDiscovery: 0,
  },
]

// --- Nothing Here tiles (10) ---

const nothingHereTiles: UnexploredTile[] = Array.from({ length: 10 }, (_, i) => ({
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

/**
 * Returns a shuffled copy of all 30 tiles using Fisher-Yates shuffle.
 * Does not mutate ALL_TILES.
 */
export function createShuffledTileDeck(): UnexploredTile[] {
  const deck = [...ALL_TILES]
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

/**
 * Returns the 3 escape item discovery tiles (Tarpaulin, Lost Map, Rope).
 */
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

export function getEscapeDiscoveryTiles(): UnexploredTile[] {
  const escapeIds = new Set(['discovery-tarpaulin', 'discovery-map', 'discovery-rope'])
  return ALL_TILES.filter((t) => escapeIds.has(t.id))
}
