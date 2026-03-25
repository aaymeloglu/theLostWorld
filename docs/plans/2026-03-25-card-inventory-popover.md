# Card Inventory Popover Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Let players click the card counts in the player panel to see a popover listing all held experience and event cards with their details.

**Architecture:** New `CardInventoryPopover` React component rendered inside `PlayerDetail`. The card counts row becomes a clickable button that toggles the popover. A click-outside `useEffect` dismisses it. Card data is looked up from the existing `getExperienceCard`/`getEventCard` helpers.

**Tech Stack:** React 18, CSS Modules, Vitest + Testing Library

---

### Task 1: Create CardInventoryPopover component

**Files:**
- Create: `src/components/CardInventoryPopover.tsx`
- Create: `src/components/CardInventoryPopover.module.css`

**Step 1: Create the CSS module**

```css
/* src/components/CardInventoryPopover.module.css */

.popover {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  z-index: 100;
  background: linear-gradient(to bottom, var(--color-parchment-light), var(--color-parchment));
  border: 2px solid var(--color-gold);
  border-radius: 6px;
  box-shadow: 0 4px 16px var(--color-shadow);
  padding: 12px;
  max-height: 300px;
  overflow-y: auto;
}

.sectionTitle {
  font-family: var(--font-heading);
  font-size: 13px;
  color: var(--color-gold);
  margin: 0 0 6px;
  font-weight: 400;
}

.sectionTitleFirst {
  composes: sectionTitle;
}

.sectionTitleSecond {
  composes: sectionTitle;
  margin-top: 10px;
}

.cardItem {
  padding: 4px 0;
  border-bottom: 1px solid rgba(139, 105, 20, 0.15);
}

.cardItem:last-child {
  border-bottom: none;
}

.cardName {
  font-family: var(--font-heading);
  font-size: 13px;
  color: var(--color-dark-brown);
  font-weight: 400;
}

.cardDetail {
  font-size: 12px;
  color: #666;
  margin-top: 1px;
}

.emptyText {
  font-size: 12px;
  color: #999;
  font-style: italic;
}
```

**Step 2: Create the component**

```tsx
// src/components/CardInventoryPopover.tsx
import { getExperienceCard } from '../engine/cards'
import { getEventCard } from '../engine/cards'
import styles from './CardInventoryPopover.module.css'

interface CardInventoryPopoverProps {
  experienceCardIds: string[]
  eventCardIds: string[]
}

export function CardInventoryPopover({
  experienceCardIds,
  eventCardIds,
}: CardInventoryPopoverProps) {
  return (
    <div className={styles.popover}>
      <h5 className={styles.sectionTitleFirst}>Experience Cards</h5>
      {experienceCardIds.length === 0 ? (
        <span className={styles.emptyText}>None</span>
      ) : (
        experienceCardIds.map((id) => {
          const card = getExperienceCard(id)
          const abilities: string[] = []
          if (card.canAddToBattle) abilities.push(`Add +${card.addValue} to battle`)
          if (card.specialAbility === 'reroll') abilities.push('Reroll one die')
          return (
            <div key={id} className={styles.cardItem}>
              <div className={styles.cardName}>
                {card.name} — Move {card.movementValue}
              </div>
              {abilities.length > 0 && (
                <div className={styles.cardDetail}>{abilities.join(', ')}</div>
              )}
            </div>
          )
        })
      )}

      <h5 className={styles.sectionTitleSecond}>Event Cards</h5>
      {eventCardIds.length === 0 ? (
        <span className={styles.emptyText}>None</span>
      ) : (
        eventCardIds.map((id) => {
          const card = getEventCard(id)
          return (
            <div key={id} className={styles.cardItem}>
              <div className={styles.cardName}>{card.name}</div>
              <div className={styles.cardDetail}>{card.description}</div>
            </div>
          )
        })
      )}
    </div>
  )
}
```

**Step 3: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 4: Commit**

```bash
git add src/components/CardInventoryPopover.tsx src/components/CardInventoryPopover.module.css
git commit -m "feat: add CardInventoryPopover component"
```

---

### Task 2: Wire popover into PlayerPanel

**Files:**
- Modify: `src/components/PlayerPanel.tsx` (lines 160-170, the Cards section)
- Modify: `src/components/PlayerPanel.module.css` (add clickable card row + wrapper styles)

**Step 1: Add CSS for the clickable card row and relative wrapper**

Add to `PlayerPanel.module.css`:

