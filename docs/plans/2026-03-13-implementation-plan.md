# Dinosaurs of the Lost World — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Faithful web-based adaptation of Dinosaurs of the Lost World (Avalon Hill, 1987) — playable 1-4 player hotseat with optional AI and original solitaire variant.

**Architecture:** Pure TypeScript game engine (no framework) with React + Canvas presentation layer. Engine is a state machine where every action produces a new serializable GameState. React renders UI chrome; Canvas renders the board. AI module consumes the same GameState interface.

**Tech Stack:** React 18, TypeScript 5, Vite, Vitest, HTML5 Canvas, localStorage

---

## Phase 1: Project Scaffolding

### Task 1.1: Initialize Vite + React + TypeScript project

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`
- Create: `src/main.tsx`, `src/App.tsx`
- Create: `src/engine/` directory structure
- Create: `vitest.config.ts`

**Step 1: Scaffold the project**

```bash
npm create vite@latest . -- --template react-ts
npm install
npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom
```

**Step 2: Configure Vitest**

Add to `vite.config.ts`:
```ts
/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
  },
})
```

**Step 3: Create engine directory structure**

```bash
mkdir -p src/engine src/components src/assets
```

**Step 4: Verify it works**

```bash
npm run dev  # should start dev server
npx vitest run  # should report no tests found (not fail)
```

**Step 5: Commit**

```bash
git add -A
git commit -m "feat: scaffold Vite + React + TS project with Vitest"
```

---

## Phase 2: Core Data Types and Game Constants

### Task 2.1: Creature data

All creature stats from the Creature Chart in the rulebook.

**Files:**
- Create: `src/engine/creatures.ts`
- Create: `src/engine/__tests__/creatures.test.ts`

**Step 1: Write the test**

```ts
// src/engine/__tests__/creatures.test.ts
import { describe, it, expect } from 'vitest'
import { CREATURES, getCreature } from '../creatures'

describe('Creatures', () => {
  it('has all 8 base creatures', () => {
    expect(Object.keys(CREATURES)).toHaveLength(8)
  })

  it('Tyrannosaurus has strength 6, speed 1', () => {
    const trex = getCreature('tyrannosaurus')
    expect(trex.strength).toBe(6)
    expect(trex.speed).toBe(1)
  })

  it('Pterodactyl has strength 2, speed 3', () => {
    const ptero = getCreature('pterodactyl')
    expect(ptero.strength).toBe(2)
    expect(ptero.speed).toBe(3)
  })

  it('stronger creatures are slower (inverse relationship)', () => {
    const ptero = getCreature('pterodactyl')
    const trex = getCreature('tyrannosaurus')
    expect(trex.strength).toBeGreaterThan(ptero.strength)
    expect(trex.speed).toBeLessThan(ptero.speed)
  })

  it('Indians and Apemen have variable strengths', () => {
    const indians = getCreature('indians')
    expect(indians.variableStrength).toBe(true)
    expect(indians.baseStrengths).toEqual({ indianCaves: 5, apotosaurus: 3 })
  })
})
```

**Step 2: Run test to verify it fails**

```bash
npx vitest run src/engine/__tests__/creatures.test.ts
```

Expected: FAIL — module not found

**Step 3: Implement creatures**

```ts
// src/engine/creatures.ts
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

export interface Creature {
  id: CreatureId
  name: string
  strength: number
  speed: number
  /** Whether this creature has location-dependent strength */
  variableStrength?: boolean
  /** Location-keyed base strengths for Indians/Apemen */
  baseStrengths?: Record<string, number>
}

export const CREATURES: Record<CreatureId, Creature> = {
  pterodactyl:   { id: 'pterodactyl',   name: 'Pterodactyl',   strength: 2, speed: 3 },
  dimetrodon:    { id: 'dimetrodon',    name: 'Dimetrodon',    strength: 3, speed: 3 },
  arthropleura:  { id: 'arthropleura',  name: 'Arthropleura',  strength: 4, speed: 2 },
  iguanodon:     { id: 'iguanodon',     name: 'Iguanodon',     strength: 4, speed: 2 },
  megalosaurus:  { id: 'megalosaurus',  name: 'Megalosaurus',  strength: 5, speed: 2 },
  stegosaurus:   { id: 'stegosaurus',   name: 'Stegosaurus',   strength: 5, speed: 1 },
  tyrannosaurus: { id: 'tyrannosaurus', name: 'Tyrannosaurus', strength: 6, speed: 1 },
  apatosaurus:   { id: 'apatosaurus',   name: 'Apatosaurus',   strength: 7, speed: 1 },
  indians: {
    id: 'indians', name: 'Indians', strength: 5, speed: 2,
    variableStrength: true,
    baseStrengths: { indianCaves: 5, apotosaurus: 3 },
  },
  apemen: {
    id: 'apemen', name: 'Apemen', strength: 5, speed: 2,
    variableStrength: true,
    baseStrengths: { indianCaves: 5, apotosaurus: 3 },
  },
}

export function getCreature(id: CreatureId): Creature {
  return CREATURES[id]
}
```

**Step 4: Run tests**

```bash
npx vitest run src/engine/__tests__/creatures.test.ts
```

Expected: PASS

**Step 5: Commit**

```bash
git add src/engine/creatures.ts src/engine/__tests__/creatures.test.ts
git commit -m "feat: add creature data with stats from rulebook"
```

---

### Task 2.2: Tool and weapon data

From the Tool List on the last page of the rulebook.

**Files:**
- Create: `src/engine/tools.ts`
- Create: `src/engine/__tests__/tools.test.ts`

**Step 1: Write the test**

```ts
// src/engine/__tests__/tools.test.ts
import { describe, it, expect } from 'vitest'
import { TOOLS, getTool, ToolCategory } from '../tools'

