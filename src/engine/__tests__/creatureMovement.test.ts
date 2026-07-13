import { describe, expect, it } from 'vitest'
import {
  canCreatureEnterHex,
  getValidCreatureMoveTargets,
} from '../creatureMovement'
import { getNeighbors } from '../hexMap'

describe('creature movement legality', () => {
  it('prevents every creature from entering Camp', () => {
    expect(canCreatureEnterHex('pterodactyl', 'camp')).toBe(false)
    expect(canCreatureEnterHex('tyrannosaurus', 'camp')).toBe(false)
  })

  it('only permits the four water-capable creatures into Central Lake', () => {
    for (const creatureId of ['elasmosaurus', 'apatosaurus', 'indians', 'pterodactyl']) {
      expect(canCreatureEnterHex(creatureId, 'centralLake')).toBe(true)
    }
    expect(canCreatureEnterHex('tyrannosaurus', 'centralLake')).toBe(false)
    expect(canCreatureEnterHex('apemen', 'centralLake')).toBe(false)
  })

  it('restricts the Elasmosaurus to Central Lake, Lakeshore, and Marsh', () => {
    const lakeshore = getNeighbors('centralLake')[0]
    const inlandHex = getNeighbors(lakeshore).find(
      (hexId) =>
        hexId !== 'centralLake' &&
        hexId !== 'marsh' &&
        !getNeighbors('centralLake').includes(hexId),
    )
    expect(inlandHex).toBeDefined()

    expect(canCreatureEnterHex('elasmosaurus', lakeshore)).toBe(true)
    expect(canCreatureEnterHex('elasmosaurus', 'marsh')).toBe(true)
    expect(canCreatureEnterHex('elasmosaurus', inlandHex!)).toBe(false)
    expect(getValidCreatureMoveTargets('elasmosaurus', lakeshore)).not.toContain(inlandHex)
  })
})