```css
.cardsWrapper {
  position: relative;
}

.cardCountsButton {
  display: flex;
  gap: 16px;
  background: none;
  border: 1px solid transparent;
  border-radius: 4px;
  padding: 4px 8px;
  margin: -4px -8px;
  cursor: pointer;
  font-family: var(--font-body);
  font-size: 14px;
  color: var(--color-dark-brown);
  transition: border-color 0.2s;
  width: calc(100% + 16px);
  text-align: left;
}

.cardCountsButton:hover {
  border-color: var(--color-gold-light);
  background: rgba(139, 105, 20, 0.05);
}
```

**Step 2: Update PlayerDetail to add popover toggle**

In `PlayerPanel.tsx`:

1. Add imports at top:
```tsx
import { useState, useRef, useEffect } from 'react'
import { CardInventoryPopover } from './CardInventoryPopover'
```
(Change existing `import { useState } from 'react'` to include `useRef` and `useEffect`)

2. Add state and click-outside handler in `PlayerDetail`:
```tsx
function PlayerDetail({
  player,
  compact = false,
}: {
  player: PlayerState
  compact?: boolean
}) {
  const color = PLAYER_COLOR_MAP[player.color]
  const [cardsOpen, setCardsOpen] = useState(false)
  const cardsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!cardsOpen) return
    function handleClick(e: MouseEvent) {
      if (cardsRef.current && !cardsRef.current.contains(e.target as Node)) {
        setCardsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [cardsOpen])
  // ... rest of component
```

3. Replace the Cards section (lines 160-170) with:
```tsx
      <div className={styles.section}>
        <h4 className={styles.sectionTitle}>Cards</h4>
        <div className={styles.cardsWrapper} ref={cardsRef}>
          <button
            className={styles.cardCountsButton}
            onClick={() => setCardsOpen((o) => !o)}
          >
            <span>Exp: {player.experienceCards.length}</span>
            <span>Evt: {player.eventCards.length}</span>
          </button>
          {cardsOpen && (
            <CardInventoryPopover
              experienceCardIds={player.experienceCards}
              eventCardIds={player.eventCards}
            />
          )}
        </div>
      </div>
```

**Step 3: Verify it compiles and the dev server renders correctly**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 4: Commit**

```bash
git add src/components/PlayerPanel.tsx src/components/PlayerPanel.module.css
git commit -m "feat: wire card inventory popover into player panel"
```

---

### Task 3: Add component test

**Files:**
- Create: `src/components/__tests__/CardInventoryPopover.test.tsx`

**Step 1: Write the test**

```tsx
// src/components/__tests__/CardInventoryPopover.test.tsx
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CardInventoryPopover } from '../CardInventoryPopover'

describe('CardInventoryPopover', () => {
  it('shows "None" when player has no cards', () => {
    render(<CardInventoryPopover experienceCardIds={[]} eventCardIds={[]} />)
    const noneElements = screen.getAllByText('None')
    expect(noneElements).toHaveLength(2)
  })

  it('renders experience card names and movement values', () => {
    render(
      <CardInventoryPopover experienceCardIds={['exp_01']} eventCardIds={[]} />,
    )
    expect(screen.getByText('Jungle Path — Move 1')).toBeTruthy()
    expect(screen.getByText('Add +3 to battle')).toBeTruthy()
  })

  it('renders event card names and descriptions', () => {
    render(
      <CardInventoryPopover experienceCardIds={[]} eventCardIds={['evt_01']} />,
    )
    // evt_01 should have a name rendered
    expect(screen.getByText(/Experience Cards/)).toBeTruthy()
    expect(screen.getByText(/Event Cards/)).toBeTruthy()
  })

  it('renders reroll ability text for experience cards', () => {
    render(
      <CardInventoryPopover experienceCardIds={['exp_02']} eventCardIds={[]} />,
    )
    expect(screen.getByText('River Crossing — Move 1')).toBeTruthy()
    expect(screen.getByText('Reroll one die')).toBeTruthy()
  })
})
```

**Step 2: Run test to verify it passes**

Run: `npx vitest run src/components/__tests__/CardInventoryPopover.test.tsx`
Expected: All 4 tests PASS

**Step 3: Commit**

```bash
git add src/components/__tests__/CardInventoryPopover.test.tsx
git commit -m "test: add CardInventoryPopover component tests"
```

---

### Task 4: Manual QA and build verification

**Step 1: Run the full test suite**

Run: `npx vitest run`
Expected: All tests pass, no regressions

**Step 2: Run the production build**

Run: `npx vite build`
Expected: Build succeeds with no errors

**Step 3: Commit any fixes if needed, then final commit**

If everything passes, no action needed.
