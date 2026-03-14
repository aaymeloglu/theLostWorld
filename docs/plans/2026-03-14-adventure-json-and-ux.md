# Adventure JSON And UX Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Split adventure charts A-O into separate JSON files and make adventures fully playable through the app UI.

**Architecture:** Keep the adventure engine API stable by replacing inline chart definitions with JSON-backed imports and validation in `src/engine/adventureData.ts`. Extend the turn machine with explicit adventure actions so the UI stays presentation-focused, then add a dedicated adventure panel for entry, frame progression, and Experience Card movement choices.

**Tech Stack:** TypeScript, React 19, Vite, Vitest, Testing Library

---

### Task 1: Move Adventure Charts Into Per-Chart JSON Files

**Files:**
- Create: `src/engine/adventures/A.json`
- Create: `src/engine/adventures/B.json`
- Create: `src/engine/adventures/C.json`
- Create: `src/engine/adventures/D.json`
- Create: `src/engine/adventures/E.json`
- Create: `src/engine/adventures/F.json`
- Create: `src/engine/adventures/G.json`
- Create: `src/engine/adventures/H.json`
- Create: `src/engine/adventures/I.json`
- Create: `src/engine/adventures/J.json`
- Create: `src/engine/adventures/K.json`
- Create: `src/engine/adventures/L.json`
- Create: `src/engine/adventures/M.json`
- Create: `src/engine/adventures/N.json`
- Create: `src/engine/adventures/O.json`
- Modify: `src/engine/adventureData.ts`
- Test: `src/engine/__tests__/adventures.test.ts`

**Step 1: Write the failing test**

Add a test in `src/engine/__tests__/adventures.test.ts` that checks:
- the `src/engine/adventures/` directory exposes exactly `A.json` through `O.json`
- `ADVENTURES[id].id === id` for each chart

Use Node `fs` + `path` in the test so it proves the JSON files exist on disk, not just in memory.

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/adventures.test.ts`
Expected: FAIL because the JSON files do not exist yet.

**Step 3: Write minimal implementation**

- Copy each current chart object from `src/engine/adventureData.ts` into its matching JSON file.
- Replace the inline chart constants in `src/engine/adventureData.ts` with JSON imports and a typed `ADVENTURES` map.
- Keep the existing exported types, `getAdventure(...)`, and `REPEATABLE_ESCAPE_ADVENTURES`.

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/adventures.test.ts`
Expected: PASS, with the existing adventure invariants still green.

**Step 5: Commit**

```bash
git add src/engine/adventures src/engine/adventureData.ts src/engine/__tests__/adventures.test.ts
git commit -m "refactor: move adventure charts to json files"
```

### Task 2: Validate JSON-Backed Adventure Data At Load Time

**Files:**
- Modify: `src/engine/adventureData.ts`
- Test: `src/engine/__tests__/adventures.test.ts`

**Step 1: Write the failing test**

Add a test that asserts every loaded chart satisfies:
- `frames.length === totalFrames`
- frame numbers are `1..totalFrames` in order
- the loaded chart key matches `chart.id`

If these checks already exist indirectly, add a focused test around the loader validation helper so malformed JSON would be rejected explicitly.

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/adventures.test.ts`
Expected: FAIL because the loader does not yet perform explicit validation.

**Step 3: Write minimal implementation**

- Add a small validation helper in `src/engine/adventureData.ts`.
- Validate each imported chart during module setup before exporting `ADVENTURES`.
- Throw clear errors that identify the bad chart and reason.

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/adventures.test.ts`
Expected: PASS.

**Step 5: Commit**

```bash
git add src/engine/adventureData.ts src/engine/__tests__/adventures.test.ts
git commit -m "test: validate loaded adventure charts"
```

### Task 3: Wire Adventure Entry And Die-Based Progression Into The Turn Machine

**Files:**
- Modify: `src/engine/adventures.ts`
- Modify: `src/engine/turnMachine.ts`
- Test: `src/engine/__tests__/turnMachine.test.ts`

**Step 1: Write the failing test**

Add reducer tests in `src/engine/__tests__/turnMachine.test.ts` that prove:
- `skipToAdventure` starts the current chart, not just the `adventure` phase
- a new adventure action such as `rollAdventureDie` advances the active frame
- completing or exiting an adventure returns the state to normal post-adventure flow

