# Full Event Card Fidelity Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the remaining placeholder Event Cards with the real 34-card deck text and make every card executable in the engine with full unit-test coverage.

**Architecture:** Keep [eventCards.json](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/eventCards.json) as the source of truth for printed text and typed effect payloads. Expand the existing event-resolution system in [cards.ts](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/cards.ts) and [gameState.ts](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/gameState.ts) so cards either resolve immediately, activate persistent modifiers, or enter a typed pending-resolution flow that domain modules can finish cleanly.

**Tech Stack:** TypeScript, Vitest, Vite, pure engine modules in `src/engine/`

---

### Task 1: Add full-deck transcription fixture

**Files:**
- Modify: `src/engine/eventCards.json`
- Modify: `src/engine/cards.ts`
- Test: `src/engine/__tests__/cards.test.ts`

**Step 1: Write the failing test**

Add one table-driven test that covers all 34 event cards by:
- expected `id`
- expected `name`
- identifying `rulesText` snippet
- expected `effect.type`
- expected `isImmediate`

```ts
it('matches the printed full event deck', () => {
  const card = EVENT_CARDS.find((entry) => entry.id === 'evt_01')
  expect(card?.rulesText).toContain('quicksand')
  expect(card?.effect.type).toBe('loseTurn')
  expect(card?.isImmediate).toBe(true)
})
```

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/cards.test.ts`
Expected: FAIL because many cards still use placeholder names, text, or effect types.

**Step 3: Write minimal implementation**

- Transcribe the remaining card text from `~/Downloads/DOTLW-VASSAL-Module/images/01 Event.png` through `34 Event.png`
- Correct all placeholder names and `rulesText`
- Add any missing effect variants to `EventEffect` in `src/engine/cards.ts`
- Keep effect tags typed and parameterized instead of encoding behavior in prose

```ts
export interface EventCard {
  id: string
  name: string
  description: string
  rulesText: string
  isImmediate: boolean
  isEscapeItem: boolean
  effect: EventEffect
}
```

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/cards.test.ts`
Expected: PASS for the full-deck data fixture.

**Step 5: Commit**

```bash
git add src/engine/eventCards.json src/engine/cards.ts src/engine/__tests__/cards.test.ts
git commit -m "test: transcribe full event deck"
```

### Task 2: Finish deterministic immediate penalty cards

**Files:**
- Modify: `src/engine/cards.ts`
- Modify: `src/engine/trackActions.ts`
- Test: `src/engine/__tests__/cards.test.ts`
- Test: `src/engine/__tests__/trackActions.test.ts`

**Step 1: Write the failing test**

Add tests for the red cards that should resolve entirely on draw without follow-up input, such as:
- `evt_01`
- `evt_02`
- `evt_03`
- `evt_04`
- `evt_05`
- `evt_06`
- `evt_07`
- `evt_09`
- `evt_10`
- `evt_12`
- `evt_14`
- `evt_34`

The tests should assert discard behavior, exact state change, and `cardNotification.immediate`.

```ts
it('resolves evt_03 by returning the expedition to camp immediately', () => {
  const next = drawEventCard(stateWithDeck('evt_03'), 0)
  expect(next.players[0].pawnHexId).toBe('camp')
  expect(next.eventDiscard).toContain('evt_03')
})
```

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/trackActions.test.ts`
Expected: FAIL for any card whose placeholder effect does not match the printed card.

**Step 3: Write minimal implementation**

- Fix the typed effect payloads for these cards
- Route track-event draws through `drawEventCard`
- Keep deterministic immediate cards out of `pendingEventResolution`

```ts
if (card.isImmediate && !pendingResolution) {
  applyEventEffect(newState, playerIndex, card)
  newState.eventDiscard.push(card.id)
}
```

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/trackActions.test.ts`
Expected: PASS for the deterministic immediate cards.

**Step 5: Commit**

```bash
git add src/engine/cards.ts src/engine/trackActions.ts src/engine/__tests__/cards.test.ts src/engine/__tests__/trackActions.test.ts
git commit -m "feat: resolve deterministic event penalties"
```

### Task 3: Finish pending-loss and card-choice flows

**Files:**
- Modify: `src/engine/gameState.ts`
- Modify: `src/engine/cards.ts`
- Test: `src/engine/__tests__/cards.test.ts`
- Test: `src/engine/__tests__/gameState.test.ts`

**Step 1: Write the failing test**

Add tests for cards that require the player to choose what is lost or which branch to take, including:
- `evt_11`
- `evt_15`
- any additional full-deck cards that require choosing a tool, experience card, or branch

```ts
it('stores a pending loss choice for evt_11', () => {
  const next = drawEventCard(stateWithDeck('evt_11'), 0)
  expect(next.pendingEventResolution?.kind).toBe('choiceLoseExperienceOrReturnToCamp')
})
```

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/gameState.test.ts`
Expected: FAIL if the pending-resolution shape does not yet cover all required loss-choice cards.

**Step 3: Write minimal implementation**

- Extend `PendingEventResolution` only for the new real card flows
- Extend `resolvePendingEvent` with deterministic action objects for each choice flow
- Clear pending state and discard cards only when resolution is complete

```ts
type PendingEventResolutionAction =
  | { type: 'resolveLoseTool'; toolId: string }
  | { type: 'resolveLoseExperience'; cardId: string }
  | { type: 'resolveChoice'; branch: 'returnToCamp' | 'loseCard' }
