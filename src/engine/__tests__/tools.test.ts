import { describe, it, expect } from 'vitest'
import {
  TOOLS,
  getTool,
  ESCAPE_ITEM_TOOLS,
  TOOL_MARKER_IDS,
  expandToolMarker,
  getToolMarkerName,
  type ToolCategory,
} from '../tools'

describe('Tool data', () => {
  it('models 22 logical items used by the 18 markers and discovery tiles', () => {
    const toolIds = Object.keys(TOOLS)
    expect(toolIds).toHaveLength(22)
  })

  it('has the exact 18 physical Tool markers', () => {
    expect(TOOL_MARKER_IDS).toHaveLength(18)
    expect(new Set(TOOL_MARKER_IDS).size).toBe(18)
    expect(TOOL_MARKER_IDS).toContain('gifts')
    expect(TOOL_MARKER_IDS).toContain('protectiveCage')
    expect(TOOL_MARKER_IDS).not.toContain('rope')
    expect(TOOL_MARKER_IDS).not.toContain('tarpaulin')
    expect(TOOL_MARKER_IDS).not.toContain('flashlight')
    expect(TOOL_MARKER_IDS).not.toContain('protectiveClothing')
  })

  describe('weapons', () => {
    it('Rifle has 5 ammo and is a weapon', () => {
      const rifle = getTool('rifle')
      expect(rifle.category).toBe('weapon')
      expect(rifle.ammo).toBe(5)
    })

    it('Gas Bomb is single use, creatures only, and is a weapon', () => {
      const gasBomb = getTool('gasBomb')
      expect(gasBomb.category).toBe('weapon')
      expect(gasBomb.singleUse).toBe(true)
      expect(gasBomb.creaturesOnly).toBe(true)
    })
  })

  describe('tool usefulness', () => {
    it('Canoe is useful in Central Lake', () => {
      const canoe = getTool('canoe')
      expect(canoe.usefulIn).toContain('centralLake')
    })

    it('Canoe is also useful in Apatosaurus', () => {
      const canoe = getTool('canoe')
      expect(canoe.usefulIn).toContain('apatosaurus')
    })
  })

  describe('set pairings', () => {
    it('Hose and Protective Clothing are sets', () => {
      const hose = getTool('hose')
      const protectiveClothing = getTool('protectiveClothing')
      expect(hose.setWith).toBe('protectiveClothing')
      expect(protectiveClothing.setWith).toBe('hose')
    })

    it('Food Stores and Flashlight are sets', () => {
      const foodStores = getTool('foodStores')
      const flashlight = getTool('flashlight')
      expect(foodStores.setWith).toBe('flashlight')
      expect(flashlight.setWith).toBe('foodStores')
    })

    it('expands and labels combined physical markers', () => {
      expect(expandToolMarker('foodStores')).toEqual(['foodStores', 'flashlight'])
      expect(expandToolMarker('hose')).toEqual(['hose', 'protectiveClothing'])
      expect(getToolMarkerName('foodStores')).toBe('Food Stores & Flashlight')
      expect(getToolMarkerName('hose')).toBe('Hose & Protective Clothing')
    })
  })

  describe('escape items', () => {
    it('Rope and Tarpaulin are escape items', () => {
      expect(ESCAPE_ITEM_TOOLS).toContain('rope')
      expect(ESCAPE_ITEM_TOOLS).toContain('tarpaulin')
      expect(ESCAPE_ITEM_TOOLS).toHaveLength(2)
    })

    it('Rope has isEscapeItem set', () => {
      const rope = getTool('rope')
      expect(rope.isEscapeItem).toBe(true)
    })

    it('Tarpaulin has isEscapeItem set', () => {
      const tarpaulin = getTool('tarpaulin')
      expect(tarpaulin.isEscapeItem).toBe(true)
    })

    it('Lariat is NOT an escape item', () => {
      const lariat = getTool('lariat')
      expect(lariat.isEscapeItem).toBeFalsy()
      expect(ESCAPE_ITEM_TOOLS).not.toContain('lariat')
    })
  })

  describe('maxCount constraint', () => {
    it('all tools have maxCount <= 2', () => {
      for (const tool of Object.values(TOOLS)) {
        expect(tool.maxCount).toBeLessThanOrEqual(2)
      }
    })
  })

  describe('category values', () => {
    it('every tool has a valid category', () => {
      const validCategories: ToolCategory[] = ['tool', 'weapon']
      for (const tool of Object.values(TOOLS)) {
        expect(validCategories).toContain(tool.category)
      }
    })

    it('only Rifle and Gas Bomb are weapons', () => {
      const weapons = Object.values(TOOLS).filter(t => t.category === 'weapon')
      expect(weapons).toHaveLength(2)
      const weaponIds = weapons.map(w => w.id)
      expect(weaponIds).toContain('rifle')
      expect(weaponIds).toContain('gasBomb')
    })
  })

  describe('specific tool details', () => {
    it('Binoculars are useful in Rocky Tract and Central Lake', () => {
      const binos = getTool('binoculars')
      expect(binos.usefulIn).toContain('rockyTract')
      expect(binos.usefulIn).toContain('centralLake')
    })

    it('Egg Crate is useful in Tyrannosaurus and Apatosaurus', () => {
      const eggCrate = getTool('eggCrate')
      expect(eggCrate.usefulIn).toContain('tyrannosaurus')
      expect(eggCrate.usefulIn).toContain('apatosaurus')
    })

    it('Gifts are useful in Indian Caves', () => {
      const gifts = getTool('gifts')
      expect(gifts.usefulIn).toContain('indianCaves')
    })

    it('Protective Cage is useful in Pterodactyl Rookery', () => {
      const cage = getTool('protectiveCage')
      expect(cage.usefulIn).toContain('pterodactylRookery')
    })

    it('Machete is useful in Stegosaurus Meadow', () => {
      const machete = getTool('machete')
      expect(machete.usefulIn).toContain('stegosaurusMeadow')
    })

    it('Net is useful in Pterodactyl Rookery', () => {
      const net = getTool('net')
      expect(net.usefulIn).toContain('pterodactylRookery')
    })

    it('Flashlight is useful in Indian Caves', () => {
      const flashlight = getTool('flashlight')
      expect(flashlight.usefulIn).toContain('indianCaves')
    })

    it('Camera is a tool', () => {
      const camera = getTool('camera')
      expect(camera.category).toBe('tool')
      expect(camera.name).toBe('Camera')
    })

    it('Pole is a tool', () => {
      const pole = getTool('pole')
      expect(pole.category).toBe('tool')
      expect(pole.name).toBe('Pole')
    })

    it('Pick is a tool useful in Lava Pit', () => {
      const pick = getTool('pick')
      expect(pick.category).toBe('tool')
      expect(pick.usefulIn).toContain('lavaPit')
    })

    it('Fish Tank is useful in Central Lake', () => {
      const fishTank = getTool('fishTank')
      expect(fishTank.usefulIn).toContain('centralLake')
    })

    it('Food Stores is useful in Apatosaurus', () => {
      const foodStores = getTool('foodStores')
      expect(foodStores.usefulIn).toContain('apatosaurus')
    })
  })
})
