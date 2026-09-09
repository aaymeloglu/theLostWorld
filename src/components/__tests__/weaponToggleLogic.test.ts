import { describe, it, expect } from 'vitest'
import type { WeaponChoice } from '../../engine/combat'
import {
  toggleWeapon,
  isWeaponSelected,
  hasGasBombSelected,
} from '../weaponToggleLogic'

describe('toggleWeapon', () => {
  it('adds a rifle clip when not selected', () => {
    const result = toggleWeapon([], { type: 'rifle', rifleIndex: 0 })
    expect(result).toEqual([{ type: 'rifle', rifleIndex: 0 }])
  })

  it('removes a rifle clip on second toggle by matching its index', () => {
    const start: WeaponChoice[] = [{ type: 'rifle', rifleIndex: 1 }]
    expect(toggleWeapon(start, { type: 'rifle', rifleIndex: 1 })).toEqual([])
  })

  it('treats rifle clips with different indices as distinct selections', () => {
    const start: WeaponChoice[] = [{ type: 'rifle', rifleIndex: 0 }]
    const result = toggleWeapon(start, { type: 'rifle', rifleIndex: 1 })
    expect(result).toEqual([
      { type: 'rifle', rifleIndex: 0 },
      { type: 'rifle', rifleIndex: 1 },
    ])
  })

  it('toggles the gas bomb on and off', () => {
    const after = toggleWeapon([], { type: 'gasBomb' })
    expect(after).toEqual([{ type: 'gasBomb' }])
    expect(toggleWeapon(after, { type: 'gasBomb' })).toEqual([])
  })

  it('toggles the Bamboo Brake Bow on and off', () => {
    const after = toggleWeapon([], { type: 'craftedBow' })
    expect(after).toEqual([{ type: 'craftedBow' }])
    expect(toggleWeapon(after, { type: 'craftedBow' })).toEqual([])
  })

  it('replaces the selected ally when a different ally is chosen', () => {
    const start: WeaponChoice[] = [{ type: 'ally', allyIndex: 0 }]
    const result = toggleWeapon(start, { type: 'ally', allyIndex: 1 })
    expect(result).toEqual([{ type: 'ally', allyIndex: 1 }])
  })

  it('does not select more than two rifles', () => {
    const start: WeaponChoice[] = [
      { type: 'rifle', rifleIndex: 0 },
      { type: 'rifle', rifleIndex: 1 },
    ]
    expect(toggleWeapon(start, { type: 'rifle', rifleIndex: 2 })).toEqual(start)
  })

  it('returns a new array — does not mutate the input', () => {
    const start: WeaponChoice[] = [{ type: 'rifle', rifleIndex: 0 }]
    const result = toggleWeapon(start, { type: 'gasBomb' })
    expect(start).toEqual([{ type: 'rifle', rifleIndex: 0 }])
    expect(result).not.toBe(start)
  })
})

describe('isWeaponSelected', () => {
  it('matches gas bomb regardless of order', () => {
    expect(
      isWeaponSelected([{ type: 'gasBomb' }, { type: 'rifle', rifleIndex: 0 }], {
        type: 'gasBomb',
      }),
    ).toBe(true)
  })

  it('returns false for an unselected ally index', () => {
    expect(
      isWeaponSelected([{ type: 'ally', allyIndex: 0 }], { type: 'ally', allyIndex: 1 }),
    ).toBe(false)
  })
})

describe('hasGasBombSelected', () => {
  it('detects gas bomb anywhere in the selection', () => {
    expect(hasGasBombSelected([{ type: 'rifle', rifleIndex: 0 }, { type: 'gasBomb' }])).toBe(true)
  })

  it('returns false otherwise', () => {
    expect(hasGasBombSelected([{ type: 'rifle', rifleIndex: 0 }])).toBe(false)
  })
})
