# Plateau Reveal On Entry Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Make plateau movement automatically reveal unexplored tiles, reapply revealed hazard effects on re-entry, honor Shortcut extra turns, and show a lightweight reveal banner in the UI.

**Architecture:** Keep rules in the engine by resolving plateau arrival inside `advanceTurn` for `moveOnPlateau`. Keep the UI passive by deriving a presentation-only reveal event in the controller and rendering a temporary banner in `GameView`.

**Tech Stack:** TypeScript, React 19, Vitest, Testing Library

---

### Task 1: Plateau arrival tests in the engine

**Files:**
- Modify: `src/engine/__tests__/turnMachine.test.ts`
- Reference: `src/engine/exploration.ts`
- Reference: `docs/rules-reference.md`

**Step 1: Write the failing tests**

Add tests that prove:
- moving onto an unexplored hex reveals and resolves the tile immediately
- moving onto a revealed hazard re-applies its penalty
- moving onto a non-hazard revealed or normal hex does not add extra effects
- a Shortcut reveal gives the same player another roll after `endTurn`

Use real state setup with `createInitialGameState(...)`, override `unexploredTileAssignments`, `revealedHexes`, and player equipment as needed, and drive the behavior through `advanceTurn`.

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/turnMachine.test.ts`
Expected: FAIL because `moveOnPlateau` does not currently invoke exploration or hazard re-entry, and `endTurn` ignores `extraTurn`.

**Step 3: Write minimal implementation**

Do not touch UI yet. Implement only the engine behavior needed for these tests.

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/turnMachine.test.ts`
Expected: PASS

### Task 2: Plateau arrival integration in the turn machine

**Files:**
- Modify: `src/engine/turnMachine.ts`
- Reference: `src/engine/exploration.ts`

**Step 1: Implement plateau-arrival helper**

Add a helper that receives the post-move state and destination hex and:
- calls `revealTile(...)` if the hex is still unexplored
- calls `applyHazardReentry(...)` if the hex is a revealed hazard
- otherwise returns the moved state unchanged

Keep `moveOnPlateau` responsible for:
- updating `pawnHexId`
- updating `pawnInCamp`
- resolving plateau arrival
- setting `turnPhase = 'endTurn'`

**Step 2: Implement extra-turn cleanup**

Update `endTurn` handling so when `state.extraTurn` is `true` it:
- clears `extraTurn`
- keeps `currentPlayerIndex`
- resets `currentDiceRoll`
- sets `turnPhase = 'rollDice'`

Only advance to the next player when `extraTurn` is not set.

**Step 3: Run focused verification**

Run: `npm test -- src/engine/__tests__/turnMachine.test.ts`
Expected: PASS

### Task 3: Reveal banner tests and controller wiring

**Files:**
- Create: `src/components/__tests__/GameView.test.tsx`
- Modify: `src/hooks/useGameController.ts`
- Modify: `src/components/GameView.tsx`

**Step 1: Write the failing UI test**

Add a React test that renders `GameView` with a reveal banner prop or controller-driven reveal event and verifies the reveal text appears when a reveal event is present.

Keep the test narrow:
- render one reveal event
- assert the banner text is visible
- assert normal view still renders without a reveal event

**Step 2: Run test to verify it fails**

Run: `npm test -- src/components/__tests__/GameView.test.tsx`
Expected: FAIL because no reveal banner exists yet.

**Step 3: Add minimal controller/event plumbing**

In `useGameController.ts`:
- add local presentation state for the last reveal event
- after `moveOnPlateau`, compare `prev` and `next` for the moved hex
- when a reveal or hazard entry happened, store a structured event with tile name and summary text

In `GameView.tsx`:
- accept the reveal event prop
- render a temporary parchment-style banner when it is present

**Step 4: Run focused verification**

Run: `npm test -- src/components/__tests__/GameView.test.tsx`
Expected: PASS

### Task 4: Final verification and cleanup

**Files:**
- Modify: `src/components/GameView.module.css`
- Reference: `src/components/GameLog.tsx`

**Step 1: Add banner styling**

Add a lightweight reveal callout style that fits the existing parchment theme and does not require new interaction.

**Step 2: Run targeted test suite**

Run: `npm test -- src/engine/__tests__/turnMachine.test.ts src/components/__tests__/GameView.test.tsx`
Expected: PASS

**Step 3: Run broader verification**

Run: `npm test`
Expected: PASS

Run: `npm run lint`
Expected: PASS
