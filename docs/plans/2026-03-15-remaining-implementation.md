# Remaining Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

> **2026-07-11 update:** Phase 15 is done except the Task 15.4 tail, which — together with the
> unwired subsystems found by the [bug audit](./2026-07-11-bug-audit.md) — moved to the
> [integration & wiring plan](./2026-07-11-integration-and-wiring.md) (Phase 19). **Gameplay
> work should start from that plan**; this document remains current for Phases 16-18 (art/UI).

**Goal:** Complete gameplay correctness (combat TODOs, faithful adventure content from original game), then add art assets and UI polish.

**Architecture:** Existing pure TypeScript engine + React/Canvas UI. All game data lives in JSON files under `src/engine/`. Art assets go in `public/assets/`. Adventure text is extracted from VASSAL module images at `~/Downloads/DOTLW-VASSAL-Module/images/*.png`.

**Tech Stack:** React 18, TypeScript 5, Vite, Vitest, HTML5 Canvas, localStorage, Codex/ChatGPT built-in ImageGen (GPT Image) for art generation.

---

## Phase 15: Gameplay Completeness

### Task 15.1: Fix creature home advantage in combat

The `resolveCombat` function in `combat.ts` hardcodes `isHome = false`. It should check whether the creature is at its home landmark to apply the variable strength bonus for Indians and Apemen.

**Files:**
- Modify: `src/engine/combat.ts:178`
- Create: `src/engine/__tests__/combat-home.test.ts`

**Step 1: Write the failing test**

```ts
// src/engine/__tests__/combat-home.test.ts
import { describe, it, expect } from 'vitest'
import { resolveCombat, calculateCreatureStrength } from '../combat'
import { createInitialGameState } from '../gameState'

describe('Creature home advantage', () => {
  it('Indians have strength 7 when fighting at indianCaves', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    // Place Indians at indianCaves (their starting/home position)
    state.creaturePositions['indians'] = 'indianCaves'
    // Place player at indianCaves to trigger combat
    state.players[0].pawnHexId = 'indianCaves'

    const result = resolveCombat(
      state, 'indians', 0,
      [], // no weapons
      3,  // creature die roll
      [4], // expedition die roll
    )
    // Indians home strength = 7, plus die roll 3 = 10
    expect(result.creatureStrength).toBe(10)
  })

  it('Indians have strength 5 when fighting away from home', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.creaturePositions['indians'] = 'marsh'
    state.players[0].pawnHexId = 'marsh'

    const result = resolveCombat(
      state, 'indians', 0,
      [],
      3,
      [4],
    )
    // Indians normal strength = 5, plus die roll 3 = 8
    expect(result.creatureStrength).toBe(8)
  })

  it('non-variable creatures are unaffected by location', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.creaturePositions['pterodactyl'] = 'indianCaves'
    state.players[0].pawnHexId = 'indianCaves'

    const result = resolveCombat(
      state, 'pterodactyl', 0,
      [],
      3,
      [4],
    )
    // Pterodactyl strength = 2, plus die roll 3 = 5
    expect(result.creatureStrength).toBe(5)
  })
})
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/engine/__tests__/combat-home.test.ts`
Expected: FAIL — Indians home strength should be 10, but returns 8 (because isHome is always false)

**Step 3: Implement the fix**

In `src/engine/combat.ts`, define a home landmark mapping and use it in `resolveCombat`:

```ts
// Add near top of combat.ts, after imports
const CREATURE_HOME_LANDMARKS: Record<string, string> = {
  indians: 'indianCaves',
  apemen: 'apetown', // Apemen's home landmark hex ID
  elasmosaurus: 'centralLake',
  dimetrodon: 'marsh',
  ankylosaurus: 'rockyTract',
}
```

Then replace line 178:
```ts
// OLD:
const isHome = false // TODO: determine from creature position vs landmark

// NEW:
const homeLandmark = CREATURE_HOME_LANDMARKS[attackingCreatureId]
const creatureHex = state.creaturePositions[attackingCreatureId]
const isHome = !!(homeLandmark && creatureHex === homeLandmark)
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/engine/__tests__/combat-home.test.ts`
Expected: PASS

