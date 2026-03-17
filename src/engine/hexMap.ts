/**
 * Inner hex grid data structure for the Lost World plateau.
 *
 * Layout data (landmark positions, unexplored site positions, grid shape)
 * lives in boardLayout.json for easy human editing.
 */

import boardLayout from './boardLayout.json'

export type HexCoord = { q: number; r: number }

export type LandmarkId =
  | 'camp'
  | 'centralLake'
  | 'indianCaves'
  | 'rockyTract'
  | 'pinnacle'
  | 'marsh'
  | 'wateringPlace'

export interface Hex {
  id: string
  coord: HexCoord
  isLandmark: boolean
  landmarkId?: LandmarkId
  initiallyVisible: boolean
  isLakeshore: boolean
  hasAdventureStar?: boolean
  adventureChartId?: string
}

// --- Axial coordinate helpers ---

/** The 6 axial-coordinate neighbor offsets for flat-top hexes. */
const AXIAL_DIRECTIONS: HexCoord[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
]

function coordKey(q: number, r: number): string {
  return `${q},${r}`
}

function hexIdFromCoord(q: number, r: number): string {
  return `hex_${q}_${r}`
}

/**
 * Axial distance (Manhattan distance on hex grid).
 */
function axialDistance(a: HexCoord, b: HexCoord): number {
  const dq = a.q - b.q
  const dr = a.r - b.r
  return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) / 2
}

// --- Load layout from JSON ---

interface LandmarkDef {
  id: LandmarkId
  q: number
  r: number
  hasAdventureStar: boolean
  adventureChartId?: string
}

const LANDMARK_DEFS: LandmarkDef[] = boardLayout.landmarks.map((lm) => ({
  id: lm.id as LandmarkId,
  q: lm.q,
  r: lm.r,
  hasAdventureStar: lm.adventureChartId !== null,
  adventureChartId: lm.adventureChartId ?? undefined,
}))

// --- Build the hex grid ---

/**
 * Generate hex positions forming an oval/elliptical shape matching the
 * original board layout. The board is wider than it is tall.
 *
 * For pointy-top hexes, pixel_x ∝ (q + r/2) and pixel_y ∝ r.
 * Uses the ellipse formula from boardLayout.json:
 *   ((q + r/2) / 5)² + (r / 4)² ≤ 1.05
 */
function generateEllipticalHexPositions(): HexCoord[] {
  const coords: HexCoord[] = []
  for (let q = -5; q <= 5; q++) {
    for (let r = -5; r <= 5; r++) {
      const horizontalComponent = q + r / 2
      const ellipseValue =
        (horizontalComponent * horizontalComponent) / 25 + (r * r) / 16
      if (ellipseValue <= 1.05) {
        coords.push({ q, r })
      }
    }
  }
  return coords
}

// Build a lookup from coord key to landmark def
const landmarkByCoord = new Map<string, LandmarkDef>()
for (const ld of LANDMARK_DEFS) {
  landmarkByCoord.set(coordKey(ld.q, ld.r), ld)
}

// Central Lake coord for lakeshore computation
const centralLakeDef = LANDMARK_DEFS.find((ld) => ld.id === 'centralLake')!
const centralLakeCoord: HexCoord = { q: centralLakeDef.q, r: centralLakeDef.r }

// Generate all positions (elliptical shape ≈ 63 hexes)
const allPositions = generateEllipticalHexPositions()

// Unexplored site positions loaded from JSON
const unexploredCoordKeys = new Set<string>(
  boardLayout.unexploredSites.map((c) => coordKey(c.q, c.r)),
)

// Build the full hex map
const hexMap: Record<string, Hex> = {}
const coordToId = new Map<string, string>()

for (const pos of allPositions) {
  const ck = coordKey(pos.q, pos.r)
  const landmark = landmarkByCoord.get(ck)

  // Determine if this hex is adjacent to Central Lake
  const distToLake = axialDistance(pos, centralLakeCoord)
  const isCentralLake = landmark?.id === 'centralLake'
  const isLakeshore = !isCentralLake && distToLake === 1

  const id = landmark ? landmark.id : hexIdFromCoord(pos.q, pos.r)

  const hex: Hex = {
    id,
    coord: pos,
    isLandmark: !!landmark,
    landmarkId: landmark?.id,
    initiallyVisible: !!landmark,
    isLakeshore,
    hasAdventureStar: landmark?.hasAdventureStar,
    adventureChartId: landmark?.adventureChartId,
  }

  hexMap[id] = hex
  coordToId.set(ck, id)
}

// --- Exports ---

export const HEX_MAP: Record<string, Hex> = hexMap

export const LANDMARKS: Hex[] = Object.values(hexMap).filter((h) => h.isLandmark)

export function getHex(id: string): Hex | undefined {
  return HEX_MAP[id]
}

export function getNeighbors(hexId: string): string[] {
  const hex = HEX_MAP[hexId]
  if (!hex) return []

  const result: string[] = []
  for (const dir of AXIAL_DIRECTIONS) {
    const nq = hex.coord.q + dir.q
    const nr = hex.coord.r + dir.r
    const nId = coordToId.get(coordKey(nq, nr))
    if (nId !== undefined) {
      result.push(nId)
    }
  }
  return result
}

export function hexDistance(a: string, b: string): number {
  const hexA = HEX_MAP[a]
  const hexB = HEX_MAP[b]
  if (!hexA || !hexB) return -1
  return axialDistance(hexA.coord, hexB.coord)
}

// Precomputed lookups
const landmarkIdToHex = new Map<LandmarkId, Hex>()
const unexploredSiteHexIds: string[] = []
for (const hex of Object.values(hexMap)) {
  if (hex.landmarkId) {
    landmarkIdToHex.set(hex.landmarkId, hex)
  }
  if (!hex.isLandmark && !hex.initiallyVisible && unexploredCoordKeys.has(coordKey(hex.coord.q, hex.coord.r))) {
    unexploredSiteHexIds.push(hex.id)
  }
}

export function getHexesByLandmarkId(landmarkId: LandmarkId): Hex {
  const hex = landmarkIdToHex.get(landmarkId)
  if (!hex) throw new Error(`Landmark not found: ${landmarkId}`)
  return hex
}

export function getUnexploredSiteHexIds(): string[] {
  return unexploredSiteHexIds
}

/**
 * Check if a hex is a water hex (lakeshore, Central Lake, or Marsh).
 */
export function isWaterHex(hexId: string): boolean {
  const hex = getHex(hexId)
  return Boolean(hex?.isLakeshore || hex?.landmarkId === 'centralLake' || hex?.landmarkId === 'marsh')
}
