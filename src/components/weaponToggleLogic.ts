/**
 * Weapon-selection reducer used by ActionPanel's combat sub-panel.
 *
 * A weapon choice is "toggled" — clicking the same rifle clip / gas bomb /
 * ally entry twice removes it from the selection. Each rifle clip and ally
 * is identified by an index so multiple of the same kind can co-exist.
 */

import type { WeaponChoice } from '../engine/combat'

function sameChoice(a: WeaponChoice, b: WeaponChoice): boolean {
  if (a.type !== b.type) return false
  if (a.type === 'rifle' && b.type === 'rifle') return a.rifleIndex === b.rifleIndex
  if (a.type === 'ally' && b.type === 'ally') return a.allyIndex === b.allyIndex
  return a.type === 'gasBomb' && b.type === 'gasBomb'
}

export function toggleWeapon(
  selected: WeaponChoice[],
  choice: WeaponChoice,
): WeaponChoice[] {
  const existing = selected.findIndex(w => sameChoice(w, choice))
  if (existing >= 0) return selected.filter((_, i) => i !== existing)

  if (choice.type === 'ally') {
    return [...selected.filter((weapon) => weapon.type !== 'ally'), choice]
  }
  if (choice.type === 'rifle' && selected.filter((weapon) => weapon.type === 'rifle').length >= 2) {
    return selected
  }
  return [...selected, choice]
}

export function isWeaponSelected(
  selected: WeaponChoice[],
  choice: WeaponChoice,
): boolean {
  return selected.some(w => sameChoice(w, choice))
}

export function hasGasBombSelected(selected: WeaponChoice[]): boolean {
  return selected.some(w => w.type === 'gasBomb')
}
