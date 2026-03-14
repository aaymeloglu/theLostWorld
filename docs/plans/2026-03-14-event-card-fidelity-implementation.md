# Event Card Fidelity Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace placeholder text for the pictured event cards with real card text and extend the engine so those cards execute through typed rules with unit-test coverage.

**Architecture:** Keep event-card data authoritative in JSON, but stop relying on prose for behavior. Extend the engine with typed event effects, validation helpers, and a minimal pending-resolution mechanism for cards that need choices, dice, or a target. Drive all changes through focused red-green-refactor cycles in the engine tests.

**Tech Stack:** TypeScript, Vitest, React/Vite repository with pure game-engine modules in `src/engine/`

---

### Task 1: Normalize pictured event card data

**Files:**
- Modify: `src/engine/eventCards.json`
- Modify: `src/engine/cards.ts`
- Test: `src/engine/__tests__/cards.test.ts`

**Step 1: Write the failing test**

Add a data-driven test block asserting that the pictured cards:
- expose the expected IDs
- no longer use placeholder summaries like `Dinosaur Egg` or `Survival Skills`
- include `rulesText`
- use the new typed effect variants needed for execution

```ts
it('stores real rules text and typed effects for pictured cards', () => {
  const card = EVENT_CARDS.find((entry) => entry.id === 'evt_21')
  expect(card?.rulesText).toContain('Carnivorous Plant Patch')
  expect(card?.effect.type).toBe('activateEscapeItem')
})
```

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/cards.test.ts`
Expected: FAIL because `rulesText` and the new effect types do not exist yet.

**Step 3: Write minimal implementation**

- Extend `EventCard` with `summary` and `rulesText`
- Expand `EventEffect` for:
  - `adventureMoveBonus`
  - `choiceLoseExperienceOrReturnToCamp`
  - `conditionalGainVP`
  - `loseNonWeaponTool`
  - `activateEscapeItem`
  - `avoidAttackWhileInRegion`
  - `stealFromExpedition`
  - `aidIndiansUnderAttack`
  - `forcedExpeditionMovement`
- Update the pictured cards in `eventCards.json` with transcribed rules text and structured payloads

```ts
export interface EventCard {
  id: string
  name: string
  summary: string
  rulesText: string
  isImmediate: boolean
  isEscapeItem: boolean
  effect: EventEffect
}
```

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/cards.test.ts`
Expected: PASS for the new data-shape assertions.

**Step 5: Commit**

```bash
git add src/engine/eventCards.json src/engine/cards.ts src/engine/__tests__/cards.test.ts
git commit -m "test: model real event card data"
```

### Task 2: Add pending event-resolution state and entry points

**Files:**
- Modify: `src/engine/gameState.ts`
- Modify: `src/engine/cards.ts`
- Test: `src/engine/__tests__/cards.test.ts`

**Step 1: Write the failing test**

Add tests that prove:
- immediate deterministic cards still resolve on draw
- immediate choice/dice cards start a pending resolution instead of silently doing nothing
- illegal plays are rejected through validation helpers

```ts
it('creates a pending resolution for evt_30 when drawn', () => {
  const state = { ...makeTestState(), eventDeck: ['evt_30'] }
  const next = drawEventCard(state, 0)
  expect(next.pendingEventResolution?.cardId).toBe('evt_30')
})
```

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/cards.test.ts`
Expected: FAIL because `pendingEventResolution` does not exist.

**Step 3: Write minimal implementation**

- Add a minimal `PendingEventResolution` union to `gameState.ts`
- Initialize it in `createInitialGameState`
- Add helpers in `cards.ts`:
  - `canPlayEventCard`
  - `startEventResolution`
  - `resolvePendingEvent`
- Keep `drawEventCard` and `playEventCard` as the public entry points

```ts
export interface PendingForcedMovementResolution {
  kind: 'forcedMovement'
  cardId: 'evt_30'
  playerIndex: number
}
```

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/cards.test.ts`
Expected: PASS for the pending-resolution tests.

