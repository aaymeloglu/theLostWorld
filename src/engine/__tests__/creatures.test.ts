import { describe, it, expect } from 'vitest'
import {
  CREATURES,
  getCreature,
  getCreatureByDiceRoll,
} from '../creatures'

describe('Creature data', () => {
  it('has the correct number of creatures', () => {
    const creatureIds = Object.keys(CREATURES)
    expect(creatureIds).toHaveLength(14)
  })

  describe('specific creature stats', () => {
    it('has correct stats for Tyrannosaurus', () => {
      const trex = getCreature('tyrannosaurus')
      expect(trex.name).toBe('Tyrannosaurus')
      expect(trex.strength).toBe(6)
      expect(trex.speed).toBe(1)
      expect(trex.diceRoll).toBe(8)
    })

    it('has correct stats for Pterodactyl', () => {
      const ptero = getCreature('pterodactyl')
      expect(ptero.name).toBe('Pterodactyl')
      expect(ptero.strength).toBe(2)
      expect(ptero.speed).toBe(3)
      expect(ptero.diceRoll).toBe(2)
    })

    it('has correct stats for Apatosaurus', () => {
      const apato = getCreature('apatosaurus')
      expect(apato.name).toBe('Apatosaurus')
      expect(apato.strength).toBe(7)
      expect(apato.speed).toBe(1)
      expect(apato.diceRoll).toBe(9)
    })
  })

  describe('variable strength creatures', () => {
    it('Indians have variable strength', () => {
      const indians = getCreature('indians')
      expect(indians.variableStrength).toBe(true)
      expect(indians.strength).toBe(5)
      expect(indians.baseStrengths).toBeDefined()
      expect(indians.baseStrengths!.normal).toBe(5)
      expect(indians.baseStrengths!.home).toBeGreaterThan(5)
    })

    it('Apemen have variable strength', () => {
      const apemen = getCreature('apemen')
      expect(apemen.variableStrength).toBe(true)
      expect(apemen.strength).toBe(5)
      expect(apemen.baseStrengths).toBeDefined()
      expect(apemen.baseStrengths!.normal).toBe(5)
      expect(apemen.baseStrengths!.home).toBeGreaterThan(5)
    })
  })

  describe('inverse strength/speed relationship', () => {
    it('stronger creatures are generally slower', () => {
      // Group by speed and check that average strength increases as speed decreases
      const speedGroups: Record<number, number[]> = {}
      for (const creature of Object.values(CREATURES)) {
        if (!speedGroups[creature.speed]) {
          speedGroups[creature.speed] = []
        }
        speedGroups[creature.speed].push(creature.strength)
      }

      const avgBySpeed: Record<number, number> = {}
      for (const [speed, strengths] of Object.entries(speedGroups)) {
        avgBySpeed[Number(speed)] =
          strengths.reduce((a, b) => a + b, 0) / strengths.length
      }

      // Speed 1 creatures (slowest) should be stronger on average than speed 3 (fastest)
      expect(avgBySpeed[1]).toBeGreaterThan(avgBySpeed[3])
      expect(avgBySpeed[1]).toBeGreaterThan(avgBySpeed[2])
    })
  })

  describe('dice roll mapping', () => {
    it('maps roll 2 to Pterodactyl', () => {
      expect(getCreatureByDiceRoll(2)).toBe('pterodactyl')
    })

    it('maps roll 8 to Tyrannosaurus', () => {
      expect(getCreatureByDiceRoll(8)).toBe('tyrannosaurus')
    })

    it('returns null for roll 10 (player chooses Indians or Apemen)', () => {
      expect(getCreatureByDiceRoll(10)).toBeNull()
    })

    it('returns null for roll 11', () => {
      expect(getCreatureByDiceRoll(11)).toBeNull()
    })

    it('returns null for roll 12', () => {
      expect(getCreatureByDiceRoll(12)).toBeNull()
    })

    it('maps all standard dice rolls correctly', () => {
      expect(getCreatureByDiceRoll(2)).toBe('pterodactyl')
      expect(getCreatureByDiceRoll(3)).toBe('dimetrodon')
      expect(getCreatureByDiceRoll(4)).toBe('arthropleura')
      expect(getCreatureByDiceRoll(5)).toBe('iguanodon')
      expect(getCreatureByDiceRoll(6)).toBe('megalosaurus')
      expect(getCreatureByDiceRoll(7)).toBe('stegosaurus')
      expect(getCreatureByDiceRoll(8)).toBe('tyrannosaurus')
      expect(getCreatureByDiceRoll(9)).toBe('apatosaurus')
    })
  })

  describe('non-chart creatures', () => {
    it('Elasmosaurus exists but has no dice roll', () => {
      const elasmo = getCreature('elasmosaurus')
      expect(elasmo).toBeDefined()
      expect(elasmo.name).toBe('Elasmosaurus')
      expect(elasmo.strength).toBe(4)
      expect(elasmo.speed).toBe(2)
      expect(elasmo.diceRoll).toBeNull()
    })

    it('Ankylosaurus exists but has no dice roll', () => {
      const anky = getCreature('ankylosaurus')
      expect(anky).toBeDefined()
      expect(anky.name).toBe('Ankylosaurus')
      expect(anky.strength).toBe(4)
      expect(anky.speed).toBe(2)
      expect(anky.diceRoll).toBeNull()
    })
  })
})
