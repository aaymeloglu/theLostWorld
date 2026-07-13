import type { CreatureId } from './creatures'
import { getHex, getNeighbors } from './hexMap'

const CENTRAL_LAKE_CREATURES = new Set<string>([
  'elasmosaurus',
  'apatosaurus',
  'indians',
  'pterodactyl',
])

/** Return whether a creature may enter a plateau hex (rules 10.1, 16.1, 16.2). */
export function canCreatureEnterHex(
  creatureId: CreatureId | string,
  targetHexId: string,
): boolean {
  const targetHex = getHex(targetHexId)
  if (!targetHex || targetHex.landmarkId === 'camp') return false

  if (creatureId === 'elasmosaurus') {
    return (
      targetHex.landmarkId === 'centralLake' ||
      targetHex.landmarkId === 'marsh' ||
      targetHex.isLakeshore
    )
  }

  if (targetHex.landmarkId === 'centralLake') {
    return CENTRAL_LAKE_CREATURES.has(creatureId)
  }

  return true
}

/** Return the adjacent hexes to which the selected creature may legally move. */
export function getValidCreatureMoveTargets(
  creatureId: CreatureId | string,
  fromHexId: string,
): string[] {
  return getNeighbors(fromHexId).filter((hexId) =>
    canCreatureEnterHex(creatureId, hexId),
  )
}