**Step 5: Commit**

```bash
git add src/engine/gameState.ts src/engine/cards.ts src/engine/__tests__/cards.test.ts
git commit -m "feat: add pending event resolution state"
```

### Task 3: Implement immediate and location-gated pictured cards

**Files:**
- Modify: `src/engine/cards.ts`
- Modify: `src/engine/gameState.ts`
- Test: `src/engine/__tests__/cards.test.ts`
- Test: `src/engine/__tests__/trackActions.test.ts`

**Step 1: Write the failing test**

Add focused tests for:
- `evt_11`: choose lose an Experience Card or return to camp and lose turn
- `evt_15`: lose one non-weapon tool
- `evt_21`: activate as a face-up escape item only in Carnivorous Plant Patch
- `evt_25`: legal only in Rocky Tract and grants a persistent anti-attack flag while there
- `evt_30`: forced movement can be resolved from pending state and exits an adventure if active

```ts
it('activates evt_21 only in Carnivorous Plant Patch', () => {
  const state = withPlayerCards(makeTestState(), 0, { eventCards: ['evt_21'] })
  expect(() => playEventCard(state, 0, 'evt_21')).toThrow()
})
```

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/trackActions.test.ts`
Expected: FAIL because the pictured cards still resolve as generic placeholders.

**Step 3: Write minimal implementation**

- Add card-specific validation and resolvers for `evt_11`, `evt_15`, `evt_21`, `evt_25`, and `evt_30`
- Add any minimal player-state fields needed for transient protection, for example Rocky Tract attack immunity
- Ensure `evt_30` can receive a supplied movement result through `resolvePendingEvent`
- Update track-action draw handling so immediate pictured cards either resolve or produce pending state predictably

```ts
if (card.effect.type === 'activateEscapeItem') {
  if (player.pawnHexId !== 'carnivorousPlantPatch') {
    throw new Error('Card can only be played in Carnivorous Plant Patch')
  }
}
```

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/trackActions.test.ts`
Expected: PASS for the immediate and location-gated card tests.

**Step 5: Commit**

```bash
git add src/engine/cards.ts src/engine/gameState.ts src/engine/__tests__/cards.test.ts src/engine/__tests__/trackActions.test.ts
git commit -m "feat: resolve immediate pictured event cards"
```

### Task 4: Implement adventure- and completion-based pictured cards

**Files:**
- Modify: `src/engine/cards.ts`
- Modify: `src/engine/adventures.ts`
- Modify: `src/engine/gameState.ts`
- Test: `src/engine/__tests__/cards.test.ts`
- Test: `src/engine/__tests__/adventures.test.ts`

**Step 1: Write the failing test**

Add tests for:
- `evt_08`: only playable in Lava Pit and authorizes up to six-frame movement on the next Lava Pit move
- `evt_13`: only playable after the required adventures are complete and while ending in a Lakeshore hex, awarding 4 VP

```ts
it('lets evt_08 replace the next Lava Pit move with up to six frames', () => {
  const state = withPlayerCards(makeAdventureState('K'), 0, { eventCards: ['evt_08'] })
  const next = playEventCard(state, 0, 'evt_08')
  expect(next.pendingEventResolution?.cardId).toBe('evt_08')
})
```

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/adventures.test.ts`
Expected: FAIL because adventure-specific event modifiers do not exist.

**Step 3: Write minimal implementation**

- Add the smallest state needed to remember a one-shot Lava Pit movement bonus
- Hook adventure movement resolution so `evt_08` can override the next Lava Pit move cleanly
- Add validation logic for `evt_13` against completed adventures and current hex

```ts
if (player.currentAdventure === 'K' && player.activeEventModifiers?.lavaPitMoveBonus) {
  maxMovement = 6
}
```

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/adventures.test.ts`
Expected: PASS for `evt_08` and `evt_13`.

