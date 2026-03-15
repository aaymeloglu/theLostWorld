/**
 * Tool and weapon type definitions and data constants based on the game's Tool List.
 */

export type ToolId =
  | 'binoculars'
  | 'pole'
  | 'rope'
  | 'canoe'
  | 'eggCrate'
  | 'fishTank'
  | 'foodStores'
  | 'flashlight'
  | 'gasBomb'
  | 'indianCavesMap'
  | 'lariat'
  | 'hook'
  | 'protectiveClothing'
  | 'hose'
  | 'machete'
  | 'net'
  | 'rifle'
  | 'shovel'
  | 'specimenCage'
  | 'camera'
  | 'pick'
  | 'tarpaulin'

export type ToolCategory = 'tool' | 'weapon'

export interface Tool {
  id: ToolId
  name: string
  category: ToolCategory
  maxCount: number
  usefulIn: string[]
  setWith?: ToolId
  ammo?: number
  singleUse?: boolean
  creaturesOnly?: boolean
  isEscapeItem?: boolean
}

export const TOOLS: Record<ToolId, Tool> = {
  binoculars: {
    id: 'binoculars',
    name: 'Binoculars',
    category: 'tool',
    maxCount: 2,
    usefulIn: ['rockyTract', 'centralLake'],
  },
  pole: {
    id: 'pole',
    name: 'Pole',
    category: 'tool',
    maxCount: 2,
    usefulIn: [],
  },
  rope: {
    id: 'rope',
    name: 'Rope',
    category: 'tool',
    maxCount: 2,
    usefulIn: [],
    isEscapeItem: true,
  },
  canoe: {
    id: 'canoe',
    name: 'Canoe',
    category: 'tool',
    maxCount: 2,
    usefulIn: ['apatosaurus', 'centralLake'],
  },
  eggCrate: {
    id: 'eggCrate',
    name: 'Egg Crate',
    category: 'tool',
    maxCount: 2,
    usefulIn: ['tyrannosaurus', 'apatosaurus'],
  },
  fishTank: {
    id: 'fishTank',
    name: 'Fish Tank',
    category: 'tool',
    maxCount: 2,
    usefulIn: ['centralLake'],
  },
  foodStores: {
    id: 'foodStores',
    name: 'Food Stores',
    category: 'tool',
    maxCount: 2,
    usefulIn: ['apatosaurus'],
    setWith: 'flashlight',
  },
  flashlight: {
    id: 'flashlight',
    name: 'Flashlight',
    category: 'tool',
    maxCount: 2,
    usefulIn: ['indianCaves'],
    setWith: 'foodStores',
  },
  gasBomb: {
    id: 'gasBomb',
    name: 'Gas Bomb',
    category: 'weapon',
    maxCount: 2,
    usefulIn: [],
    singleUse: true,
    creaturesOnly: true,
  },
  indianCavesMap: {
    id: 'indianCavesMap',
    name: 'Indian Caves Map',
    category: 'tool',
    maxCount: 2,
    usefulIn: ['indianCaves'],
  },
  lariat: {
    id: 'lariat',
    name: 'Lariat',
    category: 'tool',
    maxCount: 2,
    usefulIn: [],
  },
  hook: {
    id: 'hook',
    name: 'Hook',
    category: 'tool',
    maxCount: 2,
    usefulIn: ['lavaPit'],
  },
  protectiveClothing: {
    id: 'protectiveClothing',
    name: 'Protective Clothing',
    category: 'tool',
    maxCount: 2,
    usefulIn: [],
    setWith: 'hose',
  },
  hose: {
    id: 'hose',
    name: 'Hose',
    category: 'tool',
    maxCount: 2,
    usefulIn: ['geyser', 'specimenMeadow', 'tyrannosaurus'],
    setWith: 'protectiveClothing',
  },
  machete: {
    id: 'machete',
    name: 'Machete',
    category: 'tool',
    maxCount: 2,
    usefulIn: ['stegosaurusMeadow'],
  },
  net: {
    id: 'net',
    name: 'Net',
    category: 'tool',
    maxCount: 2,
    usefulIn: ['pterodactylRookery'],
  },
  rifle: {
    id: 'rifle',
    name: 'Rifle',
    category: 'weapon',
    maxCount: 2,
    usefulIn: [],
    ammo: 5,
  },
  shovel: {
    id: 'shovel',
    name: 'Shovel',
    category: 'tool',
    maxCount: 2,
    usefulIn: [],
  },
  specimenCage: {
    id: 'specimenCage',
    name: 'Specimen Cage',
    category: 'tool',
    maxCount: 2,
    usefulIn: [],
  },
  camera: {
    id: 'camera',
    name: 'Camera',
    category: 'tool',
    maxCount: 2,
    usefulIn: [],  // used across most adventures via section 7.6 camera check
  },
  pick: {
    id: 'pick',
    name: 'Pick',
    category: 'tool',
    maxCount: 2,
    usefulIn: ['lavaPit'],
  },
  tarpaulin: {
    id: 'tarpaulin',
    name: 'Tarpaulin',
    category: 'tool',
    maxCount: 2,
    usefulIn: [],
    isEscapeItem: true,
  },
}

/**
 * Look up a tool by its ID.
 */
export function getTool(id: ToolId): Tool {
  return TOOLS[id]
}

/**
 * Tools that double as escape items (derived from isEscapeItem flag).
 */
export const ESCAPE_ITEM_TOOLS: ToolId[] = (Object.values(TOOLS) as Tool[])
  .filter((t) => t.isEscapeItem)
  .map((t) => t.id)

// --- Tool Selection ---

export interface ToolSelectionResult {
  valid: boolean
  error?: string
  expandedTools?: ToolId[]
}

/**
 * Tools that can be selected during outfitting.
 * Escape items (rope, tarpaulin) are found during play, not selected.
 */
export const SELECTABLE_TOOLS: ToolId[] = (Object.values(TOOLS) as Tool[])
  .filter((t) => !t.isEscapeItem)
  .map((t) => t.id)

export function validateToolSelection(picks: ToolId[]): ToolSelectionResult {
  // Check for escape items
  for (const pick of picks) {
    const tool = TOOLS[pick]
    if (tool.isEscapeItem) {
      return { valid: false, error: `${tool.name} is an escape item and cannot be selected` }
    }
  }

  // Count per-tool and validate max 2
  const counts: Partial<Record<ToolId, number>> = {}
  const expandedTools: ToolId[] = []

  for (const pick of picks) {
    counts[pick] = (counts[pick] ?? 0) + 1
    if (counts[pick]! > 2) {
      return { valid: false, error: `Cannot take more than 2 of ${TOOLS[pick].name}` }
    }

    expandedTools.push(pick)

    // Auto-include set partner
    const tool = TOOLS[pick]
    if (tool.setWith) {
      expandedTools.push(tool.setWith)
    }
  }

  if (picks.length !== 8) {
    return { valid: false, error: `Must select exactly 8 tools (selected ${picks.length})` }
  }

  return { valid: true, expandedTools }
}

export const AI_DEFAULT_LOADOUT: ToolId[] = [
  'rifle', 'rifle', 'camera', 'binoculars', 'machete', 'specimenCage', 'net', 'canoe',
]