```

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/gameState.test.ts`
Expected: PASS for the loss/choice flows.

**Step 5: Commit**

```bash
git add src/engine/gameState.ts src/engine/cards.ts src/engine/__tests__/cards.test.ts src/engine/__tests__/gameState.test.ts
git commit -m "feat: resolve pending event loss choices"
```

### Task 4: Finish optional black cards that change player state directly

**Files:**
- Modify: `src/engine/cards.ts`
- Modify: `src/engine/gameState.ts`
- Modify: `src/engine/turnMachine.ts`
- Modify: `src/engine/combat.ts`
- Test: `src/engine/__tests__/cards.test.ts`
- Test: `src/engine/__tests__/combat.test.ts`
- Test: `src/engine/__tests__/turnMachine.test.ts`

**Step 1: Write the failing test**

Add tests for black cards that:
- grant VP directly
- grant allies directly
- activate persistent protections
- activate one-shot movement modifiers

This batch should cover cards like:
- `evt_08`
- `evt_13`
- `evt_16`
- `evt_17`
- `evt_18`
- `evt_20`
- `evt_24`
- `evt_25`
- `evt_29`
- `evt_32`
- `evt_33` if its real text maps to a persistent modifier rather than a placeholder

```ts
it('awards the printed VP for evt_18 when played', () => {
  const next = playEventCard(stateWithHand('evt_18'), 0, 'evt_18')
  expect(next.players[0].victoryPoints).toBe(2)
})
```

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/combat.test.ts src/engine/__tests__/turnMachine.test.ts`
Expected: FAIL for cards whose real behavior is not yet represented in state or subsystem logic.

**Step 3: Write minimal implementation**

- Add or refine player-state modifiers only where the printed cards require them
- Make combat and turn flow honor those modifiers
- Clear temporary effects when the rules say they expire

```ts
if (!player.protectedFromAttacksIn.includes(regionHex)) {
  player.protectedFromAttacksIn.push(regionHex)
}
```

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/combat.test.ts src/engine/__tests__/turnMachine.test.ts`
Expected: PASS for the direct-state optional black cards.

**Step 5: Commit**

```bash
git add src/engine/cards.ts src/engine/gameState.ts src/engine/turnMachine.ts src/engine/combat.ts src/engine/__tests__/cards.test.ts src/engine/__tests__/combat.test.ts src/engine/__tests__/turnMachine.test.ts
git commit -m "feat: resolve direct-state event cards"
```

### Task 5: Finish expedition-targeted and theft cards

**Files:**
- Modify: `src/engine/gameState.ts`
- Modify: `src/engine/cards.ts`
- Modify: `src/engine/combat.ts`
- Test: `src/engine/__tests__/cards.test.ts`
- Test: `src/engine/__tests__/combat.test.ts`

**Step 1: Write the failing test**

Add tests for all cards that target another expedition, transfer VP/items, or force the loser to lose a turn, including `evt_27` and any other printed theft/raid-style cards found in the full deck.

```ts
it('requires a same-hex target for evt_27', () => {
  expect(() => playEventCard(stateWithoutTarget, 0, 'evt_27')).toThrow()
})
```

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/combat.test.ts`
Expected: FAIL for any expedition-targeted card not yet covered by pending-resolution actions.

**Step 3: Write minimal implementation**

- Add the smallest pending target-selection flow needed
- Allow legal stolen item categories only
- Transfer VP up to the rolled amount, bounded by the defender’s current VP
- Reuse existing loser-turn and chase/combat helpers where rules overlap

```ts
if (action.stolenEscapeItemId) {
  target.escapeItems.splice(idx, 1)
  player.escapeItems.push(action.stolenEscapeItemId)
}
```

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/combat.test.ts`
Expected: PASS for expedition-targeted cards.

**Step 5: Commit**

```bash
git add src/engine/gameState.ts src/engine/cards.ts src/engine/combat.ts src/engine/__tests__/cards.test.ts src/engine/__tests__/combat.test.ts
git commit -m "feat: resolve expedition-targeted event cards"
```

### Task 6: Finish creature, summon, and chase-driving cards

**Files:**
- Modify: `src/engine/cards.ts`
- Modify: `src/engine/combat.ts`
- Modify: `src/engine/solitaire.ts`
- Test: `src/engine/__tests__/cards.test.ts`
- Test: `src/engine/__tests__/combat.test.ts`
- Test: `src/engine/__tests__/solitaire.test.ts`

**Step 1: Write the failing test**

Add tests for cards that:
- summon a creature into the player’s hex or board space
- move a creature according to printed rules
- defend the Indians or similar third-party combat interactions
- start a chase or special combat context
- interact with solitaire volcano timing if the printed text requires it