describe('Tools', () => {
  it('has 18 tools total', () => {
    expect(Object.keys(TOOLS)).toHaveLength(18)
  })

  it('Rifle is a weapon with 5 ammo clips', () => {
    const rifle = getTool('rifle')
    expect(rifle.category).toBe('weapon')
    expect(rifle.ammo).toBe(5)
  })

  it('Gas Bomb is a weapon, single use, only vs creatures', () => {
    const gasBomb = getTool('gasBomb')
    expect(gasBomb.category).toBe('weapon')
    expect(gasBomb.singleUse).toBe(true)
    expect(gasBomb.creaturesOnly).toBe(true)
  })

  it('Canoe is a tool useful in specific landmarks', () => {
    const canoe = getTool('canoe')
    expect(canoe.category).toBe('tool')
    expect(canoe.usefulIn).toContain('centralLake')
  })

  it('Horse and Protective Clothing count as a set', () => {
    const horse = getTool('horse')
    const clothing = getTool('protectiveClothing')
    expect(horse.setWith).toBe('protectiveClothing')
    expect(clothing.setWith).toBe('horse')
  })

  it('Food Stores and Flashlight are a set', () => {
    const food = getTool('foodStores')
    const flash = getTool('flashlight')
    expect(food.setWith).toBe('flashlight')
    expect(flash.setWith).toBe('foodStores')
  })

  it('no more than 2 of each tool (except sets)', () => {
    for (const tool of Object.values(TOOLS)) {
      expect(tool.maxCount).toBeLessThanOrEqual(2)
    }
  })
})
```

**Step 2: Run test — expect FAIL**

**Step 3: Implement tools**

```ts
// src/engine/tools.ts
export type ToolId =
  | 'binoculars' | 'rope' | 'canoe' | 'eggCrate' | 'fishTank'
  | 'foodStores' | 'gasBomb' | 'flashlight' | 'italianCaves'
  | 'lariat' | 'hook' | 'protectiveClothing' | 'machete'
  | 'net' | 'rifle' | 'shovel' | 'specimenCage' | 'tarpaulin'

export type ToolCategory = 'tool' | 'weapon'

export interface Tool {
  id: ToolId
  name: string
  category: ToolCategory
  usefulIn: string[]  // landmark IDs where this tool is useful
  /** Max copies a player can have */
  maxCount: number
  /** For weapons: ammo count (Rifle = 5 clips) */
  ammo?: number
  /** Single-use item (Gas Bomb) */
  singleUse?: boolean
  /** Can only be used against creatures, not expeditions */
  creaturesOnly?: boolean
  /** Tool that forms a set with this one */
  setWith?: ToolId
  /** Adventure frames where this tool is useful [adventureId, frameNumber] */
  adventureUses?: Array<{ adventure: string; frame: number }>
}

export const TOOLS: Record<ToolId, Tool> = {
  binoculars: {
    id: 'binoculars', name: 'Binoculars', category: 'tool', maxCount: 2,
    usefulIn: ['rockyTract', 'centralLake'],
  },
  canoe: {
    id: 'canoe', name: 'Canoe', category: 'tool', maxCount: 2,
    usefulIn: ['apatosaurus', 'centralLake'],
  },
  eggCrate: {
    id: 'eggCrate', name: 'Egg Crate', category: 'tool', maxCount: 2,
    usefulIn: ['tyrannosaurus', 'apatosaurus'],
  },
  fishTank: {
    id: 'fishTank', name: 'Fish Tank', category: 'tool', maxCount: 2,
    usefulIn: ['centralLake'],
  },
  foodStores: {
    id: 'foodStores', name: 'Food Stores', category: 'tool', maxCount: 2,
    usefulIn: ['apatosaurus'],
    setWith: 'flashlight',
  },
  flashlight: {
    id: 'flashlight', name: 'Flashlight', category: 'tool', maxCount: 2,
    usefulIn: ['indianCaves'],
    setWith: 'foodStores',
  },
  gasBomb: {
    id: 'gasBomb', name: 'Gas Bomb', category: 'weapon', maxCount: 2,
    usefulIn: [],
    singleUse: true,
    creaturesOnly: true,
  },
  italianCaves: {
    id: 'italianCaves', name: 'Italian Caves Map', category: 'tool', maxCount: 2,
    usefulIn: ['indianCaves'],
  },
  lariat: {
    id: 'lariat', name: 'Lariat', category: 'tool', maxCount: 2,
    usefulIn: [],
  },
  hook: {
    id: 'hook', name: 'Hook', category: 'tool', maxCount: 2,
    usefulIn: [],
  },
  protectiveClothing: {
    id: 'protectiveClothing', name: 'Protective Clothing', category: 'tool', maxCount: 2,
    usefulIn: [],
    setWith: 'horse',
  },
  machete: {
    id: 'machete', name: 'Machete', category: 'tool', maxCount: 2,
    usefulIn: [],
  },
  net: {
    id: 'net', name: 'Net', category: 'tool', maxCount: 2,
    usefulIn: [],
  },
  rifle: {
    id: 'rifle', name: 'Rifle', category: 'weapon', maxCount: 2,
    usefulIn: [],
    ammo: 5,
  },
  rope: {
    id: 'rope', name: 'Rope', category: 'tool', maxCount: 2,
    usefulIn: [],
  },
  shovel: {
    id: 'shovel', name: 'Shovel', category: 'tool', maxCount: 2,
    usefulIn: [],
  },
  specimenCage: {
    id: 'specimenCage', name: 'Specimen Cage', category: 'tool', maxCount: 2,
    usefulIn: [],
  },
  tarpaulin: {
    id: 'tarpaulin', name: 'Tarpaulin', category: 'tool', maxCount: 2,
    usefulIn: [],
  },
  horse: {
    id: 'horse', name: 'Horse', category: 'tool', maxCount: 2,
    usefulIn: [],
    setWith: 'protectiveClothing',
  },
}

export function getTool(id: ToolId): Tool {
  return TOOLS[id]
}
```

Note: `horse` needs to be added to `ToolId` union. The tool list from the rulebook shows: Binoculars, Rope, Canoe, Egg Crate, Fish Tank, Food Stores & Appetizers, Gas Bomb, Flashlight, Italian Caves (map), Lariat, Hook, Protective Clothing, Machete, Net, Rifle, Shovel, Specimen Cage, Tarpaulin. Adjust IDs as needed to match the exact 18 tools on the Tool List page. Cross-reference the Tool List carefully during implementation.

**Step 4: Run tests — expect PASS**

**Step 5: Commit**

```bash
git add src/engine/tools.ts src/engine/__tests__/tools.test.ts
git commit -m "feat: add tool and weapon data from rulebook"
```

---

### Task 2.3: Board topology — Movement Track

The Movement Track is a loop of squares around the board perimeter. Each square has a type and properties. The board has 4 sides with corner squares that have VP gates.

**Files:**
- Create: `src/engine/board.ts`
- Create: `src/engine/__tests__/board.test.ts`

**Step 1: Write the test**

```ts
// src/engine/__tests__/board.test.ts
import { describe, it, expect } from 'vitest'
import { MOVEMENT_TRACK, getSquare, MovementTrackSquareType } from '../board'

