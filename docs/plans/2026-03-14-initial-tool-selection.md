# Initial Tool Selection Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add the pre-game tool selection phase where each player picks 8 tools before the game begins, matching the original Avalon Hill rulebook (section 2.6).

**Architecture:** New `ToolSelection` component inserted between `GameSetup` and `GameView` in App.tsx. Engine gets a `validateToolSelection` function and `GameSetupOptions` gains a `toolSelections` field. Tool data corrections (hose, indianCavesMap, camera, pick) are done first as a prerequisite.

**Tech Stack:** React 18, TypeScript, CSS Modules, Vitest

---

### Task 1: Fix tool data — rename horse → hose

**Files:**
- Modify: `src/engine/tools.ts`
- Modify: `src/engine/__tests__/tools.test.ts`
- Modify: `src/engine/adventureData.ts` (if referenced)

**Step 1: Update tools.ts**

In `src/engine/tools.ts`, rename the `horse` key and all references:

```typescript
// In the ToolId type, replace 'horse' with 'hose'
export type ToolId =
  | ...
  | 'hose'     // was 'horse'
  | ...

// In the TOOLS record, rename the entry:
hose: {
  id: 'hose',
  name: 'Hose',
  category: 'tool',
  maxCount: 2,
  usefulIn: ['geyser', 'specimenMeadow', 'tyrannosaurus'],
  setWith: 'protectiveClothing',
},

// Update protectiveClothing.setWith:
protectiveClothing: {
  ...
  setWith: 'hose',   // was 'horse'
},
```

**Step 2: Update tests**

In `src/engine/__tests__/tools.test.ts`, update the set pairing test (line 44):

```typescript
it('Hose and Protective Clothing are sets', () => {
  const hose = getTool('hose')
  const protectiveClothing = getTool('protectiveClothing')
  expect(hose.setWith).toBe('protectiveClothing')
  expect(protectiveClothing.setWith).toBe('hose')
})
```

**Step 3: Update adventureData.ts**

Search for any `'horse'` references in `src/engine/adventureData.ts` and replace with `'hose'`.

**Step 4: Run tests**

Run: `npx vitest run src/engine/__tests__/tools.test.ts`
Expected: All tests pass.

**Step 5: Commit**

```bash
git add src/engine/tools.ts src/engine/__tests__/tools.test.ts src/engine/adventureData.ts
git commit -m "fix: rename horse to hose in tool data (matches original rulebook)"
```

---

### Task 2: Fix tool data — rename italianCavesMap → indianCavesMap

**Files:**
- Modify: `src/engine/tools.ts`
- Modify: `src/engine/__tests__/tools.test.ts`
- Modify: `src/engine/adventureData.ts` (lines 180-181 reference `italianCavesMap`)

**Step 1: Update tools.ts**

In the `ToolId` type, replace `'italianCavesMap'` with `'indianCavesMap'`. In the `TOOLS` record:

```typescript
indianCavesMap: {
  id: 'indianCavesMap',
  name: 'Indian Caves Map',
  category: 'tool',
  maxCount: 2,
  usefulIn: ['indianCaves'],
},
```

**Step 2: Update adventureData.ts**

Replace `'italianCavesMap'` with `'indianCavesMap'` on lines 180-181.

**Step 3: Update tests**

In `src/engine/__tests__/tools.test.ts`, update the test at line 121:

```typescript
it('Indian Caves Map is useful in Indian Caves', () => {
  const map = getTool('indianCavesMap')
  expect(map.usefulIn).toContain('indianCaves')
})
```

**Step 4: Run tests**

Run: `npx vitest run src/engine/__tests__/tools.test.ts`
Expected: All tests pass.

**Step 5: Commit**

```bash
git add src/engine/tools.ts src/engine/__tests__/tools.test.ts src/engine/adventureData.ts
git commit -m "fix: rename italianCavesMap to indianCavesMap (matches original rulebook)"
```

---

### Task 3: Add missing tools — camera and pick

**Files:**
- Modify: `src/engine/tools.ts`
- Modify: `src/engine/__tests__/tools.test.ts`
- Modify: `src/engine/gameState.ts` (remove `hasCamera` boolean, derive from tools array)

**Step 1: Write failing tests**

Add to `src/engine/__tests__/tools.test.ts`:

