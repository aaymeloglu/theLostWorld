import { describe, it, expect } from 'vitest'
import {
  HEX_MAP,
  LANDMARKS,
  getHex,
  getNeighbors,
  hexDistance,
  getHexesByLandmarkId,
  getUnexploredSiteHexIds,
  type LandmarkId,
} from '../hexMap'

describe('Hex Map', () => {
  describe('landmarks', () => {
    it('has exactly 7 landmarks', () => {
      expect(LANDMARKS).toHaveLength(7)
    })

    it('has all expected landmark IDs', () => {
      const landmarkIds = LANDMARKS.map((h) => h.landmarkId)
      expect(landmarkIds).toContain('camp')
      expect(landmarkIds).toContain('centralLake')
      expect(landmarkIds).toContain('indianCaves')
      expect(landmarkIds).toContain('rockyTract')
      expect(landmarkIds).toContain('pinnacle')
      expect(landmarkIds).toContain('marsh')
      expect(landmarkIds).toContain('wateringPlace')
    })

    it('all landmarks are initially visible', () => {
      for (const landmark of LANDMARKS) {
        expect(landmark.initiallyVisible).toBe(true)
      }
    })

    it('all landmarks have isLandmark set to true', () => {
      for (const landmark of LANDMARKS) {
        expect(landmark.isLandmark).toBe(true)
      }
    })

    it('places landmarks at their physical-board coordinates', () => {
      const camp = getHexesByLandmarkId('camp')
      expect(camp.coord).toEqual({ q: -1, r: 3 })
      expect(getHexesByLandmarkId('wateringPlace').coord).toEqual({ q: -2, r: 2 })
      expect(getHexesByLandmarkId('indianCaves').coord).toEqual({ q: -2, r: -3 })
      expect(getHexesByLandmarkId('rockyTract').coord).toEqual({ q: 4, r: -3 })
      expect(getHexesByLandmarkId('pinnacle').coord).toEqual({ q: 0, r: 3 })
    })

    it('Central Lake is at the center (0,0)', () => {
      const lake = getHexesByLandmarkId('centralLake')
      expect(lake.coord.q).toBe(0)
      expect(lake.coord.r).toBe(0)
    })

    it('each landmark has its landmarkId as its hex id', () => {
      for (const landmark of LANDMARKS) {
        expect(landmark.id).toBe(landmark.landmarkId)
      }
    })

    it('getHexesByLandmarkId returns correct hex for each landmark', () => {
      const allLandmarkIds: LandmarkId[] = [
        'camp',
        'centralLake',
        'indianCaves',
        'rockyTract',
        'pinnacle',
        'marsh',
        'wateringPlace',
      ]
      for (const lid of allLandmarkIds) {
        const hex = getHexesByLandmarkId(lid)
        expect(hex).toBeDefined()
        expect(hex.landmarkId).toBe(lid)
        expect(hex.isLandmark).toBe(true)
      }
    })
  })

  describe('adventure chart IDs', () => {
    it('Central Lake has adventure chart ID C', () => {
      const hex = getHexesByLandmarkId('centralLake')
      expect(hex.hasAdventureStar).toBe(true)
      expect(hex.adventureChartId).toBe('C')
    })

    it('Indian Caves has adventure chart ID F', () => {
      const hex = getHexesByLandmarkId('indianCaves')
      expect(hex.hasAdventureStar).toBe(true)
      expect(hex.adventureChartId).toBe('F')
    })

    it('Pinnacle has adventure chart ID I', () => {
      const hex = getHexesByLandmarkId('pinnacle')
      expect(hex.hasAdventureStar).toBe(true)
      expect(hex.adventureChartId).toBe('I')
    })

    it('Rocky Tract has adventure chart ID K', () => {
      const hex = getHexesByLandmarkId('rockyTract')
      expect(hex.hasAdventureStar).toBe(true)
      expect(hex.adventureChartId).toBe('K')
    })

    it('exactly 4 landmarks have adventure chart IDs', () => {
      const withAdventure = LANDMARKS.filter((h) => h.hasAdventureStar)
      expect(withAdventure).toHaveLength(4)
    })
  })

  describe('Central Lake and lakeshore', () => {
    it('Central Lake has exactly 6 lakeshore neighbors', () => {
      const centralLake = getHexesByLandmarkId('centralLake')
      const neighborIds = getNeighbors(centralLake.id)
      const lakeshoreNeighbors = neighborIds
        .map((id) => getHex(id))
        .filter((h) => h !== undefined && h.isLakeshore)
      expect(lakeshoreNeighbors).toHaveLength(6)
    })

    it('Central Lake itself is not marked as lakeshore', () => {
      const centralLake = getHexesByLandmarkId('centralLake')
      expect(centralLake.isLakeshore).toBe(false)
    })
  })

  describe('Marsh adjacency', () => {
    it('Marsh is adjacent to Central Lake area (within 2 hexes for Elasmosaurus corridor)', () => {
      const marsh = getHexesByLandmarkId('marsh')
      const centralLake = getHexesByLandmarkId('centralLake')
      const dist = hexDistance(marsh.id, centralLake.id)
      expect(dist).toBeLessThanOrEqual(2)
    })
  })

  describe('unexplored sites', () => {
    it('has exactly 30 unexplored site hexes', () => {
      const unexplored = getUnexploredSiteHexIds()
      expect(unexplored).toHaveLength(30)
    })

    it('matches the 30 star positions on the physical board', () => {
      expect(new Set(getUnexploredSiteHexIds())).toEqual(new Set([
        'hex_-1_-3', 'hex_1_-3', 'hex_3_-3', 'hex_5_-3',
        'hex_-2_-2', 'hex_0_-2', 'hex_2_-2', 'hex_4_-2',
        'hex_-4_-1', 'hex_-2_-1', 'hex_-1_-1', 'hex_1_-1', 'hex_2_-1', 'hex_4_-1', 'hex_5_-1',
        'hex_-4_0', 'hex_-3_0', 'hex_-1_0', 'hex_3_0',
        'hex_-5_1', 'hex_-2_1', 'hex_0_1', 'hex_1_1',
        'hex_-5_2', 'hex_-3_2', 'hex_-1_2', 'hex_2_2',
        'hex_-4_3', 'hex_-3_3', 'hex_1_3',
      ]))
    })

    it('unexplored sites are not landmarks', () => {
      const unexplored = getUnexploredSiteHexIds()
      for (const id of unexplored) {
        const hex = getHex(id)
        expect(hex).toBeDefined()
        expect(hex!.isLandmark).toBe(false)
      }
    })

    it('unexplored sites are not initially visible', () => {
      const unexplored = getUnexploredSiteHexIds()
      for (const id of unexplored) {
        const hex = getHex(id)
        expect(hex!.initiallyVisible).toBe(false)
      }
    })
  })

  describe('map size', () => {
    it('has the exact 60-hex physical-board footprint', () => {
      expect(Object.keys(HEX_MAP)).toHaveLength(60)

      const rowCounts = Object.values(HEX_MAP).reduce<Record<number, number>>((counts, hex) => {
        counts[hex.coord.r] = (counts[hex.coord.r] ?? 0) + 1
        return counts
      }, {})
      expect(rowCounts).toEqual({
        '-3': 8,
        '-2': 9,
        '-1': 10,
        '0': 9,
        '1': 9,
        '2': 8,
        '3': 7,
      })
    })
  })

  describe('getHex', () => {
    it('returns undefined for a non-existent hex', () => {
      expect(getHex('nonexistent')).toBeUndefined()
    })

    it('returns a valid hex for a known ID', () => {
      const camp = getHex('camp')
      expect(camp).toBeDefined()
      expect(camp!.id).toBe('camp')
    })
  })

  describe('getNeighbors', () => {
    it('returns only valid hex IDs (no off-map hexes)', () => {
      const allIds = Object.keys(HEX_MAP)
      for (const id of allIds) {
        const neighbors = getNeighbors(id)
        for (const nid of neighbors) {
          expect(HEX_MAP[nid]).toBeDefined()
        }
      }
    })

    it('returns at most 6 neighbors', () => {
      const allIds = Object.keys(HEX_MAP)
      for (const id of allIds) {
        const neighbors = getNeighbors(id)
        expect(neighbors.length).toBeLessThanOrEqual(6)
      }
    })

    it('returns at least 1 neighbor for every hex', () => {
      const allIds = Object.keys(HEX_MAP)
      for (const id of allIds) {
        const neighbors = getNeighbors(id)
        expect(neighbors.length).toBeGreaterThanOrEqual(1)
      }
    })
  })

  describe('hexDistance', () => {
    it('distance from a hex to itself is 0', () => {
      expect(hexDistance('camp', 'camp')).toBe(0)
    })

    it('distance between adjacent hexes is 1', () => {
      const camp = getHex('camp')!
      const neighbors = getNeighbors(camp.id)
      expect(neighbors.length).toBeGreaterThan(0)
      for (const nid of neighbors) {
        expect(hexDistance(camp.id, nid)).toBe(1)
      }
    })

    it('distance is symmetric', () => {
      const camp = getHex('camp')!
      const neighbors = getNeighbors(camp.id)
      for (const nid of neighbors) {
        expect(hexDistance(camp.id, nid)).toBe(hexDistance(nid, camp.id))
      }
    })
  })
})
