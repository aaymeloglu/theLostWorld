/**
 * Creature type definitions and data constants based on the game's Creature Chart.
 *
 * Creature data is defined in creatures.json and transformed here into typed objects.
 */

import creatureData from './creatures.json'

export type CreatureId =
  | 'pterodactyl'
  | 'dimetrodon'
  | 'arthropleura'
  | 'iguanodon'
  | 'megalosaurus'
  | 'stegosaurus'
  | 'tyrannosaurus'
  | 'apatosaurus'
  | 'indians'
  | 'apemen'
  | 'elasmosaurus'
  | 'ankylosaurus'
  | 'phorusrhacos'
  | 'triceratops'

export interface Creature {
  id: CreatureId
  name: string
  strength: number
  speed: number
  diceRoll: number | null
  variableStrength?: boolean
  baseStrengths?: {
    normal: number
    home: number
  }
}

export const CREATURES: Record<CreatureId, Creature> = Object.fromEntries(
  creatureData.creatures.map((c) => [
    c.id,
    {
      id: c.id as CreatureId,
      name: c.name,
      strength: c.strength,
      speed: c.speed,
      diceRoll: c.diceRoll,
      ...(c.variableStrength ? { variableStrength: true, baseStrengths: c.baseStrengths } : {}),
    },
  ]),
) as Record<CreatureId, Creature>

/**
 * Look up a creature by its ID.
 */
export function getCreature(id: CreatureId): Creature {
  return CREATURES[id]
}

/**
 * Precomputed dice roll → creature lookup (derived from creature data).
 * Only includes rolls 2-9; rolls 10+ return null.
 */
const DICE_ROLL_MAP: Record<number, CreatureId> = {}
for (const creature of Object.values(CREATURES)) {
  if (creature.diceRoll !== null && creature.diceRoll <= 9) {
    DICE_ROLL_MAP[creature.diceRoll] = creature.id
  }
}

/**
 * Map a dice roll (2d6 sum) to the creature it spawns.
 * Returns null for rolls 10-12 (10 = player chooses Indians/Apemen, 11-12 = no creature).
 */
export function getCreatureByDiceRoll(roll: number): CreatureId | null {
  return DICE_ROLL_MAP[roll] ?? null
}