This batch should cover cards like:
- `evt_10`
- `evt_19`
- `evt_26`
- `evt_28`
- `evt_31`
- `evt_34`

```ts
it('starts a chase after losing evt_28 defense', () => {
  const result = resolvePendingEvent(pendingEvt28, lossAction)
  expect(result.turnPhase).toBe('chase')
})
```

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/combat.test.ts src/engine/__tests__/solitaire.test.ts`
Expected: FAIL for any printed creature/chase rule not yet reflected in the engine.

**Step 3: Write minimal implementation**

- Extend pending event resolution for creature-selection or outcome-selection only where needed
- Reuse `initializeChase` and existing creature placement logic instead of duplicating battle flow
- Keep solitaire-specific fallout isolated to `solitaire.ts` or the existing volcano state

```ts
if (action.outcome !== 'win') {
  return initializeChase(newState, resolution.playerIndex, action.creatureId)
}
```

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/combat.test.ts src/engine/__tests__/solitaire.test.ts`
Expected: PASS for the creature and chase cards.

**Step 5: Commit**

```bash
git add src/engine/cards.ts src/engine/combat.ts src/engine/solitaire.ts src/engine/__tests__/cards.test.ts src/engine/__tests__/combat.test.ts src/engine/__tests__/solitaire.test.ts
git commit -m "feat: resolve creature-driven event cards"
```

### Task 7: Finish escape-route event cards and victory integration

**Files:**
- Modify: `src/engine/cards.ts`
- Modify: `src/engine/victory.ts`
- Test: `src/engine/__tests__/cards.test.ts`
- Test: `src/engine/__tests__/victory.test.ts`

**Step 1: Write the failing test**

Add tests for all event cards that become escape items, including:
- `evt_21`
- `evt_22`
- `evt_23`
- any route-specific activation rules encoded in the printed cards

The tests should verify legal activation, storage as face-up escape items, and compatibility with current victory helpers.

```ts
it('treats activated evt_22 as a usable escape item', () => {
  const next = playEventCard(stateWithHand('evt_22'), 0, 'evt_22')
  expect(getEscapeItems(next.players[0])).toContain('evt_22')
})
```

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/victory.test.ts`
Expected: FAIL if the event escape items still use placeholder semantics or mismatched routes.

**Step 3: Write minimal implementation**

- Make each event escape card match its printed activation requirement
- Ensure [victory.ts](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/victory.ts) treats activated event escape items as normal escape items without relying on tile-only assumptions

```ts
export function getEscapeItems(player: PlayerState): string[] {
  return [...player.escapeItems]
}
```

**Step 4: Run test to verify it passes**

Run: `npm test -- src/engine/__tests__/cards.test.ts src/engine/__tests__/victory.test.ts`
Expected: PASS for the escape-route cards.

**Step 5: Commit**

```bash
git add src/engine/cards.ts src/engine/victory.ts src/engine/__tests__/cards.test.ts src/engine/__tests__/victory.test.ts
git commit -m "feat: finish event escape item rules"
```

### Task 8: Full-suite verification and regression cleanup

**Files:**
- Modify: `src/engine/cards.ts`
- Modify: `src/engine/gameState.ts`
- Modify: `src/engine/adventures.ts`
- Modify: `src/engine/combat.ts`
- Modify: `src/engine/turnMachine.ts`
- Modify: `src/engine/trackActions.ts`
- Modify: `src/engine/victory.ts`
- Test: `src/engine/__tests__/cards.test.ts`
- Test: `src/engine/__tests__/trackActions.test.ts`
- Test: `src/engine/__tests__/adventures.test.ts`
- Test: `src/engine/__tests__/combat.test.ts`
- Test: `src/engine/__tests__/solitaire.test.ts`
- Test: `src/engine/__tests__/victory.test.ts`

**Step 1: Write the failing test**

If full-deck execution exposed any regressions, add a regression test before cleanup.

```ts
it('keeps legacy generic event draw behavior working after full-deck fidelity changes', () => {
  // add only if a regression is found
})
```

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/cards.test.ts`
Expected: FAIL only if a new regression test was added.

**Step 3: Write minimal implementation**

- Remove duplicated branches
- tighten type guards
- keep pending-resolution discriminants coherent
- make sure log output and discard behavior are consistent across draw and play paths

**Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS across the full repository test suite.

Run: `npm run build`
Expected: PASS with a successful TypeScript build and Vite bundle.

**Step 5: Commit**

```bash
git add src/engine/cards.ts src/engine/gameState.ts src/engine/adventures.ts src/engine/combat.ts src/engine/turnMachine.ts src/engine/trackActions.ts src/engine/victory.ts src/engine/__tests__/cards.test.ts src/engine/__tests__/trackActions.test.ts src/engine/__tests__/adventures.test.ts src/engine/__tests__/combat.test.ts src/engine/__tests__/solitaire.test.ts src/engine/__tests__/victory.test.ts
git commit -m "feat: execute the full real event deck"
```