describe('Movement Track', () => {
  it('is a loop (last square connects to first)', () => {
    const last = MOVEMENT_TRACK[MOVEMENT_TRACK.length - 1]
    expect(last.next).toBe(0)
  })

  it('has a Start square', () => {
    const start = MOVEMENT_TRACK.find(s => s.isStart)
    expect(start).toBeDefined()
  })

  it('has exactly 4 corner squares with VP requirements', () => {
    const corners = MOVEMENT_TRACK.filter(s => s.isCorner)
    expect(corners).toHaveLength(4)
    corners.forEach(c => {
      expect(c.vpRequired).toBeGreaterThan(0)
    })
  })

  it('contains all 6 action types', () => {
    const types = new Set(MOVEMENT_TRACK.map(s => s.type))
    expect(types).toContain('climbTree')
    expect(types).toContain('findTrail')
    expect(types).toContain('moveCreature')
    expect(types).toContain('experience')
    expect(types).toContain('event')
    expect(types).toContain('findTool')
  })

  it('each square has a movement allowance', () => {
    MOVEMENT_TRACK.forEach(s => {
      expect(s.movementAllowance).toBeGreaterThanOrEqual(0)
    })
  })
})
```

**Step 2: Run test — expect FAIL**

**Step 3: Implement**

Define `MovementTrackSquare` interface and the full track layout. The exact sequence of squares must be derived from the physical board. For now, create a faithful representation based on the rulebook's description of square types and corner VP requirements. The exact ordering and count can be refined when board art is available.

```ts
// src/engine/board.ts
export type MovementTrackSquareType =
  | 'climbTree' | 'findTrail' | 'moveCreature'
  | 'experience' | 'event' | 'findTool' | 'start' | 'corner'

export interface MovementTrackSquare {
  index: number
  type: MovementTrackSquareType
  movementAllowance: number
  hexSymbol?: string
  isStart?: boolean
  isCorner?: boolean
  vpRequired?: number
  next: number
  label?: string
}

// The full track layout — populate from board analysis
// For now, a representative layout that matches the rulebook's structure
export const MOVEMENT_TRACK: MovementTrackSquare[] = buildMovementTrack()

function buildMovementTrack(): MovementTrackSquare[] {
  // TODO: Exact square sequence from board photography
  // Placeholder: 48 squares with correct distribution of types
  // and 4 corners with VP gates at positions 12, 24, 36, 48
  const squares: MovementTrackSquare[] = []
  // ... build out track
  return squares
}

export function getSquare(index: number): MovementTrackSquare {
  return MOVEMENT_TRACK[index]
}
```

The implementing agent should build the full track. Key constraints:
- Start square (where expeditions begin)
- 4 corner squares with escalating VP requirements (the white numbers on the board)
- Each square has one of 6 types determining the action
- Each square has a Movement Allowance (hexes you can move on the Lost World)
- Squares form a complete loop

**Step 4: Run tests — expect PASS**

**Step 5: Commit**

```bash
git add src/engine/board.ts src/engine/__tests__/board.test.ts
git commit -m "feat: add Movement Track topology and square types"
```

---

### Task 2.4: Board topology — Lost World hex map

The inner board is a hex grid with 30 Unexplored Site tiles and several named Landmarks.

**Files:**
- Create: `src/engine/hexMap.ts`
- Create: `src/engine/__tests__/hexMap.test.ts`

**Step 1: Write the test**

```ts
// src/engine/__tests__/hexMap.test.ts
import { describe, it, expect } from 'vitest'
import {
  HEX_MAP, LANDMARKS, getHex, getNeighbors, hexDistance
} from '../hexMap'

describe('Hex Map', () => {
  it('has the correct number of hexes', () => {
    expect(Object.keys(HEX_MAP).length).toBeGreaterThanOrEqual(30)
  })

  it('has all 7 named landmarks', () => {
    const landmarkNames = LANDMARKS.map(l => l.id)
    expect(landmarkNames).toContain('centralLake')
    expect(landmarkNames).toContain('indianCaves')
    expect(landmarkNames).toContain('rockyTract')
    expect(landmarkNames).toContain('pinnacle')
    expect(landmarkNames).toContain('camp')
    expect(landmarkNames).toContain('marsh')
    expect(landmarkNames).toContain('watering place')
  })

  it('Camp is visible from start', () => {
    const camp = HEX_MAP['camp']
    expect(camp.isLandmark).toBe(true)
    expect(camp.initiallyVisible).toBe(true)
  })

  it('each hex knows its neighbors', () => {
    const neighbors = getNeighbors('camp')
    expect(neighbors.length).toBeGreaterThan(0)
    expect(neighbors.length).toBeLessThanOrEqual(6)
  })

  it('hexDistance returns correct distance between adjacent hexes', () => {
    const camp = HEX_MAP['camp']
    const neighbors = getNeighbors('camp')
    expect(hexDistance('camp', neighbors[0])).toBe(1)
  })
})
```

**Step 2: Run test — expect FAIL**

**Step 3: Implement hex map**

Use axial coordinates for hex grid. Key map features from rulebook:
- 7 Landmarks: Central Lake, Indian Caves, Rocky Tract, Pinnacle, Camp, Marsh, Watering Place
- Camp is the starting hex
- 30 Unexplored Site hexes (face-down tiles)
- 6 Lakeshore hexes adjacent to Central Lake
- Landmarks are initially visible on the map
- 4 initially placed creatures: Indians on Indian Caves, Elasmosaurus on Central Lake, Dimetrodon on Marsh, Ankylosaurus on Rocky Tract

```ts
// src/engine/hexMap.ts
export interface HexCoord {
  q: number  // axial column
  r: number  // axial row
}