**Step 5: Run full test suite**

Run: `npx vitest run`
Expected: All tests pass

**Step 6: Commit**

```bash
git add src/engine/combat.ts src/engine/__tests__/combat-home.test.ts
git commit -m "fix: apply creature home advantage bonus in combat"
```

---

### Task 15.2: Wire ally usage tracking in combat

The `consumeWeapons` function has a TODO for tracking ally uses. When a player uses an ally in combat, it should be tracked (allies can be used once per adventure).

**Files:**
- Modify: `src/engine/combat.ts:339-341`
- Modify: `src/engine/__tests__/combat.test.ts` (add test)

**Step 1: Write the failing test**

Add to the existing combat test file:

```ts
describe('Ally usage in combat', () => {
  it('removes ally from player after use in combat', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.players[0].allies = ['indianAlly']
    state.players[0].pawnHexId = 'indianCaves'
    state.creaturePositions['pterodactyl'] = 'indianCaves'

    const result = resolveCombat(
      state, 'pterodactyl', 0,
      [{ type: 'ally', allyId: 'indianAlly' }],
      1, // creature die
      [6], // expedition die
    )
    expect(result.state.players[0].allies).not.toContain('indianAlly')
  })
})
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/engine/__tests__/combat.test.ts -t "Ally usage"`
Expected: FAIL — ally is not removed

**Step 3: Implement the fix**

In `consumeWeapons`, replace the TODO:

```ts
} else if (choice.type === 'ally') {
  const idx = player.allies.indexOf(choice.allyId)
  if (idx !== -1) {
    player.allies.splice(idx, 1)
  }
}
```

**Step 4: Run tests**

Run: `npx vitest run`
Expected: All pass

**Step 5: Commit**

```bash
git add src/engine/combat.ts src/engine/__tests__/combat.test.ts
git commit -m "fix: consume ally after use in combat"
```

---

### Task 15.3: Extract adventure text from VASSAL images and update JSONs

The 15 adventure JSONs in `src/engine/adventures/` currently have AI-generated placeholder descriptions that don't match the original 1987 game. The real frame text and actions must be extracted from the VASSAL module adventure chart images.

**Source images:** `~/Downloads/DOTLW-VASSAL-Module/images/{A..O} Adventure.png`

**Process for each adventure (A through O):**

1. Read the VASSAL adventure image
2. Extract from each numbered frame:
   - The frame text (narrative description)
   - The game action (draw experience card, battle creature X, gain VP, event card, lose item, etc.)
   - Whether the frame has a camera symbol (filming opportunity)
   - Whether the frame forces exit, completion, or backward movement
3. Extract from the chart header:
   - Adventure name
   - Number of experience cards drawn at start (the "E: N" notation)
   - Useful tools listed
4. Extract from the chart footer:
   - Completion bonus
5. Update the corresponding JSON file with correct data

**Important:** The adventure engine supports these action types: `nothing`, `gainVP`, `drawExperienceCard`, `drawEventCard`, `battle`, `loseItem`, `exit`, `moveBackward`, `gainAlly`, `filming`. If any frame in the original game requires an action type not in this list, a new action type must be added to `src/engine/adventures.ts`.

**Files:**
- Modify: `src/engine/adventures/A.json` through `src/engine/adventures/O.json`
- Possibly modify: `src/engine/adventures.ts` (if new action types needed)

This task should be done one adventure at a time:

#### Sub-task 15.3a: Adventure A — Apatosaurus Swamp

Read `~/Downloads/DOTLW-VASSAL-Module/images/A Adventure.png`. Extract all frame text and actions. Update `src/engine/adventures/A.json` with:
- Correct frame descriptions from the original game
- Correct action types for each frame
- Correct header info (experience cards drawn, useful tools)
- Camera frame markers
- Completion/exit markers

