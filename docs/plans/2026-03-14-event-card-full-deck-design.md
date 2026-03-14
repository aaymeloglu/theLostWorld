# Full Event Card Fidelity Design

**Date:** 2026-03-14

## Goal

Complete the event deck so all 34 Event Cards use the real printed text from the VASSAL module images and are executable through the game engine with unit-test coverage.

## Scope

This design covers the entire event deck in:

- `~/Downloads/DOTLW-VASSAL-Module/images/01 Event.png`
- `~/Downloads/DOTLW-VASSAL-Module/images/02 Event.png`
- ...
- `~/Downloads/DOTLW-VASSAL-Module/images/34 Event.png`

The PNG files are the primary source for printed wording. [rules-reference.md](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/docs/rules-reference.md) remains the supporting source for escape rules, loss rules, creature movement rules, and cross-system interactions when image text is partially unclear.

## Current State

The first pass already replaced several placeholder cards and introduced:

- `rulesText` in [eventCards.json](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/eventCards.json)
- typed event effects in [cards.ts](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/cards.ts)
- pending event resolution in [gameState.ts](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/gameState.ts)
- initial support for location-gated cards, adventure modifiers, expedition theft, and Indian-aid resolution

The remaining deck still contains many placeholder names, placeholder descriptions, and generic effect mappings that do not reflect the printed cards.

## Recommended Approach

Use a full typed event system for all 34 cards.

That means:

- every card gets exact printed text in data
- every card maps to a typed effect payload
- every effect resolves through engine helpers rather than prose parsing
- every card that needs external input uses a typed pending-resolution flow

This keeps the data authoritative and lets the engine evolve by effect family rather than by a growing `evt_XX` switchboard.

## Architecture

### 1. Event Card Data

Update [eventCards.json](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/eventCards.json) so each card contains:

- corrected `name`
- short `description` for UI summaries
- exact `rulesText`
- correct `isImmediate` and `isEscapeItem`
- structured `effect`

The engine must not infer behavior by reading `rulesText`.

### 2. Effect Families

Expand `EventEffect` only where multiple cards actually share behavior. The deck appears to need these families:

- direct losses: VP, tool, turn, experience card, ally
- direct gains: VP, ally, experience card
- board movement changes: forced expedition movement, optional move modifiers
- creature interactions: summon, move, targeted attack, defend against attack
- expedition interactions: theft, forced loss, VP transfer
- escape activation: route-specific event escape items
- persistent protections/modifiers: region-based attack immunity, next-move bonuses
- card-specific pending flows when choices, targets, or dice are required

Unique cards should still use typed payloads; they do not all need bespoke effect tags if they fit one of these families with parameters.

### 3. Pending Resolution

`pendingEventResolution` should become the one place where incomplete card resolution is stored.

Expected pending categories:

- choose which card/tool/item is lost
- choose which expedition is targeted
- choose which creature or movement result applies
- resolve dice-based VP theft or creature-defense outcomes
- resolve immediate cards that cannot finish inside `drawEventCard`

That avoids mixing hidden UI expectations into `drawEventCard` or `playEventCard`.

## Execution Model

### Draw Path

`drawEventCard` should:

- fully resolve deterministic red cards
- start a pending resolution for red cards needing follow-up input
- add black cards to hand unless they are immediate by rule

### Play Path

`playEventCard` should:

- validate that the card is legally playable in the current state
- either resolve immediately, start a pending resolution, or activate a persistent modifier
- handle escape-item activation cards distinctly from discovery-tile escape items

### Engine Integration Points

Full-deck fidelity will require targeted integration with:

- [trackActions.ts](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/trackActions.ts)
- [adventures.ts](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/adventures.ts)
- [combat.ts](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/combat.ts)
- [turnMachine.ts](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/turnMachine.ts)
- [victory.ts](/Users/aaymeloglu/conductor/workspaces/theLostWorld/bandung-v1/src/engine/victory.ts)

The goal is not to centralize all logic in `cards.ts`, but to make cards the trigger point and let domain modules enforce the resulting state cleanly.

## Data Flow

1. Card text and payload live in JSON.
2. `drawEventCard` / `playEventCard` turn a card into state changes or pending resolution.
3. Domain modules read the resulting state:
   - combat checks protection or special battle context
   - adventure movement checks one-shot bonuses
   - victory/escape checks activated route items
   - turn logic clears expired region-based effects
4. Tests assert both the card data and the cross-module behavior.

## Testing Strategy

### Card Data Fixture

Create a card expectation fixture for all 34 cards. Each entry should include:

- `id`
- expected `name`
- an identifying `rulesText` snippet
- expected `effect.type`
- whether the card is immediate

This will catch placeholder regressions immediately.

### Behavior Tests

For each card family, add focused tests that prove:

- legal play windows
- illegal play rejection
- immediate draw behavior
- pending resolution behavior
- final state changes in the relevant subsystem

### Regression Tests

Where a card changes combat, turn movement, adventures, or escape logic, add at least one regression test in the subsystem’s own test file so the coupling is explicit and future changes fail loudly.

## Risks

- Some cards may imply small supporting rules that are not yet encoded in the engine.
- A few image texts may need careful transcription due to scan quality.
- The deck likely contains more special-case flows than the current partial system, so scope should be batched by effect family rather than by arbitrary card number order.

## Non-Goals

- UI implementation for every new card prompt in this pass
- a generic rules scripting language
- changing non-event systems unless required to execute a real card faithfully