export interface Hex {
  id: string
  coord: HexCoord
  isLandmark: boolean
  landmarkId?: string
  initiallyVisible: boolean
  isLakeshore?: boolean
  /** Red star = adventure site */
  hasAdventureStar?: boolean
  adventureChartLetter?: string  // A-N
}

// ... hex grid construction, neighbor calculation, distance
```

**Step 4: Run tests — expect PASS**

**Step 5: Commit**

```bash
git add src/engine/hexMap.ts src/engine/__tests__/hexMap.test.ts
git commit -m "feat: add Lost World hex map with landmarks and topology"
```

---

### Task 2.5: Unexplored Site tiles

30 face-down hex tiles that reveal when entered.

**Files:**
- Create: `src/engine/tiles.ts`
- Create: `src/engine/__tests__/tiles.test.ts`

**Step 1: Write the test**

```ts
// src/engine/__tests__/tiles.test.ts
import { describe, it, expect } from 'vitest'
import { UNEXPLORED_TILES, TileType } from '../tiles'

describe('Unexplored Site Tiles', () => {
  it('has exactly 30 tiles', () => {
    expect(UNEXPLORED_TILES).toHaveLength(30)
  })

  it('contains landmarks with red stars', () => {
    const landmarks = UNEXPLORED_TILES.filter(t => t.type === 'landmark')
    expect(landmarks.length).toBeGreaterThan(0)
    landmarks.forEach(l => expect(l.hasRedStar).toBe(true))
  })

  it('contains hazards', () => {
    const hazards = UNEXPLORED_TILES.filter(t => t.type === 'hazard')
    expect(hazards.length).toBeGreaterThan(0)
  })

  it('contains discoveries (Tarpaulin, Lost Map, Rope)', () => {
    const discoveries = UNEXPLORED_TILES.filter(t => t.type === 'discovery')
    const names = discoveries.map(d => d.name)
    expect(names).toContain('Tarpaulin')
    expect(names).toContain('Lost Map')
    expect(names).toContain('Rope')
  })

  it('contains Nothing Here tiles', () => {
    const nothing = UNEXPLORED_TILES.filter(t => t.type === 'nothingHere')
    expect(nothing.length).toBeGreaterThan(0)
  })

  it('contains Shortcut tile', () => {
    const shortcut = UNEXPLORED_TILES.filter(t => t.type === 'shortcut')
    expect(shortcut).toHaveLength(1)
  })
})
```

**Step 2: Run test — expect FAIL**

**Step 3: Implement tiles**

From rulebook section 6:
- **Landmarks** (red star): reveal as Landmark with creature and VP
- **Hazards**: Bamboo Brake, Carnivorous Plant Patch, Lava Pit, Pit Trap — require Expedition to lose next turn
- **Discoveries**: Tarpaulin, Lost Map, Rope, Abandoned Camp (3 tools), Shortcut
- **Nothing Here**: represent time spent without discovery, removed from play

```ts
// src/engine/tiles.ts
export type TileType = 'landmark' | 'hazard' | 'discovery' | 'nothingHere' | 'shortcut'

export interface UnexploredTile {
  id: string
  type: TileType
  name: string
  hasRedStar?: boolean
  creatureId?: string
  vpAward?: number
  hazardEffect?: string
  discoveryItems?: string[]
}

export const UNEXPLORED_TILES: UnexploredTile[] = [
  // 11 Landmarks with red stars and creatures
  // ... (from rulebook: each Landmark tile has a creature and VP value)
  // 4 Hazards
  { id: 'hazard-bamboo', type: 'hazard', name: 'Bamboo Brake', hazardEffect: 'loseTurn' },
  { id: 'hazard-plant', type: 'hazard', name: 'Carnivorous Plant Patch', hazardEffect: 'loseTool' },
  { id: 'hazard-lava', type: 'hazard', name: 'Lava Pit', hazardEffect: 'loseToolOrAlly' },
  { id: 'hazard-pit', type: 'hazard', name: 'Pit Trap', hazardEffect: 'loseTool' },
  // 5 Discoveries
  { id: 'disc-tarpaulin', type: 'discovery', name: 'Tarpaulin' },
  { id: 'disc-lostmap', type: 'discovery', name: 'Lost Map' },
  { id: 'disc-rope', type: 'discovery', name: 'Rope' },
  { id: 'disc-camp', type: 'discovery', name: 'Abandoned Camp', discoveryItems: ['tool', 'tool', 'tool'] },
  { id: 'disc-shortcut', type: 'shortcut', name: 'Shortcut' },
  // Nothing Here tiles
  // ...
]
```

**Step 4: Run tests — expect PASS**

**Step 5: Commit**

```bash
git add src/engine/tiles.ts src/engine/__tests__/tiles.test.ts
git commit -m "feat: add unexplored site tile definitions"
```

---

## Phase 3: Game State and Turn Machine

### Task 3.1: Core GameState type

**Files:**
- Create: `src/engine/gameState.ts`
- Create: `src/engine/__tests__/gameState.test.ts`

**Step 1: Write the test**

```ts
// src/engine/__tests__/gameState.test.ts
import { describe, it, expect } from 'vitest'
import { createInitialGameState, GameState } from '../gameState'

describe('GameState', () => {
  it('creates initial state for 2 players', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    expect(state.players).toHaveLength(2)
    expect(state.currentPlayerIndex).toBe(0)
    expect(state.turnPhase).toBe('rollDice')
    expect(state.turnNumber).toBe(1)
  })

  it('places all players at Start on Movement Track', () => {
    const state = createInitialGameState({ playerCount: 3, aiPlayers: [] })
    state.players.forEach(p => {
      expect(p.movementTrackPosition).toBe(0) // Start square
    })
  })

  it('places all pawns in Camp hex', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.players.forEach(p => {
      expect(p.pawnHexId).toBe('camp')
    })
  })

  it('shuffles and places 30 unexplored tiles', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    expect(state.unexploredTiles).toHaveLength(30)
  })

  it('places initial creatures on landmarks', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    expect(state.creaturePositions['indians']).toBe('indianCaves')
    expect(state.creaturePositions['elasmosaurus']).toBe('centralLake')
    expect(state.creaturePositions['dimetrodon']).toBe('marsh')
    expect(state.creaturePositions['ankylosaurus']).toBe('rockyTract')
  })

  it('shuffles tool markers face down', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    expect(state.toolPile.length).toBe(18)
  })

  it('is fully JSON-serializable', () => {
    const state = createInitialGameState({ playerCount: 4, aiPlayers: [1, 3] })
    const json = JSON.stringify(state)
    const restored = JSON.parse(json) as GameState
    expect(restored.players).toHaveLength(4)
    expect(restored.players[1].isAI).toBe(true)
    expect(restored.players[3].isAI).toBe(true)
  })
})
```

**Step 2: Run test — expect FAIL**

**Step 3: Implement GameState**

```ts
// src/engine/gameState.ts
import { CreatureId } from './creatures'
import { ToolId } from './tools'

