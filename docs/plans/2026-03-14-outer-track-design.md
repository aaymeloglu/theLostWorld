# Outer Track Accuracy — Design

## Overview

The current outer movement track is generated as a uniform 48-square rectangle with arbitrary action ordering and movement allowances. The reference board shows a specific perimeter layout with non-uniform spacing, side-specific rectangle proportions, and an exact sequence of actions and movement values. The fix is to make the outer track data-driven so gameplay and rendering both come from the same source.

## Decisions

- **Source of truth:** Add a dedicated `outerTrackLayout.json` file for the perimeter track, similar to how the inner plateau uses `boardLayout.json`.
- **Scope:** Match the original board's outer-track square order, movement allowances, start/corner spaces, and perimeter geometry. Keep styling improvements limited to low-effort changes that support that geometry.
- **Rendering model:** Store normalized board-relative layout values per space so the canvas can scale responsively without reintroducing procedural spacing errors.

## Data Model

Each outer-track entry will include:

- `index`
- `type`
- `movementAllowance`
- `label`
- `isStart`
- `isCorner`
- `vpRequired`
- `x`
- `y`
- `width`
- `height`

`x`, `y`, `width`, and `height` are normalized ratios against the full board canvas so the renderer can scale positions and sizes consistently.

## Engine Changes

- Replace the hardcoded `MOVEMENT_TRACK` definition in `src/engine/board.ts` with data loaded from `outerTrackLayout.json`.
- Preserve the existing exported helpers (`getSquare`, `getNextSquareIndex`, `getTrackLength`, `isCornerSquare`) so movement logic and game state stay stable.
- Keep the board index order sequential so movement logic remains simple and existing callers do not need structural changes.

## Rendering Changes

- Remove the rectangular-distribution track-position algorithm from the canvas utilities.
- Render each outer-track space directly from the JSON layout entry.
- Use entry-specific width and height so top/bottom spaces can be horizontal rectangles and left/right spaces can be vertical rectangles instead of a single forced square size.

## Testing

- Update board tests to validate the imported outer-track dataset rather than the old invented constants.
- Assert sequential indices, exactly one start space, valid corner metadata, and bounded movement allowances.
- Add assertions that the layout metadata exists for every track entry and is normalized.
