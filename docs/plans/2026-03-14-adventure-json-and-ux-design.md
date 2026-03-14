# Adventure JSON And UX Wiring — Design

## Overview

Adventure content currently lives inline in [`src/engine/adventureData.ts`](/Users/aaymeloglu/conductor/workspaces/theLostWorld/warsaw-v1/src/engine/adventureData.ts), while the gameplay engine in [`src/engine/adventures.ts`](/Users/aaymeloglu/conductor/workspaces/theLostWorld/warsaw-v1/src/engine/adventures.ts) is not connected to the turn flow or UI. This design splits the 15 charts into individual JSON files and wires a complete, playable adventure flow into the turn machine and React UI.

## Decisions

- **Data ownership**: Each adventure chart gets its own JSON file under `src/engine/adventures/`.
- **Stable engine API**: Keep `ADVENTURES`, `getAdventure`, and `REPEATABLE_ESCAPE_ADVENTURES` available from a typed index module so existing engine consumers do not need to know about the file split.
- **Turn-flow entry**: Adventures begin from the start of a turn when a player is already on a valid landmark or revealed adventure site, using the existing `skipToAdventure` concept instead of auto-starting on plateau arrival.
- **Adventure loop**: Once started, an adventure remains active until exit, completion, or combat-driven interruption; the player does not return to normal turn flow mid-adventure.
- **UX scope**: Add a dedicated adventure panel with current chart/frame context and controls rather than leaving adventure play hidden behind the generic action bar.
- **Movement options**: Support both rolling an adventure die and spending an Experience Card for adventure movement because the card model already exposes `movementValue`.

## Engine Changes

### Adventure data loading

- Create `src/engine/adventures/A.json` through `src/engine/adventures/O.json`.
- Move the current chart objects into those files without changing their data shape.
- Replace the monolithic inline definitions in `src/engine/adventureData.ts` with:
  - shared TypeScript types
  - JSON imports
  - a typed `ADVENTURES` map
  - `getAdventure(id)`
  - any startup validation needed to ensure file contents are internally consistent
- Validate:
  - exactly 15 chart IDs exist
  - each file ID matches its filename
  - `frames.length === totalFrames`
  - frame numbers are sequential and 1-indexed

### Turn-machine integration

- Extend `TurnAction` with explicit adventure actions rather than leaving adventure flow outside the reducer.
- Keep `skipToAdventure` as the entry action from `rollDice`, but make it validate the current hex/tile and move into a real adventure-start state.
- Call `startAdventure(...)` from the reducer path so the turn machine, not the UI, owns gameplay rules.
- Add reducer support for advancing the active adventure by:
  - a die roll result
  - an Experience Card movement value
- When `advanceAdventure(...)` starts combat, preserve that phase transition.
- When an adventure exits or completes, return to the normal post-turn state cleanly and leave the player back on the source landmark or at camp if forced there by other effects.

## UI Changes

### Adventure entry

- In the `rollDice` phase, surface an alternate "Have Adventure" action whenever the current player is eligible to start one.
- Eligibility should be derived from current hex/tile metadata, not duplicated in React-only logic.

### Dedicated adventure panel

- Add a focused panel shown during adventure start and active adventure play.
- Display:
  - chart ID and title
  - current landmark/site context
  - current frame number
  - current frame description/result
  - available movement controls
  - a compact list of Experience Cards that can be spent for movement
- Keep the existing bottom action area, but let the dedicated panel carry the adventure-specific controls and narration.

### Adventure progression UX

- Provide a clear default action to roll one die for the next frame.
- Provide a secondary action to spend an Experience Card by clicking/selecting a card with its movement value.
- Show resolved outcomes after each frame, including VP gains, card draws, battle transitions, exits, and completion.
- Show a completion/exit summary before normal turn flow resumes.

## Error Handling

- Disable adventure entry controls when the player is not eligible instead of relying on user-triggered exceptions.
- Keep engine-level validation and thrown errors for impossible states, malformed data, or reducer misuse.
- Fail fast during import/tests if any JSON chart is malformed or inconsistent.
- If an adventure action is attempted while no adventure is active, the reducer should reject it clearly rather than silently mutating unrelated state.

## Testing

- Keep and adapt the existing adventure engine tests so they read through the new JSON-backed loader.
- Add data-loading tests for:
  - all 15 files being present
  - per-file ID consistency
  - sequential frame numbering and frame-count validation
- Add reducer/controller tests for:
  - entering an adventure from `rollDice`
  - refusing adventure entry from a non-adventure hex
  - advancing by die roll
  - advancing by Experience Card movement value
  - battle transition during adventure advancement
  - clean exit/completion back to normal flow
- Add UI tests for:
  - showing the "Have Adventure" option when eligible
  - rendering the dedicated adventure panel
  - showing frame text and movement controls
  - spending an Experience Card from the panel

## Out Of Scope

- Full comic-panel artwork or animation treatment for adventure charts
- Reworking the existing combat system beyond the phase transitions adventure play already triggers
- Replacing the current game log with a richer narrative history view