Commit: `"fix: update Adventure A with original game text and actions"`

#### Sub-task 15.3b: Adventure B — Apetown

Read `~/Downloads/DOTLW-VASSAL-Module/images/B Adventure.png`. Same process.

Commit: `"fix: update Adventure B with original game text and actions"`

#### Sub-task 15.3c: Adventure C — Central Lake

Read `~/Downloads/DOTLW-VASSAL-Module/images/C Adventure.png`. Same process.

Commit: `"fix: update Adventure C with original game text and actions"`

#### Sub-task 15.3d: Adventure D — Geyser

Read `~/Downloads/DOTLW-VASSAL-Module/images/D Adventure.png`. Same process. Note: D is an escape adventure.

Commit: `"fix: update Adventure D with original game text and actions"`

#### Sub-task 15.3e: Adventure E — Iguanodon Glade

Read `~/Downloads/DOTLW-VASSAL-Module/images/E Adventure.png`. Same process.

Commit: `"fix: update Adventure E with original game text and actions"`

#### Sub-task 15.3f: Adventure F — Indian Caves

Read `~/Downloads/DOTLW-VASSAL-Module/images/F Adventure.png`. Same process. Note: F is an escape adventure.

Commit: `"fix: update Adventure F with original game text and actions"`

#### Sub-task 15.3g: Adventure G — Lava Pit

Read `~/Downloads/DOTLW-VASSAL-Module/images/G Adventure.png`. Same process.

Commit: `"fix: update Adventure G with original game text and actions"`

#### Sub-task 15.3h: Adventure H — Phorusrhacos Nest

Read `~/Downloads/DOTLW-VASSAL-Module/images/H Adventure.png`. Same process.

Commit: `"fix: update Adventure H with original game text and actions"`

#### Sub-task 15.3i: Adventure I — Pinnacle

Read `~/Downloads/DOTLW-VASSAL-Module/images/I Adventure.png`. Same process. Note: I is an escape adventure.

Commit: `"fix: update Adventure I with original game text and actions"`

#### Sub-task 15.3j: Adventure J — Pterodactyl Rookery

Read `~/Downloads/DOTLW-VASSAL-Module/images/J Adventure.png`. Same process.

Commit: `"fix: update Adventure J with original game text and actions"`

#### Sub-task 15.3k: Adventure K — Rocky Tract

Read `~/Downloads/DOTLW-VASSAL-Module/images/K Adventure.png`. Same process.

Commit: `"fix: update Adventure K with original game text and actions"`

#### Sub-task 15.3l: Adventure L — Stegosaurus Meadow

Read `~/Downloads/DOTLW-VASSAL-Module/images/L Adventure.png`. Same process.

Commit: `"fix: update Adventure L with original game text and actions"`

#### Sub-task 15.3m: Adventure M — Tree Fern Grove

Read `~/Downloads/DOTLW-VASSAL-Module/images/M Adventure.png`. Same process.

Commit: `"fix: update Adventure M with original game text and actions"`

#### Sub-task 15.3n: Adventure N — Triceratops Hatchery

Read `~/Downloads/DOTLW-VASSAL-Module/images/N Adventure.png`. Same process.

Commit: `"fix: update Adventure N with original game text and actions"`

#### Sub-task 15.3o: Adventure O — Tyrannosaurus Lair

Read `~/Downloads/DOTLW-VASSAL-Module/images/O Adventure.png`. Same process.

Commit: `"fix: update Adventure O with original game text and actions"`

---

### Task 15.4: Verify adventure engine handles all extracted action types

After all 15 adventures are updated, run the full test suite and check for any action types in the JSONs that the engine doesn't handle.

**Files:**
- Possibly modify: `src/engine/adventures.ts` (add new action type cases to the switch)
- Modify: `src/engine/__tests__/adventures.test.ts` (add tests for any new action types)

**Step 1: Run full test suite**

Run: `npx vitest run`

**Step 2: Grep for action types in all adventure JSONs**

