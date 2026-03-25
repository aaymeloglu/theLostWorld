# Card Inventory Popover Design

**Date**: 2026-03-25
**Goal**: Let players inspect their held experience and event cards from the player panel.

## Interaction

- The "Cards" section in PlayerPanel becomes clickable (the "Exp: N  Evt: N" row)
- Clicking toggles a popover dropdown anchored below the card counts
- Clicking outside or clicking the counts again dismisses it
- If the player has zero cards, show "No cards" in the popover

## Popover Content

Two sections, each with a heading:

**Experience Cards** (or "None" if empty)
- Each card shows: name and movement value (e.g., "Jungle Path — Move 1")
- Below that, a brief ability line if applicable: "Add +3 to battle" or "Reroll one die"

**Event Cards** (or "None" if empty)
- Each card shows: name and description (from the event card's `description` field)

## Styling

- Parchment background matching the panel theme
- Positioned absolutely below the card counts, within the panel width
- Max-height with scroll if many cards
- Subtle border/shadow to distinguish from the panel

## Components

- New `CardInventoryPopover` component + CSS module
- State in `PlayerDetail` to track open/closed
- Click-outside handler to dismiss
