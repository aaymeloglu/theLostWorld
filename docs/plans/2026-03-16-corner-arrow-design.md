# Corner Direction Marker Design

**Date:** 2026-03-16

## Goal

Add always-visible direction markers to the four outer-track corner tiles so players can tell which way movement continues after reaching a corner and what VP threshold applies there.

## Agreed Approach

- Render the marker directly on each corner tile.
- Keep the existing tile label and movement allowance badge.
- Use the existing outer-track metadata only: `isCorner`, `vpRequired`, and the square index.

## Rendering Plan

- Add a small corner-only overlay in the canvas track renderer.
- Show the corner `vpRequired` value and an arrow pointing in the direction the track continues after that corner.
- Map directions from the existing track order:
  - `0` -> left
  - `9` -> up
  - `18` -> right
  - `27` -> down
- Size the overlay from the rendered tile bounds so it remains legible responsively.
- Use a light badge with a dark outline so it reads against all existing tile colors.

## Scope

- Canvas/UI change only.
- No board data, game rules, or movement logic changes.
- Add a focused test for the corner-direction mapping rather than broad canvas snapshots.
