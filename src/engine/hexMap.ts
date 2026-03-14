/**
 * Inner hex grid data structure for the Lost World plateau.
 *
 * Uses axial coordinates (q, r) with flat-top hex orientation.
 * The plateau is roughly hex-shaped with ~61 hexes total:
 *   - 7 named landmarks (always visible)
 *   - 30 unexplored site positions (face-down tiles)
 *   - remaining hexes are traversable terrain
 */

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

// --- Landmark positions ---
// Camp at center, others spread around the plateau.

interface LandmarkDef {
  id: LandmarkId
  q: number
  r: number
  hasAdventureStar: boolean
  adventureChartId?: string
}

const LANDMARK_DEFS: LandmarkDef[] = [
  { id: 'camp', q: 0, r: 0, hasAdventureStar: false },
  { id: 'centralLake', q: -2, r: -1, hasAdventureStar: true, adventureChartId: 'C' },
  { id: 'indianCaves', q: 0, r: -3, hasAdventureStar: true, adventureChartId: 'F' },
  { id: 'rockyTract', q: 3, r: -1, hasAdventureStar: true, adventureChartId: 'K' },
  { id: 'pinnacle', q: 1, r: 3, hasAdventureStar: true, adventureChartId: 'I' },
  { id: 'marsh', q: -3, r: 1, hasAdventureStar: false },
  { id: 'wateringPlace', q: -3, r: -1, hasAdventureStar: false },
]

// --- Build the hex grid ---

/**
 * Generate all hex positions in a hex-shaped grid of given radius
 * centered at (0, 0). Radius 4 gives rings 0..4, yielding 61 hexes.
 */
function generateHexPositions(radius: number): HexCoord[] {
  const coords: HexCoord[] = []
  for (let q = -radius; q <= radius; q++) {
    const r1 = Math.max(-radius, -q - radius)
    const r2 = Math.min(radius, -q + radius)
    for (let r = r1; r <= r2; r++) {
      coords.push({ q, r })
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
const centralLakeCoord: HexCoord = { q: -2, r: -1 }

// Generate all positions (radius 4 = 61 hexes)
const allPositions = generateHexPositions(4)

// Designate 30 hexes as unexplored sites.
// These are non-landmark hexes chosen systematically.
// We'll pick them by excluding landmarks and selecting 30 from the remaining.
const nonLandmarkPositions = allPositions.filter(
  (c) => !landmarkByCoord.has(coordKey(c.q, c.r)),
)

// We need exactly 30 unexplored sites out of 54 non-landmark hexes.
// Choose hexes that are not direct neighbors of camp (ring > 1) first,
// then fill from ring 1 if needed. This gives the exploration feel.
const unexploredCoordKeys = new Set<string>()

// Sort non-landmark positions by distance from center (outer first)
const sorted = [...nonLandmarkPositions].sort((a, b) => {
  const da = axialDistance(a, { q: 0, r: 0 })
  const db = axialDistance(b, { q: 0, r: 0 })
  return db - da // outer hexes first
})

for (const pos of sorted) {
  if (unexploredCoordKeys.size >= 30) break
  unexploredCoordKeys.add(coordKey(pos.q, pos.r))
}

// Build the full hex map
const hexMap: Record<string, Hex> = {}
const coordToId = new Map<string, string>()

for (const pos of allPositions) {
  const ck = coordKey(pos.q, pos.r)
  const landmark = landmarkByCoord.get(ck)
  const isUnexplored = unexploredCoordKeys.has(ck)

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