```typescript
it('Camera is a tool', () => {
  const camera = getTool('camera')
  expect(camera.category).toBe('tool')
  expect(camera.name).toBe('Camera')
})

it('Pick is a tool useful in Lava Pit', () => {
  const pick = getTool('pick')
  expect(pick.category).toBe('tool')
  expect(pick.usefulIn).toContain('lavaPit')
})

// Update the total count test:
it('has the correct number of tools (21 individual items)', () => {
  const toolIds = Object.keys(TOOLS)
  expect(toolIds).toHaveLength(21)
})
```

**Step 2: Run tests to verify they fail**

Run: `npx vitest run src/engine/__tests__/tools.test.ts`
Expected: FAIL — `camera` and `pick` not found, count is 19 not 21.

**Step 3: Add camera and pick to tools.ts**

Add `'camera'` and `'pick'` to the `ToolId` union type. Add entries to `TOOLS`:

```typescript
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
```

**Step 4: Remove hasCamera from PlayerState**

In `src/engine/gameState.ts`, remove the `hasCamera: boolean` field from `PlayerState` (line 49) and remove `hasCamera: false` from the initialization (line 149). Camera ownership is now determined by checking `player.tools.includes('camera')`.

Search for all uses of `hasCamera` in the codebase and replace with `player.tools.includes('camera')`.

**Step 5: Run tests**

Run: `npx vitest run src/engine/__tests__/tools.test.ts`
Expected: All tests pass.

**Step 6: Run full test suite**

Run: `npx vitest run`
Expected: All tests pass (no broken references to `hasCamera`).

**Step 7: Commit**

```bash
git add src/engine/tools.ts src/engine/__tests__/tools.test.ts src/engine/gameState.ts
git commit -m "feat: add camera and pick tools, remove hasCamera boolean"
```

---

### Task 4: Add tool selection validation to engine

**Files:**
- Modify: `src/engine/tools.ts` (add validation function + AI default loadout)
- Create: `src/engine/__tests__/toolSelection.test.ts`

**Step 1: Write failing tests**

Create `src/engine/__tests__/toolSelection.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { validateToolSelection, AI_DEFAULT_LOADOUT } from '../tools'
import type { ToolId } from '../tools'

describe('validateToolSelection', () => {
  it('accepts a valid 8-tool selection', () => {
    const tools: ToolId[] = ['rifle', 'rifle', 'binoculars', 'camera', 'machete', 'net', 'canoe', 'specimenCage']
    const result = validateToolSelection(tools)
    expect(result.valid).toBe(true)
  })

  it('rejects fewer than 8 picks', () => {
    const tools: ToolId[] = ['rifle', 'binoculars']
    const result = validateToolSelection(tools)
    expect(result.valid).toBe(false)
    expect(result.error).toMatch(/8/)
  })

  it('rejects more than 8 picks', () => {
    const tools: ToolId[] = ['rifle', 'rifle', 'binoculars', 'camera', 'machete', 'net', 'canoe', 'specimenCage', 'shovel']
    const result = validateToolSelection(tools)
    expect(result.valid).toBe(false)
  })

  it('rejects more than 2 of the same tool', () => {
    const tools: ToolId[] = ['rifle', 'rifle', 'rifle', 'binoculars', 'camera', 'machete', 'net', 'canoe']
    const result = validateToolSelection(tools)
    expect(result.valid).toBe(false)
    expect(result.error).toMatch(/2/)
  })

  it('counts a set (hose) as 1 pick but includes both items', () => {
    // hose+protectiveClothing = 1 pick, so 7 more individual picks = 8 total
    const tools: ToolId[] = ['hose', 'rifle', 'rifle', 'binoculars', 'camera', 'machete', 'net', 'canoe']
    const result = validateToolSelection(tools)
    expect(result.valid).toBe(true)
    // The expanded list should contain both hose and protectiveClothing
    expect(result.expandedTools).toContain('hose')
    expect(result.expandedTools).toContain('protectiveClothing')
  })

  it('counts foodStores+flashlight set as 1 pick', () => {
    const tools: ToolId[] = ['foodStores', 'rifle', 'rifle', 'binoculars', 'camera', 'machete', 'net', 'canoe']
    const result = validateToolSelection(tools)
    expect(result.valid).toBe(true)
    expect(result.expandedTools).toContain('foodStores')
    expect(result.expandedTools).toContain('flashlight')
  })

  it('rejects escape items (rope, tarpaulin) — these are found, not selected', () => {
    const tools: ToolId[] = ['rope', 'rifle', 'binoculars', 'camera', 'machete', 'net', 'canoe', 'specimenCage']
    const result = validateToolSelection(tools)
    expect(result.valid).toBe(false)
    expect(result.error).toMatch(/escape/)
  })
})

describe('AI_DEFAULT_LOADOUT', () => {
  it('is a valid 8-tool selection', () => {
    const result = validateToolSelection(AI_DEFAULT_LOADOUT)
    expect(result.valid).toBe(true)
  })
})
```