Use an easy chart like `C` or `E` and set deterministic die values in the action payload.

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/turnMachine.test.ts`
Expected: FAIL because the reducer has no real adventure-start or adventure-advance actions yet.

**Step 3: Write minimal implementation**

- Add a helper in `src/engine/adventures.ts` to resolve which chart is available for the current player/hex.
- Extend `TurnAction` with an explicit adventure-advance action that accepts a die result.
- Make `skipToAdventure` call `startAdventure(...)`.
- Make the new reducer action call `advanceAdventure(...)` and preserve combat/exited/completed outcomes.

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/turnMachine.test.ts`
Expected: PASS.

**Step 5: Commit**

```bash
git add src/engine/adventures.ts src/engine/turnMachine.ts src/engine/__tests__/turnMachine.test.ts
git commit -m "feat: wire adventure flow into turn machine"
```

### Task 4: Add Experience Card Movement For Adventures

**Files:**
- Modify: `src/engine/turnMachine.ts`
- Modify: `src/engine/cards.ts`
- Test: `src/engine/__tests__/turnMachine.test.ts`
- Test: `src/engine/__tests__/cards.test.ts`

**Step 1: Write the failing test**

Add reducer tests that prove an active player can spend an Experience Card during an adventure to move by that card's `movementValue`, and that the card is removed from the hand and sent to `experienceDiscard`.

If no reducer-level helper exists yet, add one action such as `useAdventureExperienceCard`.

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/turnMachine.test.ts src/engine/__tests__/cards.test.ts`
Expected: FAIL because adventure card movement is not wired through the reducer.

**Step 3: Write minimal implementation**

- Reuse `getExperienceCard(...)` / `playExperienceCard(...)` instead of duplicating card resolution logic.
- Add the new turn action for adventure card movement.
- Ensure the adventure movement and discard behavior happen in one reducer path.

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/turnMachine.test.ts src/engine/__tests__/cards.test.ts`
Expected: PASS.

**Step 5: Commit**

```bash
git add src/engine/turnMachine.ts src/engine/cards.ts src/engine/__tests__/turnMachine.test.ts src/engine/__tests__/cards.test.ts
git commit -m "feat: support experience cards in adventures"
```

### Task 5: Build The Adventure UI And Entry Controls

**Files:**
- Create: `src/components/AdventurePanel.tsx`
- Create: `src/components/AdventurePanel.module.css`
- Modify: `src/components/ActionPanel.tsx`
- Modify: `src/components/GameView.tsx`
- Modify: `src/hooks/useGameController.ts`
- Test: `src/components/__tests__/GameView.test.tsx`

**Step 1: Write the failing test**

Add UI tests in `src/components/__tests__/GameView.test.tsx` that prove:
- `rollDice` phase shows a "Have Adventure" control when the current player is on an eligible chart site
- `adventure` phase renders a dedicated adventure panel with chart title, frame text, a roll button, and visible Experience Card movement options

Mock the canvas and other unrelated panels as the existing tests already do.

**Step 2: Run test to verify it fails**

Run: `npm test -- src/components/__tests__/GameView.test.tsx`
Expected: FAIL because there is no adventure panel and no adventure entry UI.

**Step 3: Write minimal implementation**

- Add `AdventurePanel.tsx` and CSS.
- Extend `GameView` to render the panel when an adventure is available or active.
- Keep `ActionPanel` responsible for general turn actions, but add the adventure entry affordance there or in the top-level view if that is cleaner.
- Extend `useGameController` with an adventure die-roll helper, similar to the existing `rollDice`, so UI code does not generate random values directly.

**Step 4: Run test to verify it passes**

Run: `npm test -- src/components/__tests__/GameView.test.tsx`
Expected: PASS.

**Step 5: Commit**

```bash
git add src/components/AdventurePanel.tsx src/components/AdventurePanel.module.css src/components/ActionPanel.tsx src/components/GameView.tsx src/hooks/useGameController.ts src/components/__tests__/GameView.test.tsx
git commit -m "feat: add adventure panel ui"
```

### Task 6: Full Verification And Cleanup

**Files:**
- Verify: `src/engine/adventureData.ts`
- Verify: `src/engine/adventures.ts`
- Verify: `src/engine/turnMachine.ts`
- Verify: `src/components/AdventurePanel.tsx`
- Verify: `src/hooks/useGameController.ts`

**Step 1: Run the focused test suite**

Run: `npm test -- src/engine/__tests__/adventures.test.ts src/engine/__tests__/turnMachine.test.ts src/engine/__tests__/cards.test.ts src/components/__tests__/GameView.test.tsx`
Expected: PASS.

**Step 2: Run the full test suite**

Run: `npm test`
Expected: PASS.

**Step 3: Run lint**

Run: `npm run lint`
Expected: PASS.

**Step 4: Commit final cleanup**

```bash
git add src/engine src/components src/hooks
git commit -m "test: verify adventure json and ui flow"
```
