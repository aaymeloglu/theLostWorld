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
  | 'gifts'
  | 'lariat'
  | 'protectiveClothing'
  | 'hose'
  | 'machete'
  | 'net'
  | 'rifle'
  | 'shovel'
  | 'specimenCage'
  | 'camera'
  | 'pick'
  | 'protectiveCage'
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
  gifts: {
    id: 'gifts',
    name: 'Gifts',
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
  protectiveCage: {
    id: 'protectiveCage',
    name: 'Protective Cage',
    category: 'tool',
    maxCount: 2,
    usefulIn: ['pterodactylRookery'],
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
 * The 18 physical Tool markers, transcribed from the official VASSAL module.
 * The two combined markers use their first item as the canonical marker ID.
 * Rope and Tarpaulin are discovery tiles, not Tool markers.
 */
export const TOOL_MARKER_IDS: ToolId[] = [
  'binoculars',
  'camera',
  'canoe',
  'eggCrate',
  'fishTank',
  'foodStores',
  'gasBomb',
  'gifts',
  'hose',
  'lariat',
  'machete',
  'net',
  'pick',
  'pole',
  'protectiveCage',
  'rifle',
  'shovel',
  'specimenCage',
]

export const SELECTABLE_TOOLS: ToolId[] = [...TOOL_MARKER_IDS]

/** Return all logical tools represented by one physical marker. */
export function expandToolMarker(markerId: ToolId): ToolId[] {
  const partner = TOOLS[markerId].setWith
  return partner ? [markerId, partner] : [markerId]
}

/**
 * One Tool unit as the rules count it. A combined marker (Food Stores &
 * Flashlight, Hose & Protective Clothing) is a single Tool (§2.61), so its two
 * halves are lost, stolen, looted, and traded together. `anchorIndex` is the
 * index used to name the lot.
 */
export interface ToolLot {
  anchorIndex: number
  indices: number[]
  toolIds: ToolId[]
  label: string
}

/** Group a tool list into lots, pairing each combined-marker half with a partner. */
export function groupToolLots(tools: readonly string[]): ToolLot[] {
  const claimed = new Set<number>()
  const lots: ToolLot[] = []
  tools.forEach((toolId, index) => {
    if (claimed.has(index)) return
    claimed.add(index)
    const indices = [index]
    const partnerId = TOOLS[toolId as ToolId]?.setWith
    if (partnerId) {
      const partnerIndex = tools.findIndex(
        (candidate, i) => candidate === partnerId && !claimed.has(i),
      )
      if (partnerIndex >= 0) {
        claimed.add(partnerIndex)
        indices.push(partnerIndex)
      }
    }
    const toolIds = indices.map((i) => tools[i] as ToolId)
    lots.push({
      anchorIndex: index,
      indices,
      toolIds,
      label: toolIds.map((id) => TOOLS[id]?.name ?? id).join(' & '),
    })
  })
  return lots
}

/** The lot that contains the tool at `index`, if any. */
export function getToolLotAt(tools: readonly string[], index: number): ToolLot | undefined {
  return groupToolLots(tools).find((lot) => lot.indices.includes(index))
}

/**
 * Remove the lot containing `tools[index]` and return its tools. For moving
 * non-weapon Tools between expeditions; losses go through `removeToolOrVP`,
 * which also keeps Rifle ammunition in step.
 */
export function spliceToolLot(tools: string[], index: number): ToolId[] {
  const lot = getToolLotAt(tools, index)
  if (!lot) return []
  for (const i of [...lot.indices].sort((a, b) => b - a)) tools.splice(i, 1)
  return lot.toolIds
}

/** Return the label printed on a physical marker. */
export function getToolMarkerName(markerId: ToolId): string {
  const tool = TOOLS[markerId]
  return tool.setWith ? `${tool.name} & ${TOOLS[tool.setWith].name}` : tool.name
}

export function validateToolSelection(picks: ToolId[]): ToolSelectionResult {
  // Only physical Tool markers can be selected. This also excludes the second
  // logical half of each combined marker.
  for (const pick of picks) {
    if (!SELECTABLE_TOOLS.includes(pick)) {
      const tool = TOOLS[pick]
      return {
        valid: false,
        error: tool.isEscapeItem
          ? `${tool.name} is an escape item and cannot be selected`
          : `${tool.name} is part of a combined Tool marker and cannot be selected separately`,
      }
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

    expandedTools.push(...expandToolMarker(pick))
  }

  if (picks.length !== 8) {
    return { valid: false, error: `Must select exactly 8 tools (selected ${picks.length})` }
  }

  return { valid: true, expandedTools }
}

export const AI_DEFAULT_LOADOUT: ToolId[] = [
  'rifle', 'rifle', 'camera', 'binoculars', 'machete', 'specimenCage', 'net', 'canoe',
]
