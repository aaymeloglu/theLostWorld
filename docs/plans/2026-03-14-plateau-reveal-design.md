# Plateau Reveal On Entry — Design

## Overview

Entering an unexplored Lost World hex should immediately reveal and resolve that site. The current turn flow moves the pawn onto the plateau and then advances directly to `endTurn`, so the reveal system exists but is never invoked. This design fixes the rule in the engine and adds lightweight reveal feedback in the UI without making the UI responsible for gameplay rules.

## Decisions

- **Rules ownership**: Plateau entry rules live in the engine, not the UI.
- **Reveal timing**: Entering an unexplored hex reveals and resolves it immediately during `moveOnPlateau`.
- **Hazard re-entry**: Entering an already revealed hazard hex reapplies its effect in the same plateau-arrival path.
- **Shortcut handling**: `extraTurn` must be honored by `endTurn` so Shortcut reveals produce another roll for the same player.
- **Presentation scope**: Add a lightweight reveal banner now; leave full tile-flip animation for a later change.

## Engine Changes

### Plateau arrival resolution

- Update `advanceTurn(..., { type: 'moveOnPlateau' })` to route through a plateau-arrival helper after moving the pawn.
- If the destination hex is still in `unexploredTileAssignments`, call `revealTile`.
- If the destination hex is a revealed hazard, call `applyHazardReentry`.
- Otherwise, leave the state unchanged apart from the movement itself.
- Preserve the existing phase progression to `endTurn` once arrival resolution is complete.

### Extra turn handling

- Update `endTurn` / `advanceToNextPlayer` so `extraTurn` keeps the current player, clears the flag, resets `currentDiceRoll`, and returns to `rollDice`.
- This supports Shortcut reveals immediately and also makes the existing `extraTurn` flag meaningful for future track-action integration.

## UI Changes

### Reveal feedback

- Keep reveal logic out of React components.
- Derive a structured reveal event in `useGameController` from the `moveOnPlateau` state transition.
- Expose that event to `GameView` as presentation-only state.
- Show a short-lived reveal banner with the discovered tile name and outcome summary.

### Scope limits

- No new player input step is added.
- No full flip animation is added in this change.
- Existing board rendering remains the source of truth for revealed vs. unexplored hexes.

## Testing

- Add reducer-level tests for plateau entry into:
  - an unexplored hex
  - a revealed hazard
  - a normal hex
  - a Shortcut reveal that grants another turn
- Add one UI-level test for the reveal banner appearing when a reveal event is emitted.

## Out Of Scope

- Full cinematic tile-flip animation
- Wiring all movement-track action resolution into `turnMachine`
- Adventure flow changes after landmark discovery
