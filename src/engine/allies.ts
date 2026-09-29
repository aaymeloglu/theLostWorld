import type { AllyType, PlayerState } from './gameState'

export const ALLY_MAX_USES = 3

export function toAllyType(value: string): AllyType | null {
  if (value === 'indians' || value === 'indianAlly') return 'indianAlly'
  if (value === 'apemen' || value === 'apemenAlly') return 'apemenAlly'
  return null
}

export function grantAlly(player: PlayerState, allyType: AllyType): boolean {
  if (player.allies.includes(allyType) || player.blockedAllies.includes(allyType)) {
    return false
  }

  player.allies.push(allyType)
  player.allyUses[allyType] = ALLY_MAX_USES
  return true
}

export function removeAlly(player: PlayerState, allyType: AllyType): boolean {
  const allyIndex = player.allies.indexOf(allyType)
  if (allyIndex === -1) return false

  player.allies.splice(allyIndex, 1)
  player.allyUses[allyType] = 0
  return true
}

export function consumeAllyUse(player: PlayerState, allyIndex: number): void {
  const allyType = player.allies[allyIndex]
  if (!allyType) return

  const remainingUses = (player.allyUses[allyType] ?? ALLY_MAX_USES) - 1
  player.allyUses[allyType] = remainingUses
  if (remainingUses <= 0) {
    player.allies.splice(allyIndex, 1)
  }
}

/** §16.2: the Apemen Allies "weapon" cannot be used in the Central Lake hex. */
export function canUseAllyHere(player: PlayerState, allyType: AllyType): boolean {
  return !(allyType === 'apemenAlly' && player.pawnHexId === 'centralLake')
}

export function getAllyUses(player: PlayerState, allyType: AllyType): number {
  return player.allyUses[allyType] ?? ALLY_MAX_USES
}