**Step 2: Run tests to verify they fail**

Run: `npx vitest run src/engine/__tests__/toolSelection.test.ts`
Expected: FAIL — `validateToolSelection` and `AI_DEFAULT_LOADOUT` not exported.

**Step 3: Implement validateToolSelection and AI_DEFAULT_LOADOUT**

Add to `src/engine/tools.ts`:

```typescript
export interface ToolSelectionResult {
  valid: boolean
  error?: string
  expandedTools?: ToolId[]  // includes set partners
}

/**
 * Tools that can be selected during outfitting.
 * Escape items (rope, tarpaulin) are found during play, not selected.
 */
export const SELECTABLE_TOOLS: ToolId[] = (Object.values(TOOLS) as Tool[])
  .filter((t) => !t.isEscapeItem)
  .map((t) => t.id)

/**
 * Tools that represent a set (pick one, get both). Maps each set member to its partner.
 * Only one member of the set should appear in the selection — the partner is auto-included.
 */
export const TOOL_SETS: Partial<Record<ToolId, ToolId>> = {}
// Built from setWith data
for (const tool of Object.values(TOOLS) as Tool[]) {
  if (tool.setWith) {
    TOOL_SETS[tool.id] = tool.setWith
  }
}

/**
 * The "primary" member of each set — used to display sets as single items in the UI.
 * We pick the first alphabetically.
 */
export const SET_PRIMARY_TOOLS: ToolId[] = []
const seenSets = new Set<string>()
for (const tool of Object.values(TOOLS) as Tool[]) {
  if (tool.setWith) {
    const key = [tool.id, tool.setWith].sort().join(':')
    if (!seenSets.has(key)) {
      seenSets.add(key)
      SET_PRIMARY_TOOLS.push([tool.id, tool.setWith].sort()[0] as ToolId)
    }
  }
}

export function validateToolSelection(picks: ToolId[]): ToolSelectionResult {
  // Check for escape items
  for (const pick of picks) {
    const tool = TOOLS[pick]
    if (tool.isEscapeItem) {
      return { valid: false, error: `${tool.name} is an escape item and cannot be selected` }
    }
  }

  // Count picks (sets count as 1)
  let pickCount = 0
  const counts: Partial<Record<ToolId, number>> = {}
  const expandedTools: ToolId[] = []

  for (const pick of picks) {
    // Count this tool
    counts[pick] = (counts[pick] ?? 0) + 1
    if (counts[pick]! > 2) {
      return { valid: false, error: `Cannot take more than 2 of ${TOOLS[pick].name}` }
    }

    expandedTools.push(pick)

    // If it has a set partner, auto-include the partner
    const partner = TOOL_SETS[pick]
    if (partner) {
      expandedTools.push(partner)
    }

    pickCount++
  }

  if (pickCount !== 8) {
    return { valid: false, error: `Must select exactly 8 tools (selected ${pickCount})` }
  }

  return { valid: true, expandedTools }
}

export const AI_DEFAULT_LOADOUT: ToolId[] = [
  'rifle', 'rifle', 'camera', 'binoculars', 'machete', 'specimenCage', 'net', 'canoe',
]
```

**Step 4: Run tests**

Run: `npx vitest run src/engine/__tests__/toolSelection.test.ts`
Expected: All tests pass.

**Step 5: Commit**

```bash
git add src/engine/tools.ts src/engine/__tests__/toolSelection.test.ts
git commit -m "feat: add tool selection validation and AI default loadout"
```

---

### Task 5: Update GameSetupOptions and createInitialGameState

**Files:**
- Modify: `src/engine/gameState.ts`

**Step 1: Add toolSelections to GameSetupOptions**

```typescript
export interface GameSetupOptions {
  playerCount: number
  aiPlayers: number[]
  playerNames?: string[]
  solitaire?: boolean
  toolSelections?: ToolId[][]  // one array per player (picks, not expanded)
}
```

Import `AI_DEFAULT_LOADOUT`, `validateToolSelection` from `./tools`.

**Step 2: Apply tool selections in createInitialGameState**

In the player creation loop (line 132), after creating each player, apply their tool selection:

```typescript
// After the players array is created, apply tool selections
if (options.toolSelections) {
  for (let i = 0; i < players.length; i++) {
    const picks = options.toolSelections[i] ?? AI_DEFAULT_LOADOUT
    const result = validateToolSelection(picks)
    if (result.valid && result.expandedTools) {
      players[i].tools = result.expandedTools
      // Initialize rifle ammo
      players[i].rifleAmmo = picks
        .filter((t) => t === 'rifle')
        .map(() => 5)
    }
  }
}
```

**Step 3: Also exclude camera from the tool pile**

In `createShuffledToolPile()` (line 120), also filter out `camera` and `pick` since these are starting equipment choices, not discoverable markers. Actually — keep the existing filter logic as-is; the tool pile represents physical markers found on the board, which is a separate set from starting tools. No change needed here.

**Step 4: Run full test suite**

Run: `npx vitest run`
Expected: All tests pass.

**Step 5: Commit**

```bash
git add src/engine/gameState.ts
git commit -m "feat: apply tool selections during game initialization"
```

---

### Task 6: Create ToolSelection component

**Files:**
- Create: `src/components/ToolSelection.tsx`
- Create: `src/components/ToolSelection.module.css`

**Step 1: Create the CSS module**

Create `src/components/ToolSelection.module.css`:

```css
.container {
  composes: centeredScreen from '../styles/common.module.css';
}

.card {
  background: linear-gradient(to bottom, var(--color-parchment-light), var(--color-parchment));
  border-radius: 8px;
  padding: 36px 44px;
  max-width: 640px;
  width: 90%;
  box-shadow: 0 8px 32px var(--color-shadow);
  border: 3px double var(--color-gold);
}

.title {
  font-family: var(--font-heading);
  font-size: 24px;
  color: var(--color-dark-brown);
  margin: 0 0 4px;
  text-align: center;
}

.subtitle {
  font-family: var(--font-body);
  font-size: 15px;
  color: var(--color-gold);
  text-align: center;
  margin: 0 0 24px;
}

.toolGrid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 24px;
}

.toolRow {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  background: rgba(255, 255, 255, 0.3);
  border-radius: 4px;
  border: 1px solid var(--color-gold-light);
}

.toolName {
  flex: 1;
  font-family: var(--font-body);
  font-size: 14px;
  color: var(--color-dark-brown);
}

.toolCategory {
  font-family: var(--font-heading);
  font-size: 11px;
  color: var(--color-white);
  background: var(--color-jungle-green);
  padding: 1px 6px;
  border-radius: 3px;
}

.toolCategoryWeapon {
  background: var(--color-danger-red);
}

.countSelector {
  display: flex;
  gap: 4px;
}

.countBtn {
  width: 28px;
  height: 28px;
  font-size: 14px;
  font-family: var(--font-heading);
  background: var(--color-parchment-dark);
  border: 1px solid var(--color-gold);
  border-radius: 3px;
  color: var(--color-dark-brown);
  cursor: pointer;
}

.countBtnActive {
  background: var(--color-dark-brown);
  color: var(--color-parchment);
}

.footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.pickCount {
  font-family: var(--font-heading);
  font-size: 16px;
  color: var(--color-gold);
}

.pickCountFull {
  color: var(--color-jungle-green);
}

.pickCountOver {
  color: var(--color-danger-red);
}

.confirmButton {
  composes: btnVictorian from '../styles/common.module.css';
  font-size: 15px;
  padding: 10px 28px;
}

.confirmButtonDisabled {
  composes: btnDisabled from '../styles/common.module.css';
}
```

**Step 2: Create the component**

Create `src/components/ToolSelection.tsx`:

