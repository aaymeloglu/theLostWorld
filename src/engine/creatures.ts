/**
 * Creature type definitions and data constants based on the game's Creature Chart.
 */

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

export const CREATURES: Record<CreatureId, Creature> = {
  pterodactyl: {
    id: 'pterodactyl',
    name: 'Pterodactyl',
    strength: 2,
    speed: 3,
    diceRoll: 2,
  },
  dimetrodon: {
    id: 'dimetrodon',
    name: 'Dimetrodon',
    strength: 3,
    speed: 3,
    diceRoll: 3,
  },
  arthropleura: {
    id: 'arthropleura',
    name: 'Arthropleura',
    strength: 4,
    speed: 2,
    diceRoll: 4,
  },
  iguanodon: {
    id: 'iguanodon',
    name: 'Iguanodon',
    strength: 4,
    speed: 2,
    diceRoll: 5,
  },
  megalosaurus: {
    id: 'megalosaurus',
    name: 'Megalosaurus',
    strength: 5,
    speed: 2,
    diceRoll: 6,
  },
  stegosaurus: {
    id: 'stegosaurus',
    name: 'Stegosaurus',
    strength: 5,
    speed: 1,
    diceRoll: 7,
  },
  tyrannosaurus: {
    id: 'tyrannosaurus',
    name: 'Tyrannosaurus',
    strength: 6,
    speed: 1,
    diceRoll: 8,
  },
  apatosaurus: {
    id: 'apatosaurus',
    name: 'Apatosaurus',
    strength: 7,
    speed: 1,
    diceRoll: 9,
  },
  indians: {
    id: 'indians',
    name: 'Indians',
    strength: 5,
    speed: 2,
    diceRoll: 10,
    variableStrength: true,
    baseStrengths: {
      normal: 5,
      home: 7,
    },
  },
  apemen: {
    id: 'apemen',
    name: 'Apemen',
    strength: 5,
    speed: 2,
    diceRoll: 10,
    variableStrength: true,
    baseStrengths: {
      normal: 5,
      home: 7,
    },
  },
  elasmosaurus: {
    id: 'elasmosaurus',
    name: 'Elasmosaurus',
    strength: 4,
    speed: 2,
    diceRoll: null,
  },
  ankylosaurus: {
    id: 'ankylosaurus',
    name: 'Ankylosaurus',
    strength: 4,
    speed: 2,
    diceRoll: null,
  },
}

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