```bash
grep -h '"type"' src/engine/adventures/*.json | sort | uniq -c | sort -rn
```

Compare this list against the switch statement in `adventures.ts`. If any types are missing, add handler cases.

**Step 3: Add tests for any new action types**

**Step 4: Commit**

```bash
git commit -m "feat: add engine support for any new adventure action types"
```

---

## Phase 16: Core Art Assets

All new art generation uses the Codex/ChatGPT built-in `imagegen` skill (GPT Image), one call per distinct asset. Style reference: 1980s board game illustration, pulpy Victorian adventure, ink and watercolor. Prompts should follow the patterns established in `docs/art-prompts.md`. Stop for user review between large asset categories so included usage can be measured.

### Task 16.1: Board background art

Generate background artwork for the game board canvas:
- Outer track border/frame (aged parchment with expedition markings)
- Inner plateau background (jungle canopy from above, hex grid overlay)
- Camp hex artwork

**Files:**
- Create: `public/assets/board/track-background.webp`
- Create: `public/assets/board/plateau-background.webp`
- Create: `public/assets/board/camp-hex.webp`
- Modify: `src/canvas/BoardCanvas.tsx` (load and render backgrounds)
- Update: `docs/art-prompts.md` (record prompts used)
- Update: `docs/art-needs.md` (mark as generated)

Commit: `"feat: add board background artwork"`

---

### Task 16.2: Unexplored tile art (30 tiles)

Generate art for the 30 unexplored site tiles. Categories:
- **Tile back** (generic "?" design, jungle motif) — 1 image, reused
- **Landmark faces** (11 tiles: each showing the discovered landmark scene)
- **Hazard faces** (4 tiles: Bamboo Brake, Carnivorous Plants, Lava Pit, Pit Trap)
- **Discovery faces** (5 tiles: Tarpaulin, Lost Map, Rope, Abandoned Camp, Shortcut)
- **Nothing Here faces** (10 tiles: empty jungle scenes, 2-3 variants reused)

**Files:**
- Create: `public/assets/tiles/tile-back.webp`
- Create: `public/assets/tiles/{tileName}.webp` (one per unique face)
- Modify: `src/canvas/hexRenderer.ts` (render tile art on hexes)
- Update: `docs/art-prompts.md` and `docs/art-needs.md`

Commit: `"feat: add unexplored tile artwork"`

---

### Task 16.3: Expedition figure markers

Generate expedition pawn art for the 4 player colors (red, blue, green, yellow) plus a "fleeing" variant for the Chase Track.

**Files:**
- Create: `public/assets/pawns/{color}-pawn.webp` (4 colors)
- Create: `public/assets/pawns/chase-pawn.webp`
- Modify: `src/canvas/BoardCanvas.tsx` (render pawn images instead of colored shapes)
- Update: `docs/art-prompts.md` and `docs/art-needs.md`

Commit: `"feat: add expedition pawn artwork"`

---

### Task 16.4: Card art — experience and event cards

Generate card face designs:
- **26 experience cards**: Each with unique illustration matching its effect
- **34 event cards**: Each with unique illustration matching its event
- **Card backs**: 1 for experience deck, 1 for event deck

Reference the card data in `src/engine/cards.ts` for card names and effects.

**Files:**
- Create: `public/assets/cards/experience/{cardId}.webp` (26 cards + back)
- Create: `public/assets/cards/event/{cardId}.webp` (34 cards + back)
- Modify: `src/components/PlayerPanel.tsx` (show card art in hand display)
- Update: `docs/art-prompts.md` and `docs/art-needs.md`

Commit: `"feat: add experience and event card artwork"`

---

### Task 16.5: Tool and weapon markers

Generate art for all 22 tools/weapons. Reference `src/engine/tools.ts` for the full list.

**Files:**
- Create: `public/assets/tools/{toolId}.webp` (22 items)
- Modify: `src/components/PlayerPanel.tsx` (show tool art)
- Update: `docs/art-prompts.md` and `docs/art-needs.md`

