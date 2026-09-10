# Adventure Panel Art Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Generate 231 adventure frame illustrations and display them as landscape banners in the AdventurePanel component.

**Architecture:** Each adventure frame's `artDescription` field gets wrapped in a consistent style prompt and fed to the Codex/ChatGPT built-in `imagegen` skill. Full-resolution PNG originals stay in the generator output directory; optimized WebP copies go to `public/assets/adventures/`. The AdventurePanel component gets an `<img>` banner that loads the image for the current frame, with graceful fallback if the image doesn't exist.

**Tech Stack:** React, CSS Modules, built-in GPT Image generation

---

### Task 1: Update AdventurePanel component to display frame art

**Files:**
- Modify: `src/components/AdventurePanel.tsx`
- Modify: `src/components/AdventurePanel.module.css`

**Step 1: Add artImageSrc prop and banner image to AdventurePanel.tsx**

Add a new optional prop `artImageSrc` (string | undefined) to AdventurePanelProps. Render an `<img>` banner in the body section, above the frame meta and description. Use an `onError` handler to hide the image if it fails to load (graceful fallback).

```tsx
// Add to AdventurePanelProps interface:
artImageSrc?: string

// Add state for image loading:
const [imageError, setImageError] = React.useState(false)

// Reset error state when src changes:
React.useEffect(() => {
  setImageError(false)
}, [artImageSrc])

// Render banner in the body, before frameMeta:
{artImageSrc && !imageError && (
  <img
    className={styles.artBanner}
    src={artImageSrc}
    alt=""
    onError={() => setImageError(true)}
  />
)}
```

Note: `import React` may need to be added if not already imported (check `useState` and `useEffect` usage).

**Step 2: Add banner styles to AdventurePanel.module.css**

```css
.artBanner {
  width: 100%;
  border-radius: 6px;
  object-fit: cover;
  max-height: 200px;
}
```

**Step 3: Pass artImageSrc from GameView.tsx**

In `src/components/GameView.tsx`, where `<AdventurePanel>` is rendered (~line 180), add the new prop:

```tsx
artImageSrc={
  inAdventurePhase && currentPlayer.currentAdventureFrame > 0
    ? `/assets/adventures/${visibleAdventure.id}-${String(currentPlayer.currentAdventureFrame).padStart(2, '0')}.webp`
    : undefined
}
```

**Step 4: Verify the build compiles**

Run: `npx vite build`
Expected: Build succeeds with no type errors.

**Step 5: Commit**

```bash
git add src/components/AdventurePanel.tsx src/components/AdventurePanel.module.css src/components/GameView.tsx
git commit -m "feat: add art banner to adventure panel with graceful fallback"
```

---

### Task 2: Generate adventure art for adventures A-E

Generate images for adventures A through E using the built-in `imagegen` skill.

**For each frame in each adventure (A.json through E.json):**

1. Read the frame's `artDescription` from the JSON file
2. Call the built-in image-generation tool with:
   - **prompt:** `Vintage adventure comic book panel, bold ink linework with muted watercolor washes, warm earthy palette of browns olive greens and amber, 1920s expedition serial style, [artDescription], no text no border no frame no caption no labels`
   - **aspectRatio:** `16:9`
   - **quality:** `quality`
   - **fileName:** `{adventureId}-{frameNumber zero-padded}.webp` (e.g. `A-01.webp`)
3. Move the generated file to `public/assets/adventures/`

**Adventures in this batch:**
- A: 16 frames (A-01 through A-16)
- B: 16 frames (B-01 through B-16)
- C: 16 frames (C-01 through C-16)
- D: 15 frames (D-01 through D-15)
- E: 15 frames (E-01 through E-15)

Total: 78 images

**After batch: Commit**

```bash
git add public/assets/adventures/
git commit -m "art: generate adventure panel illustrations for adventures A-E"
```

---

### Task 3: Generate adventure art for adventures F-J

Same process as Task 2 for adventures F through J.

**Adventures in this batch:**
- F: 16 frames (F-01 through F-16)
- G: 14 frames (G-01 through G-14)
- H: 15 frames (H-01 through H-15)
- I: 14 frames (I-01 through I-14)
- J: 15 frames (J-01 through J-15)

Total: 74 images

**After batch: Commit**

```bash
git add public/assets/adventures/
git commit -m "art: generate adventure panel illustrations for adventures F-J"
```

---

### Task 4: Generate adventure art for adventures K-O

Same process as Task 2 for adventures K through O.

**Adventures in this batch:**
- K: 16 frames (K-01 through K-16)
- L: 15 frames (L-01 through L-15)
- M: 16 frames (M-01 through M-16)
- N: 16 frames (N-01 through N-16)
- O: 16 frames (O-01 through O-16)

Total: 79 images

**After batch: Commit**

```bash
git add public/assets/adventures/
git commit -m "art: generate adventure panel illustrations for adventures K-O"
```

---

### Task 5: Update art-prompts.md with per-image prompts

**Files:**
- Modify: `docs/art-prompts.md`

After all images are generated, append the actual prompts used for each image to the "Adventure Panel Art" section of `docs/art-prompts.md`, organized by adventure letter. This ensures reproducibility.

**Commit:**

```bash
git add docs/art-prompts.md
git commit -m "docs: add adventure panel art prompts to art-prompts.md"
```

---

### Task 6: Verify integration end-to-end

**Step 1:** Run `npx vite build` — should succeed.

**Step 2:** Run `npx vite preview` or `npx vite` dev server and manually verify:
- Adventure panel shows banner image when on a frame
- Image changes when frame number changes
- No broken image if file is missing
- Panel layout looks good with the banner

**Step 3:** Spot-check a few images across different adventures for style consistency.
