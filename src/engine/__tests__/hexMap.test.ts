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

    it('camp is at the bottom of the plateau (-2,4)', () => {
      const camp = getHexesByLandmarkId('camp')
      expect(camp.coord.q).toBe(-2)
      expect(camp.coord.r).toBe(4)
    })

    it('Watering Place is adjacent to Central Lake', () => {
      const wp = getHexesByLandmarkId('wateringPlace')
      const lake = getHexesByLandmarkId('centralLake')
      const dist = hexDistance(wp.id, lake.id)
      expect(dist).toBe(1)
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
    it('has between 60 and 70 hexes total', () => {
      const totalHexes = Object.keys(HEX_MAP).length
      expect(totalHexes).toBeGreaterThanOrEqual(60)
      expect(totalHexes).toBeLessThanOrEqual(70)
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