export type TurnPhase =
  | 'rollDice'           // Player must roll 2d6
  | 'moveOnTrack'        // Player moves figure on Movement Track
  | 'resolveTrackAction' // Resolve the action on the landed square
  | 'moveOnPlateau'      // Move pawn on Lost World hexes
  | 'resolveEncounter'   // Resolve encounter/adventure in current hex
  | 'endTurn'            // Cleanup, advance to next player

export interface PlayerState {
  id: number
  name: string
  color: string
  isAI: boolean
  victoryPoints: number
  movementTrackPosition: number
  pawnHexId: string
  pawnInCamp: boolean
  experienceCards: string[]
  eventCards: string[]
  tools: ToolId[]
  weapons: { toolId: ToolId; ammoRemaining: number }[]
  allies: string[]
  escapeItems: string[]  // 'lostMap' | 'tarpaulin' | 'rope'
  hasCamera: boolean
  lostTurn: boolean
  currentAdventure: string | null
  currentAdventureFrame: number
  /** Rifle ammo tracking per rifle (indexed) */
  rifleAmmo: number[]
}

export interface GameState {
  players: PlayerState[]
  currentPlayerIndex: number
  turnPhase: TurnPhase
  turnNumber: number
  /** Map from hex ID to placed tile (null = still unexplored) */
  revealedTiles: Record<string, string | null>
  /** Remaining face-down tiles (shuffled) */
  unexploredTiles: string[]
  /** Creature ID -> hex ID */
  creaturePositions: Record<string, string>
  /** Face-down tool pile */
  toolPile: ToolId[]
  /** Experience card draw pile */
  experienceDeck: string[]
  experienceDiscard: string[]
  /** Event card draw pile */
  eventDeck: string[]
  eventDiscard: string[]
  /** Dice roll results for current turn */
  currentDiceRoll: [number, number] | null
  /** Chase track state (if chase in progress) */
  chaseTrack: ChaseState | null
  /** Game over flag */
  gameOver: boolean
  winnerId: number | null
  /** For solitaire mode */
  solitaire: boolean
  maxTurns?: number  // 40 for solitaire
}

export interface ChaseState {
  fleeingPlayerId: number
  pursuingCreatureId: CreatureId
  chaseTrackPosition: number
  creatureChasePosition: number
}

export interface GameSetupOptions {
  playerCount: number
  aiPlayers: number[]  // indices of AI-controlled players
  solitaire?: boolean
}

export function createInitialGameState(options: GameSetupOptions): GameState {
  // Build initial state per rulebook section 2 (PREPARE TO PLAY)
  // ...
}
```

**Step 4: Run tests — expect PASS**

**Step 5: Commit**

```bash
git add src/engine/gameState.ts src/engine/__tests__/gameState.test.ts
git commit -m "feat: add core GameState type and initialization"
```

---

### Task 3.2: Dice rolling

**Files:**
- Create: `src/engine/dice.ts`
- Create: `src/engine/__tests__/dice.test.ts`

**Step 1: Write the test**

```ts
// src/engine/__tests__/dice.test.ts
import { describe, it, expect } from 'vitest'
import { rollDice, rollSingleDie, DiceRoll } from '../dice'

describe('Dice', () => {
  it('rollSingleDie returns 1-6', () => {
    for (let i = 0; i < 100; i++) {
      const result = rollSingleDie()
      expect(result).toBeGreaterThanOrEqual(1)
      expect(result).toBeLessThanOrEqual(6)
    }
  })

  it('rollDice returns two dice summing 2-12', () => {
    for (let i = 0; i < 100; i++) {
      const [d1, d2] = rollDice()
      expect(d1).toBeGreaterThanOrEqual(1)
      expect(d2).toBeGreaterThanOrEqual(1)
      expect(d1 + d2).toBeGreaterThanOrEqual(2)
      expect(d1 + d2).toBeLessThanOrEqual(12)
    }
  })

  it('accepts a custom random function for deterministic testing', () => {
    const fakeRandom = () => 0.5 // always returns 4 (Math.floor(0.5 * 6) + 1 = 4)
    const [d1, d2] = rollDice(fakeRandom)
    expect(d1).toBe(4)
    expect(d2).toBe(4)
  })
})
```

**Step 2-5: Implement, test, commit**

```ts
// src/engine/dice.ts
export type DiceRoll = [number, number]

export function rollSingleDie(random: () => number = Math.random): number {
  return Math.floor(random() * 6) + 1
}

export function rollDice(random: () => number = Math.random): DiceRoll {
  return [rollSingleDie(random), rollSingleDie(random)]
}
```

```bash
git commit -m "feat: add dice rolling with injectable randomness"
```

---

### Task 3.3: Turn state machine

The core turn flow engine that advances through phases.

**Files:**
- Create: `src/engine/turnMachine.ts`
- Create: `src/engine/__tests__/turnMachine.test.ts`

**Step 1: Write the test**

```ts
// src/engine/__tests__/turnMachine.test.ts
import { describe, it, expect } from 'vitest'
import { advanceTurn, TurnAction } from '../turnMachine'
import { createInitialGameState } from '../gameState'

