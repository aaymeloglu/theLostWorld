# Event Card Fidelity Design

**Date:** 2026-03-14

## Goal

Replace placeholder event-card text for the visible real cards with the printed rules text from the provided image, then make the engine capable of executing those cards faithfully enough that behavior is driven by typed rules rather than ad hoc prose.

## Scope

This design covers the visible cards in the supplied image:

- `evt_08`
- `evt_11`
- `evt_13`
- `evt_15`
- `evt_21`
- `evt_25`
- `evt_27`
- `evt_28`
- `evt_30`

The image is the primary source. [rules-reference.md](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/docs/rules-reference.md) is used to confirm terminology, escape-item behavior, and related game rules where the image text is blurry.

## Current Problems

- [eventCards.json](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/eventCards.json) contains placeholder names and descriptions for many cards.
- [cards.ts](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/cards.ts) only supports a small set of generic event effects.
- Some real cards require timing restrictions, board-state checks, target selection, or deferred follow-up resolution that the current `EventEffect` union cannot express.
- Escape Event Card `21` is currently modeled as a generic `Lost Map` instead of its actual rope-bridge activation task.

## Recommended Approach

Use a typed event-card model plus a small event-resolution state machine.

This keeps exact printed card text in data, while the engine executes a structured effect payload. Cards that can resolve immediately still do so. Cards that need follow-up choices, targets, or dice store a typed pending resolution in game state until they can be completed.

## Data Model

### Event Card Data

Update [eventCards.json](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/eventCards.json) so affected cards include:

- Exact printed rules text via `rulesText`
- A short `summary` string for UI/notifications
- A typed `effect` payload that does not depend on parsing prose

The existing `description` field should remain supported during the transition if needed by UI callers, but the engine should treat `rulesText` and `effect` as authoritative.

### Effect Variants

Expand `EventEffect` in [cards.ts](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/cards.ts) for the pictured cards. Expected new variants:

- `adventureMoveBonus`
- `choiceLoseExperienceOrReturnToCamp`
- `conditionalGainVP`
- `loseNonWeaponTool`
- `activateEscapeItem`
- `avoidAttackWhileInRegion`
- `stealFromExpedition`
- `aidIndiansUnderAttack`
- `forcedExpeditionMovement`

The exact payloads should encode legal play windows and card-specific requirements instead of leaving them in free text.

### Pending Resolution State

Add `pendingEventResolution` to [gameState.ts](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/gameState.ts) for cards that need additional input after draw or play.

Examples:

- `evt_11`: resolve the player choice
- `evt_27`: choose target expedition, stolen item, and VP die result
- `evt_28`: resolve creature roll and aid outcome
- `evt_30`: resolve forced movement using a supplied die roll

## Execution Model

### Entry Points

Keep [drawEventCard](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/cards.ts) and [playEventCard](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/cards.ts) as the public entry points, but route both through typed resolver helpers.

Proposed helpers:

- `canPlayEventCard(state, playerIndex, cardId)`
- `resolveImmediateEventCard(state, playerIndex, card, options?)`
- `startEventResolution(state, playerIndex, card, options?)`
- `resolvePendingEvent(state, action)`

### Play-Window Validation

The engine should reject illegal plays directly, instead of relying on UI discipline.

Key validations:

- `evt_08`: only while in the Lava Pit adventure
- `evt_13`: only upon ending a turn in a Lakeshore hex and only after both required adventures are completed
- `evt_21`: only when ending a turn in the Carnivorous Plant Patch
- `evt_25`: only while in the Rocky Tract hex
- `evt_27`: only when sharing a non-camp hex with another expedition and satisfying its ammunition condition

### Immediate vs Deferred Resolution

- Immediate deterministic cards should still resolve entirely inside `drawEventCard`.
- Immediate cards that need follow-up state should create `pendingEventResolution`.
- Non-immediate cards remain in hand until `playEventCard` is called and validation passes.

## Card-Specific Behavior

### `evt_08`

Model as a one-shot adventure movement effect usable only in Lava Pit. When played, it should authorize advancing up to six frames on the next Lava Pit move without a standard die roll.

### `evt_11`

Model as an immediate choice: lose an Experience Card of the player’s choice, or return to Camp and lose a turn.

### `evt_13`

Model as a conditional 4 VP award that is only playable after completing both Apatosaurus Swamp and Rocky Tract and only when ending the turn in a Lakeshore hex.

### `evt_15`

Model as an immediate forced loss of one non-weapon Tool. In multiplayer tests, the selected tool should be supplied explicitly so engine behavior is deterministic.

### `evt_21`

Model as an Escape Event Card that activates by ending a turn in the Carnivorous Plant Patch and becomes a face-up escape item tied to the Pinnacle route. This should replace the current placeholder escape mapping.

### `evt_25`

Model as a temporary protection effect that prevents attacks while the expedition is in Rocky Tract. This should be represented in player state so combat and encounter code can check it consistently.

### `evt_27`

Model as a targeted theft action against another expedition in the same non-camp hex: steal one legal item plus a die-based VP amount, and cause the loser to lose the next turn.

### `evt_28`

Model as a special combat event in the current hex: determine an attacking creature, optionally expend rifle ammo to aid the Indians, award an Indian ally on success, and start a chase on failure.

### `evt_30`

Model as immediate forced movement controlled by a supplied die result. If the expedition is in an adventure, resolving this card should exit that adventure as printed.

## Testing Strategy

Use TDD for every new rule.

Primary test files:

- [cards.test.ts](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/__tests__/cards.test.ts)
- [trackActions.test.ts](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/__tests__/trackActions.test.ts)
- Additional targeted engine tests if card behavior is clearer in dedicated files

Minimum coverage:

- Data tests proving the affected cards no longer contain placeholder text
- Play-window validation tests for each conditional black card
- Immediate-resolution tests for red cards
- Pending-resolution tests for cards that require follow-up choices or dice
- Regression tests for escape items, chase entry, and existing generic event resolution

## Non-Goals

- Full UI support for every new event interaction
- Reworking all 34 event cards in one pass
- Building a generic scripting language for card effects

## Risks

- Some printed wording is partially blurry, so exact transcription may require small inferences validated against the rulebook context.
- A few effects interact with systems that are only partially implemented today, especially adventure movement and targeted expedition theft.
- Adding pending event resolution touches core state shape and should be kept minimal to avoid destabilizing unrelated turn logic.