**Step 5: Commit**

```bash
git add src/engine/cards.ts src/engine/adventures.ts src/engine/gameState.ts src/engine/__tests__/cards.test.ts src/engine/__tests__/adventures.test.ts
git commit -m "feat: support adventure-based event card rules"
```

### Task 5: Implement expedition-targeted and combat-driven pictured cards

**Files:**
- Modify: `src/engine/cards.ts`
- Modify: `src/engine/combat.ts`
- Modify: `src/engine/gameState.ts`
- Test: `src/engine/__tests__/cards.test.ts`
- Test: `src/engine/__tests__/combat.test.ts`

**Step 1: Write the failing test**

Add tests for:
- `evt_27`: steals one legal item plus rolled VP from a target expedition in the same non-camp hex and forces the loser to miss a turn
- `evt_28`: resolves the Indians-under-attack flow, including ally gain on success and chase on failure

```ts
it('uses evt_27 to steal an escape item and rolled VP from a target expedition', () => {
  const state = makeTwoPlayerSameHexState()
  const next = resolvePendingEvent(playEventCard(state, 0, 'evt_27'), {
    type: 'resolveStealFromExpedition',
    targetPlayerIndex: 1,
    stolenEscapeItem: 'evt_21',
    vpRoll: 4,
  })
  expect(next.players[0].escapeItems).toContain('evt_21')
})
```

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/combat.test.ts`
Expected: FAIL because targeted theft and Indian-aid combat are not implemented.

**Step 3: Write minimal implementation**

- Add deterministic resolver actions for expedition theft and the Indian-aid encounter
- Reuse combat/chase helpers where possible instead of duplicating outcome logic
- Consume rifle ammo only when the typed resolution says it was spent

```ts
if (resolution.kind === 'aidIndiansUnderAttack' && resolution.outcome === 'lose') {
  return initializeChase(state, resolution.playerIndex, resolution.creatureId)
}
```

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/combat.test.ts`
Expected: PASS for `evt_27` and `evt_28`.

**Step 5: Commit**

```bash
git add src/engine/cards.ts src/engine/combat.ts src/engine/gameState.ts src/engine/__tests__/cards.test.ts src/engine/__tests__/combat.test.ts
git commit -m "feat: resolve targeted and combat event cards"
```

### Task 6: Run full verification and clean up

**Files:**
- Modify: `src/engine/cards.ts`
- Modify: `src/engine/gameState.ts`
- Modify: `src/engine/adventures.ts`
- Modify: `src/engine/combat.ts`
- Test: `src/engine/__tests__/cards.test.ts`
- Test: `src/engine/__tests__/trackActions.test.ts`
- Test: `src/engine/__tests__/adventures.test.ts`
- Test: `src/engine/__tests__/combat.test.ts`

**Step 1: Write the failing test**

If any behavior regressed during refactor, add one regression test covering the broken path before cleanup.

```ts
it('keeps generic gainVP event cards working after the new resolver is added', () => {
  // regression case added only if needed
})
```

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/cards.test.ts`
Expected: FAIL only if a regression test was added.

**Step 3: Write minimal implementation**

- Refactor duplicated event-resolution branches
- Tighten type guards
- Keep log messages and public function signatures coherent

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/trackActions.test.ts src/engine/__tests__/adventures.test.ts src/engine/__tests__/combat.test.ts`
Expected: PASS

Run: `npm test`
Expected: PASS across the full repository test suite.

**Step 5: Commit**

```bash
git add src/engine/cards.ts src/engine/gameState.ts src/engine/adventures.ts src/engine/combat.ts src/engine/__tests__/cards.test.ts src/engine/__tests__/trackActions.test.ts src/engine/__tests__/adventures.test.ts src/engine/__tests__/combat.test.ts
git commit -m "feat: execute pictured real event cards"
```