describe('Turn Machine', () => {
  it('starts in rollDice phase', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    expect(state.turnPhase).toBe('rollDice')
  })

  it('rolling dice advances to moveOnTrack', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    const action: TurnAction = { type: 'rollDice', diceRoll: [3, 4] }
    const next = advanceTurn(state, action)
    expect(next.turnPhase).toBe('moveOnTrack')
    expect(next.currentDiceRoll).toEqual([3, 4])
  })

  it('moving on track advances to resolveTrackAction', () => {
    let state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [3, 4] })
    state = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 7 })
    expect(state.turnPhase).toBe('resolveTrackAction')
    expect(state.players[0].movementTrackPosition).toBe(7)
  })

  it('full turn cycle advances to next player', () => {
    let state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    expect(state.currentPlayerIndex).toBe(0)
    // Roll -> Move on track -> Resolve -> Move on plateau -> Resolve encounter -> End
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [2, 3] })
    state = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 5 })
    state = advanceTurn(state, { type: 'resolveTrackAction' })
    state = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'camp' })
    state = advanceTurn(state, { type: 'endTurn' })
    expect(state.currentPlayerIndex).toBe(1)
    expect(state.turnPhase).toBe('rollDice')
  })

  it('skips players who have lost a turn', () => {
    let state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.players[1].lostTurn = true
    // Play through player 0's turn
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [2, 3] })
    state = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 5 })
    state = advanceTurn(state, { type: 'resolveTrackAction' })
    state = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'camp' })
    state = advanceTurn(state, { type: 'endTurn' })
    // Should skip player 1 and go back to player 0
    expect(state.currentPlayerIndex).toBe(0)
    expect(state.players[1].lostTurn).toBe(false) // cleared after skip
  })
})
```

**Step 2: Run test — expect FAIL**

**Step 3: Implement turn machine**

The `advanceTurn` function is a pure function: `(GameState, TurnAction) => GameState`. It never mutates the input. This is the core of the engine.

```ts
// src/engine/turnMachine.ts
import { GameState, TurnPhase } from './gameState'

export type TurnAction =
  | { type: 'rollDice'; diceRoll: [number, number] }
  | { type: 'moveOnTrack'; targetSquare: number }
  | { type: 'resolveTrackAction'; choice?: string }
  | { type: 'moveOnPlateau'; targetHex: string }
  | { type: 'resolveEncounter'; choice?: string }
  | { type: 'endTurn' }
  | { type: 'skipToAdventure' }  // Skip outer track to take adventure instead

export function advanceTurn(state: GameState, action: TurnAction): GameState {
  const next = structuredClone(state)
  // State machine logic per rulebook turn structure
  switch (action.type) {
    case 'rollDice':
      // ...validate phase is 'rollDice', set dice, advance to 'moveOnTrack'
      break
    case 'moveOnTrack':
      // ...validate movement is legal, update position, advance to 'resolveTrackAction'
      break
    // ... etc
  }
  return next
}
```

**Step 4: Run tests — expect PASS**

**Step 5: Commit**

```bash
git commit -m "feat: add turn state machine with phase transitions"
```

---

### Task 3.4: Movement Track movement rules

VP-gated corners, direction restrictions, movement validation.

**Files:**
- Create: `src/engine/movement.ts`
- Create: `src/engine/__tests__/movement.test.ts`

Key rules from rulebook section 5.2:
- Player moves forward by sum of 2 dice
- **Corner VP gates**: Cannot pass a corner square unless you have enough VP. If you don't, you reverse direction, counting the corner as one square
- A player who qualifies to pass a corner must do so (cannot reverse voluntarily)
- An Expedition figure may pass through (to the next side of the board) each corner square only once (even if VP has since been lost)
- Player may move in any direction or combination of directions as long as total doesn't exceed dice sum
- Cannot exceed the number of hexes specified by Movement Track square's Movement Allowance

```ts
// src/engine/__tests__/movement.test.ts
import { describe, it, expect } from 'vitest'
import { getValidTrackMoves, canPassCorner } from '../movement'
import { createInitialGameState } from '../gameState'

