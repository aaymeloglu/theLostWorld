# Corner Direction Marker Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add always-visible arrow-and-VP markers to the four corner spaces on the outer track so players can see the post-corner movement direction at a glance.

**Architecture:** Keep the change in the canvas renderer. Add a small pure helper for corner-direction mapping, cover it with focused tests, then render a responsive corner-only overlay from the existing `MovementTrackSquare` metadata inside the track-square drawing path.

**Tech Stack:** React, TypeScript, Vite, Vitest, canvas rendering

---

### Task 1: Add failing tests for corner-direction mapping

**Files:**
- Modify: `src/engine/__tests__/board.test.ts`
- Modify: `src/engine/board.ts`

**Step 1: Write the failing test**

Add a test that expects a new exported helper to map the four corner indices to `left`, `up`, `right`, and `down`, and return `null` for non-corner spaces.

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/board.test.ts`
Expected: FAIL because the helper does not exist yet.

**Step 3: Write minimal implementation**

Add the helper in `src/engine/board.ts` using the existing track indices `0`, `9`, `18`, and `27`.

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/board.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/engine/board.ts src/engine/__tests__/board.test.ts
git commit -m "test: cover corner direction mapping"
```

### Task 2: Render the corner direction marker

**Files:**
- Modify: `src/canvas/hexRenderer.ts`
- Modify: `src/engine/board.ts`

**Step 1: Write the failing test**

Extend the board test to assert the helper values used by the renderer, keeping the renderer logic anchored to stable track metadata.

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/board.test.ts`
Expected: FAIL if the expected mapping or exported type is not yet present.

**Step 3: Write minimal implementation**

Add a `drawCornerDirectionMarker(...)` helper in `src/canvas/hexRenderer.ts`, render it from `drawTrackSquare(...)` when `square.isCorner` is true, and use the board helper to determine arrow orientation. Keep the existing label and movement badge intact.

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/board.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/canvas/hexRenderer.ts src/engine/board.ts src/engine/__tests__/board.test.ts
git commit -m "feat: add corner direction markers"
```

### Task 3: Verify the UI change

**Files:**
- Verify: `src/canvas/BoardCanvas.tsx`
- Verify: `src/canvas/hexRenderer.ts`

**Step 1: Run targeted automated tests**

Run: `npm test -- src/engine/__tests__/board.test.ts`
Expected: PASS

**Step 2: Run the full relevant test slice**

Run: `npm test -- src/components/__tests__/GameView.test.tsx src/engine/__tests__/board.test.ts`
Expected: PASS

**Step 3: Run the app for manual verification**

Run: `npm run build`
Expected: PASS and no TypeScript errors during build

**Step 4: Commit**

```bash
git add src/canvas/hexRenderer.ts src/engine/board.ts src/engine/__tests__/board.test.ts docs/plans/2026-03-16-corner-arrow-implementation.md
git commit -m "chore: verify corner direction markers"
```