```tsx
import { useState } from 'react'
import { TOOLS, SELECTABLE_TOOLS, type ToolId } from '../engine/tools'
import styles from './ToolSelection.module.css'

interface ToolSelectionProps {
  playerName: string
  playerColor: string
  onConfirm: (picks: ToolId[]) => void
}

/**
 * Build a display list of tools. Set partners are merged into one row.
 * Returns array of { id: ToolId, name: string, category, isSet: boolean }.
 */
function getDisplayTools() {
  const seen = new Set<ToolId>()
  const display: { id: ToolId; name: string; category: string; isSet: boolean }[] = []

  for (const id of SELECTABLE_TOOLS) {
    if (seen.has(id)) continue
    const tool = TOOLS[id]

    if (tool.setWith && SELECTABLE_TOOLS.includes(tool.setWith)) {
      const partner = TOOLS[tool.setWith]
      seen.add(id)
      seen.add(tool.setWith)
      display.push({
        id,
        name: `${tool.name} & ${partner.name}`,
        category: tool.category,
        isSet: true,
      })
    } else {
      seen.add(id)
      display.push({
        id,
        name: tool.name,
        category: tool.category,
        isSet: false,
      })
    }
  }

  return display
}

export function ToolSelection({ playerName, playerColor, onConfirm }: ToolSelectionProps) {
  const [counts, setCounts] = useState<Partial<Record<ToolId, number>>>({})
  const displayTools = getDisplayTools()

  const totalPicks = Object.values(counts).reduce((sum, c) => sum + (c ?? 0), 0)

  const setCount = (toolId: ToolId, count: number) => {
    setCounts((prev) => ({ ...prev, [toolId]: count }))
  }

  const handleConfirm = () => {
    const picks: ToolId[] = []
    for (const [id, count] of Object.entries(counts)) {
      for (let i = 0; i < (count ?? 0); i++) {
        picks.push(id as ToolId)
      }
    }
    onConfirm(picks)
  }

  const isFull = totalPicks === 8
  const isOver = totalPicks > 8

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <h2 className={styles.title}>
          Outfit Your Expedition
        </h2>
        <p className={styles.subtitle}>
          <span style={{ color: playerColor, fontWeight: 'bold' }}>{playerName}</span>
          {' — select 8 tools (max 2 of each)'}
        </p>

        <div className={styles.toolGrid}>
          {displayTools.map((dt) => (
            <div key={dt.id} className={styles.toolRow}>
              <span className={styles.toolName}>
                {dt.name}
              </span>
              <span className={`${styles.toolCategory} ${dt.category === 'weapon' ? styles.toolCategoryWeapon : ''}`}>
                {dt.category}
              </span>
              <div className={styles.countSelector}>
                {[0, 1, 2].map((n) => (
                  <button
                    key={n}
                    className={`${styles.countBtn} ${(counts[dt.id] ?? 0) === n ? styles.countBtnActive : ''}`}
                    onClick={() => setCount(dt.id, n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className={styles.footer}>
          <span className={`${styles.pickCount} ${isFull ? styles.pickCountFull : ''} ${isOver ? styles.pickCountOver : ''}`}>
            {totalPicks} / 8 tools
          </span>
          <button
            className={`${styles.confirmButton} ${!isFull || isOver ? styles.confirmButtonDisabled : ''}`}
            disabled={!isFull || isOver}
            onClick={handleConfirm}
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  )
}
```

**Step 3: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: No type errors.

**Step 4: Commit**

```bash
git add src/components/ToolSelection.tsx src/components/ToolSelection.module.css
git commit -m "feat: add ToolSelection component for pre-game outfitting"
```

---

### Task 7: Wire ToolSelection into App flow

**Files:**
- Modify: `src/App.tsx`

**Step 1: Add toolSelection view state**

Update `App.tsx` to add a `'toolSelection'` view between setup and playing:

