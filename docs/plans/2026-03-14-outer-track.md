# Outer Track Accuracy Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the procedural outer movement track with a JSON-defined track that matches the original board's outer perimeter order, movement allowances, and layout.

**Architecture:** The outer track becomes a dedicated JSON dataset consumed by both `src/engine/board.ts` and the canvas renderer. Gameplay continues to use sequential indices, while rendering uses normalized layout coordinates and per-space dimensions from the same data source.

**Tech Stack:** React, TypeScript, Vite, Vitest, canvas rendering

---

### Task 1: Add failing engine tests for JSON-backed track layout

**Files:**
- Modify: `src/engine/__tests__/board.test.ts`
- Create: `src/engine/outerTrackLayout.json`

**Step 1: Write the failing tests**

Add assertions in `src/engine/__tests__/board.test.ts` that verify:

- `MOVEMENT_TRACK` is loaded from the JSON layout
- every space has normalized `x`, `y`, `width`, and `height`
- start/corner metadata remains coherent

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/board.test.ts`
Expected: FAIL because the current track objects do not include imported layout metadata.

**Step 3: Create minimal JSON scaffold**

Create `src/engine/outerTrackLayout.json` with the real perimeter entries transcribed from the reference board.

**Step 4: Run test to verify it still fails for missing wiring**

Run: `npm test -- src/engine/__tests__/board.test.ts`
Expected: FAIL because `board.ts` still uses hardcoded track data.

### Task 2: Load the outer track from JSON in the engine

**Files:**
- Modify: `src/engine/board.ts`
- Modify: `src/engine/__tests__/board.test.ts`

**Step 1: Write the minimal implementation**

Refactor `src/engine/board.ts` to:

- import `outerTrackLayout.json`
- define a shared track-entry type that includes layout fields
- export `MOVEMENT_TRACK` by mapping the JSON entries

**Step 2: Run targeted test**

Run: `npm test -- src/engine/__tests__/board.test.ts`
Expected: PASS

### Task 3: Add failing rendering test or helper-level assertion for layout usage

**Files:**
- Modify: `src/canvas/hexRenderer.ts`
- Modify: `src/canvas/BoardCanvas.tsx`
- Create or modify: a focused canvas/helper test if feasible in the current setup

**Step 1: Write the failing test**

Add a focused test around the track layout helper so the renderer must use JSON-provided geometry instead of procedural rectangle spacing.

**Step 2: Run test to verify it fails**

Run: `npm test -- <targeted test>`
Expected: FAIL because track geometry is still algorithmic.

### Task 4: Render track spaces from JSON geometry

**Files:**
- Modify: `src/canvas/hexRenderer.ts`
- Modify: `src/canvas/BoardCanvas.tsx`

**Step 1: Implement minimal renderer changes**

- remove `getTrackSquarePosition()` usage from the board canvas
- compute absolute canvas rectangles from each JSON layout entry
- update hit testing and player-marker placement to use those rectangles
- preserve existing gameplay interactions

**Step 2: Run targeted tests**

Run: `npm test -- src/engine/__tests__/board.test.ts`
Expected: PASS

### Task 5: Verify the full project

**Files:**
- Modify: as needed from prior tasks

**Step 1: Run test suite**

Run: `npm test`
Expected: PASS

**Step 2: Run lint**

Run: `npm run lint`
Expected: PASS