Commit: `"feat: add tool and weapon artwork"`

---

## Phase 17: UI Polish

### Task 17.1: Integrate board art into canvas

Wire up the board background, tile faces, and pawn art from Phase 16 into the canvas rendering pipeline.

**Files:**
- Modify: `src/canvas/BoardCanvas.tsx`
- Modify: `src/canvas/hexRenderer.ts`

**Steps:**
1. Load board background images on canvas init (same pattern as `preloadCreatureIcons`)
2. Draw plateau background before hex grid
3. Draw tile face art for revealed hexes
4. Draw tile back art for unrevealed hexes
5. Replace colored arrow pawns with expedition figure images
6. Test at multiple viewport sizes

Commit: `"feat: integrate board artwork into canvas rendering"`

---

### Task 17.2: Card display polish

Improve card display in PlayerPanel and any card inspection views:
- Show card art thumbnails in hand
- Add hover/click to see full card with art + text
- Style card borders and backgrounds to match Victorian theme

**Files:**
- Modify: `src/components/PlayerPanel.tsx`
- Modify: `src/components/PlayerPanel.module.css`
- Possibly create: `src/components/CardInspector.tsx` + CSS module

Commit: `"feat: polish card display with art and Victorian styling"`

---

### Task 17.3: General UI refinements

Final visual polish pass:
- Paper texture background on panels
- Decorative border flourishes on dialogs
- Adventure panel visual improvements (show frame illustration if available)
- Dice display styling (more period-appropriate)
- Loading/transition animations

**Files:**
- Modify: various component CSS modules
- Possibly add: `public/assets/ui/paper-texture.png`, `public/assets/ui/border-flourish.png`

Commit: `"feat: UI polish pass with textures and flourishes"`

---

## Phase 18: Adventure Illustrations (Low Priority)

Generate frame-by-frame illustrations for all 15 adventure charts using built-in GPT Image. This is ~225 images total and is the lowest priority phase.

### Task 18.1: Generate adventure illustrations

For each adventure (A through O):
1. Read the adventure JSON for frame descriptions
2. Generate an illustration for each frame using the built-in `imagegen` skill
3. Save to `public/assets/adventures/{chartId}/frame-{N}.webp`
4. Style: 1980s comic book panel, black ink on warm paper, pulpy adventure illustration

**Files:**
- Create: `public/assets/adventures/{A..O}/frame-{1..16}.webp` (~225 images)
- Modify: `src/components/AdventurePanel.tsx` (display frame illustrations)
- Modify: `src/components/AdventurePanel.module.css`
- Update: `docs/art-prompts.md` and `docs/art-needs.md`

Process in batches by adventure chart. Commit after each adventure:
```bash
git commit -m "feat: add illustrations for Adventure {X} — {Name}"
```

---

## Updated PROGRESS.md Checklist

All tasks in this plan are complete (see [`PROGRESS.md`](./PROGRESS.md), Phases 15-18). The checklist as originally added:

```markdown
## Phase 15: Gameplay Completeness
- [x] Task 15.1: Fix creature home advantage in combat
- [x] Task 15.2: Wire ally usage tracking in combat
- [x] Task 15.3: Extract adventure text from VASSAL images (15 adventures)
- [x] Task 15.4: Verify adventure engine handles all action types

## Phase 16: Core Art Assets
- [x] Task 16.1: Board background art
- [x] Task 16.2: Unexplored tile art (30 tiles)
- [x] Task 16.3: Expedition figure markers
- [x] Task 16.4: Card art (26 experience + 34 event)
- [x] Task 16.5: Tool and weapon markers (22 items)

## Phase 17: UI Polish
- [x] Task 17.1: Integrate board art into canvas
- [x] Task 17.2: Card display polish
- [x] Task 17.3: General UI refinements

## Phase 18: Adventure Illustrations (Low Priority)
- [x] Task 18.1: Generate adventure frame illustrations (231 images)
```