```tsx
import { useState } from 'react'
import { MainMenu } from './components/MainMenu'
import { GameSetup } from './components/GameSetup'
import { ToolSelection } from './components/ToolSelection'
import { GameView } from './components/GameView'
import { useGameController } from './hooks/useGameController'
import { AI_DEFAULT_LOADOUT } from './engine/tools'
import { PLAYER_COLOR_MAP } from './styles/theme'
import type { GameSetupOptions, PlayerColor } from './engine/gameState'
import type { ToolId } from './engine/tools'

const PLAYER_COLORS: PlayerColor[] = ['red', 'blue', 'green', 'yellow']

type AppView = 'menu' | 'setup' | 'toolSelection' | 'playing'

function App() {
  const [view, setView] = useState<AppView>('menu')
  const {
    gameState, startGame, dispatch, rollDice, loadGame, hasExistingSave,
    validTrackMoves, validHexMoves,
  } = useGameController()

  // Track setup options and tool selections between views
  const [pendingSetup, setPendingSetup] = useState<GameSetupOptions | null>(null)
  const [toolSelections, setToolSelections] = useState<ToolId[][]>([])
  const [currentSelectingPlayer, setCurrentSelectingPlayer] = useState(0)

  const handleNewGame = () => {
    setView('setup')
  }

  const handleStartGame = (options: GameSetupOptions) => {
    setPendingSetup(options)
    setToolSelections([])

    // Find first human player
    const aiSet = new Set(options.aiPlayers)
    const firstHuman = Array.from({ length: options.playerCount }, (_, i) => i)
      .find((i) => !aiSet.has(i))

    if (firstHuman === undefined) {
      // All AI — skip tool selection, use defaults for everyone
      const allDefaults = Array.from({ length: options.playerCount }, () => AI_DEFAULT_LOADOUT)
      startGame({ ...options, toolSelections: allDefaults })
      setView('playing')
    } else {
      setCurrentSelectingPlayer(firstHuman)
      setView('toolSelection')
    }
  }

  const handleToolConfirm = (picks: ToolId[]) => {
    if (!pendingSetup) return
    const aiSet = new Set(pendingSetup.aiPlayers)

    const newSelections = [...toolSelections]
    newSelections[currentSelectingPlayer] = picks

    // Find next human player
    let nextHuman: number | undefined
    for (let i = currentSelectingPlayer + 1; i < pendingSetup.playerCount; i++) {
      if (!aiSet.has(i)) {
        nextHuman = i
        break
      }
    }

    if (nextHuman !== undefined) {
      setToolSelections(newSelections)
      setCurrentSelectingPlayer(nextHuman)
    } else {
      // All humans done — fill in AI defaults and start
      const finalSelections: ToolId[][] = []
      for (let i = 0; i < pendingSetup.playerCount; i++) {
        finalSelections[i] = aiSet.has(i) ? AI_DEFAULT_LOADOUT : newSelections[i]
      }
      startGame({ ...pendingSetup, toolSelections: finalSelections })
      setView('playing')
    }
  }

  const handleBackToMenu = () => {
    setView('menu')
  }

  switch (view) {
    case 'menu':
      return (
        <MainMenu
          onNewGame={handleNewGame}
          onLoadGame={(state) => {
            loadGame(state)
            setView('playing')
          }}
          hasExistingSave={hasExistingSave}
        />
      )

    case 'setup':
      return <GameSetup onStart={handleStartGame} onBack={handleBackToMenu} />

    case 'toolSelection': {
      if (!pendingSetup) {
        setView('menu')
        return null
      }
      const playerName = pendingSetup.playerNames?.[currentSelectingPlayer] ?? `Expedition ${currentSelectingPlayer + 1}`
      const playerColor = PLAYER_COLOR_MAP[PLAYER_COLORS[currentSelectingPlayer]]
      return (
        <ToolSelection
          playerName={playerName}
          playerColor={playerColor}
          onConfirm={handleToolConfirm}
        />
      )
    }

    case 'playing':
      if (!gameState) {
        setView('menu')
        return null
      }
      return (
        <GameView
          gameState={gameState}
          validTrackMoves={validTrackMoves}
          validHexMoves={validHexMoves}
          onRollDice={rollDice}
          onDispatch={dispatch}
          onLoadGame={loadGame}
        />
      )
  }
}

export default App
```

**Step 2: Verify it compiles and runs**

Run: `npx tsc --noEmit && npx vite build`
Expected: No errors.

**Step 3: Commit**

```bash
git add src/App.tsx
git commit -m "feat: wire tool selection phase into app flow between setup and game"
```

---

### Task 8: Fix rules-reference.md

**Files:**
- Modify: `docs/rules-reference.md`

**Step 1: Fix all tool name errors**

In `docs/rules-reference.md`:
- Replace `Horse` with `Hose` everywhere (lines 378, 385, and the Tool List table)
- Replace `Italian Caves Map` with `Indian Caves Map` (line 375)
- Add Camera and Pick to the Tool List table
- Fix `Food Stores & Appetizers` name in the tool list if needed
- Verify the Landmarks: Useful Tools table matches the original (page 8 of the PDF)

**Step 2: Commit**

```bash
git add docs/rules-reference.md
git commit -m "fix: correct tool names in rules reference to match original rulebook"
```

---

### Task 9: Manual smoke test

**Step 1: Start dev server**

Run: `npx vite dev`

**Step 2: Test the flow**

1. Click "New Game"
2. Set up 2 players (1 human, 1 AI)
3. Verify the tool selection screen appears for the human player
4. Select 8 tools using the count buttons
5. Verify the counter shows "8 / 8 tools"
6. Click Confirm
7. Verify the game starts and the player's tools appear in the sidebar panel
8. Verify set items (Hose & Protective Clothing) both appear when selected

**Step 3: Test edge cases**

- Try to confirm with fewer than 8 tools — button should be disabled
- Select 2 of a set tool — verify it counts as 2 picks
- Verify AI player skips tool selection and starts with default loadout
