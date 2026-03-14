# Initial Tool Selection — Design

## Overview

Before the game begins, each player selects 8 tools for their expedition (max 2 of each). AI players receive a hardcoded default loadout. Selection is open (no secrecy phase).

## Decisions

- **Secrecy**: Skipped — all picks are open (option B)
- **Set handling**: Auto-paired — selecting Hose auto-includes Protective Clothing (and vice versa), counts as 1 pick. Same for Food Stores & Flashlight.
- **AI players**: Hardcoded default loadout (option C)

## Tool Data Fixes

The following corrections to `src/engine/tools.ts` and `docs/rules-reference.md` are required based on the original rulebook:

1. `horse` → `hose` (name "Horse" → "Hose")
2. `italianCavesMap` → `indianCavesMap` (name "Italian Caves Map" → "Indian Caves Map")
3. Add missing tool: `camera` (Camera) — category: tool, useful in most adventures
4. Add missing tool: `pole` (Pole) — category: tool

## Engine Changes

### Validation
- `validateToolSelection(tools: ToolId[]): { valid: boolean; error?: string }` — enforces:
  - Exactly 8 total picks (sets count as 1 pick)
  - Max 2 of each tool
  - Set partners auto-included

### Game Setup Options
- Add `toolSelections?: ToolId[][]` to `GameSetupOptions` — one array per player

### AI Default Loadout
- `AI_DEFAULT_LOADOUT` constant — e.g. 2 rifles, camera, binoculars, machete, specimen cage, net, canoe

## UI: ToolSelection Component

- Inserted between GameSetup and GameView in App flow
- One player selects at a time (step through human players)
- Grid of tools: name, category badge, count selector (0 / 1 / 2)
- Set items displayed as combined entries ("Hose & Protective Clothing")
- Running counter: "X / 8 tools selected"
- Confirm button enabled only at exactly 8
- After all humans confirm, AI auto-assigned, game starts

## App Flow

```
MainMenu → GameSetup → ToolSelection (per human player) → GameView
```