describe('Movement Track Rules', () => {
  it('calculates valid positions for a dice roll', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    const moves = getValidTrackMoves(state, 0, 7) // player 0, rolled 7
    expect(moves.length).toBeGreaterThan(0)
    // Should be exactly 7 squares from current position
  })

  it('blocks passage past corner when VP insufficient', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.players[0].victoryPoints = 0
    // Corner requires VP > 0
    expect(canPassCorner(state, 0, 12)).toBe(false) // corner at index 12
  })

  it('forces reverse direction when blocked at corner', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.players[0].victoryPoints = 0
    state.players[0].movementTrackPosition = 10 // near first corner
    const moves = getValidTrackMoves(state, 0, 4)
    // Should only contain positions in reverse direction
    moves.forEach(m => {
      expect(m).toBeLessThan(12) // shouldn't pass corner
    })
  })

  it('allows passage when VP is sufficient', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.players[0].victoryPoints = 10
    expect(canPassCorner(state, 0, 12)).toBe(true)
  })
})
```

**Commit:** `"feat: add Movement Track movement rules with VP-gated corners"`

---

### Task 3.5: Lost World hex movement

Movement on the inner hex map.

**Files:**
- Create: `src/engine/hexMovement.ts`
- Create: `src/engine/__tests__/hexMovement.test.ts`

Key rules:
- Movement Allowance from the Movement Track square determines max hexes
- Can move in any direction or combination of directions
- Cannot move through occupied hexes with hostile creatures (unless attacking)
- Can enter any of the 30 Unexplored hex tiles
- Elasmosaurus restricted to Central Lake hex and 6 Lakeshore hexes
- Need Canoe to enter Central Lake hex (unless on Lakeshore)

```bash
git commit -m "feat: add hex movement with path validation"
```

---

## Phase 4: Movement Track Actions

### Task 4.1: Climb a Tree (section 5.31)

Player can peek at any Unexplored Site tile without revealing it. Must have pawn in Camp (not currently on the Lost World).

### Task 4.2: Find a Trail (section 5.32)

Extra turn: either take another Adventure or move again on Movement Track.

### Task 4.3: Move a Creature (section 5.33)

Move any one visible creature one hex, and/or declare an attack with that creature against an Expedition in the same hex.

### Task 4.4: Experience (section 5.34)

Draw one Experience Card (unless pawn is in Camp — then no card).

### Task 4.5: Event (section 5.35)

Draw one Event Card.

### Task 4.6: Find a Tool (section 5.36)

Draw from Tool pile, add to equipment list. If pile is empty, lose the opportunity.

Each task follows TDD: write test for the action's effect on GameState, implement in `src/engine/trackActions.ts`, commit.

---

## Phase 5: Exploration

### Task 5.1: Tile reveal system (section 6.1)

When entering hex with face-down tile: flip it, resolve per type, hex is no longer Unexplored.

### Task 5.2: Landmark discovery (section 6.11)

Red star = Landmark. Place creature. Record VP ("1 VP"). Red star also = adventure site.

### Task 5.3: Hazard resolution (section 6.12)

Bamboo Brake, Carnivorous Plant Patch — remain face-up as warnings. Lava Pit, Pit Trap — lose Tool or Ally.

### Task 5.4: Discovery tiles (section 6.13)

Tarpaulin, Lost Map, Rope = escape items. Abandoned Camp = 3 tools from pile. Shortcut = extra dice roll on Movement Track.

### Task 5.5: Nothing Here tiles (section 6.14)

Removed from play. Represent time spent without discovery.

---

## Phase 6: Adventures

### Task 6.1: Adventure data model

15 Adventure Charts, each with 14-16 frames. Each frame has an action: draw Experience Card, fight creature, gain VP, trigger Event, etc. Adventures are comic-book style sequences.

**Files:**
- Create: `src/engine/adventures.ts`
- Create: `src/engine/adventureData.ts` (all 15 adventures encoded)

Key rules from section 7:
- Must be on a Landmark hex with red star
- Landmark's letter corresponds to an Adventure Chart (A-N)
- Draw specified Experience Cards before starting
- Move pawn to first numbered Frame
- Each turn: roll die OR play Experience Card, move forward that many frames
- Complete when reaching final frame, or forced out by Event/Chase
- Cannot repeat same Adventure unless forced to abandon it previously
- Camera symbol on frame = VP for filming (only if Expedition has Camera)

### Task 6.2: Adventure state machine

Advancing through frames, resolving frame actions, completing/abandoning adventures.

### Task 6.3: Beyond Final Frame rule (section 7.4)

If forced past final frame, must stay on final frame.

### Task 6.4: Beyond First Frame rule (section 7.5)

If order to move backward past Frame 1, exit Adventure.

---

## Phase 7: Combat

### Task 7.1: Creature combat (section 8.41)

- Creature base strength + 1d6
- Expedition: 1d6 + pawns in hex + weapon dice
- Player chooses weapons before rolling
- Rifle: expend 1 clip per use, adds 1d6 per rifle
- Gas Bomb: auto-defeat creature (single use)
- Max 2 Rifles per single battle
- Win or draw = stay in hex; Loss = flee via Chase Track

### Task 7.2: Expedition vs Expedition combat (section 8.42)

- Winner takes one item (Experience Card, non-weapon Tool, or Event Card) from loser
- Loser returns to Camp, loses next turn
- Draw = neither player loses, no gains

### Task 7.3: Battle strength calculation (section 8.5)

- Base strength from creature figure + 1d6
- Expedition strength: 1d6 + number of pawns + rifle dice
- Higher total wins. Ties = draw.
- Allies fight alongside (add their strength)

### Task 7.4: Chase Track (section 9)

When fleeing:
- Expedition-in-Flight placed on Chase Track Start
- Creature placed 1-3 spaces behind (based on Pursuit Speed)
- Each round: creature moves first (1d6), then Expedition (1d6)
- If creature catches Expedition: stops, loses remaining movement, Expedition abandons 1 Tool/Experience Card/Event Card
- If Expedition reaches Camp: chase ends, all Tools scratched off
- Special spaces: Dinosaur Encounter, Shortcut, Rough Terrain

---

## Phase 8: Cards

### Task 8.1: Experience Card deck

26 cards with special benefits. Can be used for movement (in lieu of dice roll), combat bonuses, or special effects. Max 5 in hand.

### Task 8.2: Event Card deck

34 cards with various effects. Some are Escape items (cards 21, 22, 23). Printed in black = player choice to play; printed in red = must play immediately.

### Task 8.3: Card play mechanics

- Experience Cards: use instead of dice roll, or for special ability
- Event Cards: resolve immediately when red, hold when black
- Escape Event Cards (21, 22, 23) placed face-up as Escape items

---

## Phase 9: Victory and Escape

### Task 9.1: Escape the Plateau (section 13)

- Need 25+ VP
- Need 3 Escape items: Lost Map, Tarpaulin, Rope (tiles or Event Cards 21/22/23)
- Event Card becomes Escape item, displayed face-up
- Move to Landmark hex, complete Escape Adventure
- Win even if starting Adventure with < 25 VP, as long as you finish with 25+
- If < 25 VP at final frame or missing Escape item: not escaped, may retry

### Task 9.2: VP tracking

Track VP from: landmarks discovered, adventures completed, camera filming, creature victories.

---

## Phase 10: React UI Shell

### Task 10.1: App layout and routing

Main menu, game setup screen, in-game view. No router needed — simple state-based view switching.

### Task 10.2: Game setup screen

Choose 1-4 players, name each, toggle human/AI, select colors. Start game button.

### Task 10.3: In-game layout

- Left panel: current player info (VP, cards, tools)
- Center: Canvas board
- Right panel: game log, dice area
- Bottom: action buttons for current phase

### Task 10.4: Dice rolling UI

Animated dice roll, display results, confirm button.

### Task 10.5: Card display components

Experience cards, Event cards, Tool/Weapon cards with details.

---

## Phase 11: Board Rendering (Canvas)

### Task 11.1: Canvas setup and hex grid rendering

Draw the inner hex plateau with proper hex geometry. Use placeholder colors/patterns initially.

### Task 11.2: Movement Track rendering

Draw the outer track as a ring of squares. Show player tokens.

### Task 11.3: Interactive elements

Click hexes to move, hover for info, highlight valid moves.

### Task 11.4: Tile reveal animation

Flip animation for Unexplored Site tiles.

### Task 11.5: Chase Track rendering

Linear track overlay for chase sequences.

---

## Phase 12: AI Players

### Task 12.1: AI action interface

```ts
interface AIDecision {
  chooseTrackMove(state: GameState, validMoves: number[]): number
  chooseHexMove(state: GameState, validHexes: string[]): string
  chooseCombatWeapons(state: GameState, available: ToolId[]): ToolId[]
  chooseAdventure(state: GameState, available: string[]): string | null
}
```

### Task 12.2: Random AI (Phase 1)

Makes legal random choices for every decision point.

### Task 12.3: AI turn integration

When current player is AI, automatically generate and apply decisions with brief delays for readability.

---

## Phase 13: Solitaire Variant

### Task 13.1: Solitaire rules (section 17)

Key differences:
- 40 turn limit (individual moves within Adventure don't count)
- Volcano Event Card = imminent destruction, game ends at 25 VP or plateau destruction
- "Move a Creature" squares treated differently (section 17.3, rule 3)
- Creature movement via Creature Chart dice rolls each turn
- If 40 turns elapse without escape, you lose

### Task 13.2: Creature autonomous movement (section 17.4)

Every time player makes a dice roll on Movement Track:
- Roll on Creature Chart to determine which creature moves
- Roll die for direction (Hex Directional Diagram)
- Creature moves toward player or randomly

---

## Phase 14: Save/Load

### Task 14.1: Auto-save to localStorage

Save after every action. Resume on page reload.

### Task 14.2: Save slots UI

5 named slots with timestamps. Save/load/delete buttons.

---

## Phase 15: Art and Polish

### Task 15.1: Art audit

Create `docs/art-needs.md` tracking every visual asset needed:
- Board background (outer track, inner plateau)
- 30 Unexplored Site tile faces
- Creature illustrations (8 creatures + Indians/Apemen)
- Tool/weapon card art (18 items)
- Experience and Event card art
- Adventure chart frames (15 charts x ~15 frames = ~225 illustrations)
- Player expedition figures
- Dice
- UI chrome (journal textures, borders, fonts)

### Task 15.2: Source available art

Search BoardGameGeek, hobbyist archives for high-res scans of board, cards, adventure charts.

### Task 15.3: Generate missing art via built-in GPT Image

For any assets that can't be sourced from archives, use the **Codex/ChatGPT built-in `imagegen` skill** for AI art generation.
- Use one built-in GPT Image call per distinct asset; no API key or external image MCP
- Queue all assets from `docs/art-needs.md` that are still marked `needed` after Task 15.2
- Style reference: 1980s board game illustration, pulpy Victorian adventure, ink and watercolor
- Generate in batches by category (creatures first, then tiles, then cards, then UI chrome), stopping for review between costly categories
- Review and iterate on generated assets before integrating

### Task 15.4: Victorian journal UI theme

- Aged paper background textures
- Serif display font (e.g., IM Fell English)
- Hand-drawn border flourishes
- Ink-style iconography
- Sepia/amber color palette with jungle green accents

---

## Data Encoding Reference

These exact values must be encoded during implementation. Extracted from the rulebook attachments:

### Creature Chart

| Creature | Strength | Speed |
|----------|----------|-------|
| Pterodactyl | 2 | 3 |
| Dimetrodon | 3 | 3 |
| Arthropleura | 4 | 2 |
| Iguanodon | 4 | 2 |
| Megalosaurus | 5 | 2 |
| Stegosaurus | 5 | 1 |
| Tyrannosaurus | 6 | 1 |
| Apatosaurus | 7 | 1 |
| Indians | X/5 | 2 |
| Apemen | X/5 | 2 |

Indians and Apemen have variable base strength: stronger (parenthesized) when defending their home Landmark (Indian Caves or Apotosaurus).

### Initial Creature Placement

| Creature | Starting Hex |
|----------|-------------|
| Indians | Indian Caves |
| Elasmosaurus | Central Lake |
| Dimetrodon | Marsh |
| Ankylosaurus | Rocky Tract |

### Landmark Adventure Assignments

| Landmark | Adventure Chart |
|----------|----------------|
| Central Lake | C |
| Indian Caves | F |
| Pinnacle | I |
| Rocky Tract | K |

The remaining 11 Landmarks are discovered via Unexplored Sites.

### Tool List (18 tools)

| Tool | Useful In | Category |
|------|-----------|----------|
| Binoculars | Rocky Tract, Central Lake | Tool |
| Rope | — | Tool (also Escape item) |
| Canoe | Apatosaurus, Central Lake | Tool |
| Egg Crate | Tyrannosaurus, Apatosaurus | Tool |
| Fish Tank | Central Lake | Tool |
| Food Stores | Apatosaurus | Tool (set with Flashlight) |
| Gas Bomb | — | Weapon (single use, creatures only) |
| Flashlight | Indian Caves | Tool (set with Food Stores) |
| Italian Caves Map | Indian Caves | Tool |
| Lariat | Event card, various | Tool |
| Hook | Lava Pit | Tool |
| Protective Clothing | — | Tool (set with Horse) |
| Machete | — | Tool |
| Net | — | Tool |
| Rifle | — | Weapon (5 clips) |
| Shovel | — | Tool |
| Specimen Cage | — | Tool |
| Tarpaulin | — | Tool (also Escape item) |

### Escape Items Required

To escape the Lost World, an Expedition needs ALL THREE:
1. **Lost Map** (from Unexplored Site discovery)
2. **Tarpaulin** (from Unexplored Site discovery OR Tool pile)
3. **Rope** (from Unexplored Site discovery OR Tool pile)

Alternatively, Event Cards 21, 22, and 23 can substitute as Escape items.

### Chase Track Special Spaces

| Space | Effect |
|-------|--------|
| Dinosaur Encounter | Summons a dinosaur to distract pursuer; fleeing Expedition escapes to Camp, loses next turn |
| Shortcut | Skip ahead 2 spaces on Chase Track |
| Rough Terrain | Move back 1 space; if creature lands here too, auto-caught |

### Solitaire Rules Summary

- 40 turns to escape with 25+ VP
- Individual moves within an Adventure are NOT counted as "turns"
- If 40 turns pass without escape, you lose
- "Volcano Erupts" Event Card = imminent destruction
- Game ends by destruction if following 11 or 12 Movement Track Dice Roll after Volcano
- "Move a Creature" squares follow different rules (Creature Chart roll)
- Creatures move autonomously each turn via Creature Chart
