import { describe, it, expect } from 'vitest'
import {
  ALL_TILES,
  createShuffledTileDeck,
  getEscapeDiscoveryTiles,
  type TileType,
} from '../tiles'

describe('Unexplored Site tiles', () => {
  it('has exactly 30 tiles total', () => {
    expect(ALL_TILES).toHaveLength(30)
  })

  it('every tile has a unique id', () => {
    const ids = ALL_TILES.map((t) => t.id)
    expect(new Set(ids).size).toBe(30)
  })

  describe('tile type counts', () => {
    const byType = (type: TileType) => ALL_TILES.filter((t) => t.type === type)

    it('has 11 landmark tiles', () => {
      expect(byType('landmark')).toHaveLength(11)
    })

    it('has 3 hazard tiles', () => {
      expect(byType('hazard')).toHaveLength(3)
    })

    it('has 5 discovery tiles (including shortcut)', () => {
      const discoveries = byType('discovery')
      const shortcuts = byType('shortcut')
      expect(discoveries.length + shortcuts.length).toBe(5)
    })

    it('has 11 Nothing Here tiles', () => {
      expect(byType('nothingHere')).toHaveLength(11)
    })
  })

  describe('landmark tiles', () => {
    const landmarks = ALL_TILES.filter((t) => t.type === 'landmark')

    it('all landmarks have red stars', () => {
      for (const tile of landmarks) {
        expect(tile.hasRedStar).toBe(true)
      }
    })

    it('all landmarks have adventure chart IDs', () => {
      for (const tile of landmarks) {
        expect(tile.adventureChartId).toBeDefined()
        expect(tile.adventureChartId).toMatch(/^[A-O]$/)
      }
    })

    it('landmarks with creatures have creature IDs', () => {
      // 8 of 11 landmarks have creatures; Geyser, Lava Pit, Tree Fern Grove do not
      const withCreatures = landmarks.filter((t) => t.creatureId)
      expect(withCreatures).toHaveLength(8)
    })

    it('all landmarks award 1 VP on discovery', () => {
      for (const tile of landmarks) {
        expect(tile.vpOnDiscovery).toBe(1)
      }
    })

    it('uses adventure chart letters not assigned to visible landmarks (C, F, I, K)', () => {
      const chartIds = landmarks.map((t) => t.adventureChartId)
      expect(chartIds).not.toContain('C')
      expect(chartIds).not.toContain('F')
      expect(chartIds).not.toContain('I')
      expect(chartIds).not.toContain('K')
    })

    it('has unique adventure chart IDs across all landmarks', () => {
      const chartIds = landmarks.map((t) => t.adventureChartId)
      expect(new Set(chartIds).size).toBe(11)
    })
  })

  describe('hazard tiles', () => {
    const hazards = ALL_TILES.filter((t) => t.type === 'hazard')

    it('all hazards have a hazardEffect', () => {
      for (const tile of hazards) {
        expect(tile.hazardEffect).toBeDefined()
      }
    })

    it('has no red stars', () => {
      for (const tile of hazards) {
        expect(tile.hasRedStar).toBe(false)
      }
    })

    it('includes Bamboo Brake with loseTurn effect', () => {
      const bamboo = hazards.find((t) => t.name === 'Bamboo Brake')
      expect(bamboo).toBeDefined()
      expect(bamboo!.hazardEffect).toBe('loseTurn')
    })

    it('includes Carnivorous Plant Patch with loseTurnAndTool effect', () => {
      const plant = hazards.find((t) => t.name === 'Carnivorous Plant Patch')
      expect(plant).toBeDefined()
      expect(plant!.hazardEffect).toBe('loseTurnAndTool')
    })

    it('includes Pit Trap with loseTool effect', () => {
      const pit = hazards.find((t) => t.name === 'Pit Trap')
      expect(pit).toBeDefined()
      expect(pit!.hazardEffect).toBe('loseTool')
    })
  })

  describe('discovery tiles', () => {
    it('has 3 escape item tiles', () => {
      const escapeItems = getEscapeDiscoveryTiles()
      expect(escapeItems).toHaveLength(3)
      const names = escapeItems.map((t) => t.name).sort()
      expect(names).toEqual(['Lost Map', 'Rope', 'Tarpaulin'])
    })

    it('has Lost Camp with 3 tool discovery items', () => {
      const camp = ALL_TILES.find((t) => t.name === 'Lost Camp')
      expect(camp).toBeDefined()
      expect(camp!.type).toBe('discovery')
      expect(camp!.discoveryItems).toEqual(['tool', 'tool', 'tool'])
    })

    it('has Shortcut tile with shortcut type', () => {
      const shortcut = ALL_TILES.find((t) => t.name === 'Shortcut')
      expect(shortcut).toBeDefined()
      expect(shortcut!.type).toBe('shortcut')
    })
  })

  describe('Nothing Here tiles', () => {
    const nothingTiles = ALL_TILES.filter((t) => t.type === 'nothingHere')

    it('has no red stars', () => {
      for (const tile of nothingTiles) {
        expect(tile.hasRedStar).toBe(false)
      }
    })

    it('awards 0 VP on discovery', () => {
      for (const tile of nothingTiles) {
        expect(tile.vpOnDiscovery).toBe(0)
      }
    })
  })

  describe('createShuffledTileDeck', () => {
    it('returns all 30 tiles', () => {
      const deck = createShuffledTileDeck()
      expect(deck).toHaveLength(30)
    })

    it('contains the same tiles as ALL_TILES', () => {
      const deck = createShuffledTileDeck()
      const deckIds = deck.map((t) => t.id).sort()
      const allIds = ALL_TILES.map((t) => t.id).sort()
      expect(deckIds).toEqual(allIds)
    })

    it('does not mutate ALL_TILES', () => {
      const originalOrder = ALL_TILES.map((t) => t.id)
      createShuffledTileDeck()
      const afterOrder = ALL_TILES.map((t) => t.id)
      expect(afterOrder).toEqual(originalOrder)
    })

    it('produces a different order at least once in 10 shuffles', () => {
      const originalOrder = ALL_TILES.map((t) => t.id).join(',')
      let foundDifferent = false
      for (let i = 0; i < 10; i++) {
        const deck = createShuffledTileDeck()
        const deckOrder = deck.map((t) => t.id).join(',')
        if (deckOrder !== originalOrder) {
          foundDifferent = true
          break
        }
      }
      expect(foundDifferent).toBe(true)
    })

    it('supports deterministic shuffling with an injected random source', () => {
      const first = createShuffledTileDeck(() => 0.25).map((tile) => tile.id)
      const second = createShuffledTileDeck(() => 0.25).map((tile) => tile.id)

      expect(first).toEqual(second)
    })
  })

  describe('getEscapeDiscoveryTiles', () => {
    it('returns exactly Tarpaulin, Lost Map, and Rope', () => {
      const escapes = getEscapeDiscoveryTiles()
      expect(escapes).toHaveLength(3)
      const names = escapes.map((t) => t.name).sort()
      expect(names).toEqual(['Lost Map', 'Rope', 'Tarpaulin'])
    })

    it('all escape tiles are discovery type', () => {
      const escapes = getEscapeDiscoveryTiles()
      for (const tile of escapes) {
        expect(tile.type).toBe('discovery')
      }
    })
  })
})
