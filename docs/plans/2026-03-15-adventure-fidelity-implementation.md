# Adventure Fidelity Implementation Plan

## Status

- [x] Tasks 1-8 completed: extraction tooling, verified source transcription, source-backed `A-O` migration, UI/turn-machine/test updates, and initial engine semantics for ordered effects, conditional tool checks, and ammo loss
- [x] Remaining semantic work: next-move instructions, explicit adventure choices, and escape-specific completion rules — finished in [PROGRESS](./PROGRESS.md) Task 15.4 and Phase 19 Task 19.7
- Latest implementation checkpoint: commit `bd88ea8` (`feat: finish adventure chart migration`)

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the hallucinated adventure chart data with verified image-derived content for charts A through O, and extend the engine/UI so every functional chart component can be executed faithfully.

**Architecture:** First generate local OCR/cropping artifacts and manually verify every chart into review files under `.context/`. Then TDD the checked-in schema, loader, adventure interpreter, combat continuation, and UI against those verified facts. Adventure frames should store literal source text plus structured ordered effects so fidelity and execution remain aligned.

**Tech Stack:** TypeScript 5, React 19, Vite 8, Vitest 4, local image assets from `~/Downloads/DOTLW-VASSAL-Module/images`, local OCR via `tesseract`.

---

### Task 1: Build local chart extraction tooling

**Files:**
- Create: `scripts/extract-adventure-panels.mjs`
- Create: `scripts/__tests__/extract-adventure-panels.test.mjs`
- Create: `.context/adventure-ocr/.gitkeep`

**Step 1: Write the failing test**

```js
// scripts/__tests__/extract-adventure-panels.test.mjs
import { describe, it, expect } from 'vitest'
import { extractChartManifest } from '../extract-adventure-panels.mjs'

describe('extractChartManifest', () => {
  it('returns the 15 numbered panels for Adventure A', async () => {
    const manifest = await extractChartManifest('A')
    expect(manifest.chartId).toBe('A')
    expect(manifest.panels).toHaveLength(15)
    expect(manifest.imagePath.endsWith('A Adventure.png')).toBe(true)
  })
})
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run scripts/__tests__/extract-adventure-panels.test.mjs`
Expected: FAIL because `extractChartManifest` does not exist yet.

**Step 3: Write the minimal implementation**

Implement `extractChartManifest(chartId)` in `scripts/extract-adventure-panels.mjs` to:

- map `A` through `O` to `~/Downloads/DOTLW-VASSAL-Module/images/<ID> Adventure.png`
- return a manifest object with `chartId`, `imagePath`, and a `panels` array sized to the known frame count for that chart
- expose a CLI that can later write crops/OCR text into `.context/adventure-ocr/<ID>/`

Minimal export shape:

```js
export async function extractChartManifest(chartId) {
  return {
    chartId,
    imagePath: resolveImagePath(chartId),
    panels: Array.from({ length: PANEL_COUNTS[chartId] }, (_, i) => ({
      number: i + 1,
      cropPath: '',
      ocrPath: '',
    })),
  }
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run scripts/__tests__/extract-adventure-panels.test.mjs`
Expected: PASS

**Step 5: Generate local review artifacts**

Run: `node scripts/extract-adventure-panels.mjs --all`
Expected: `.context/adventure-ocr/A` through `.context/adventure-ocr/O` created with image crops and OCR text files.

**Step 6: Commit**

```bash
git add scripts/extract-adventure-panels.mjs scripts/__tests__/extract-adventure-panels.test.mjs
git commit -m "test: add adventure panel extraction tooling"
```

### Task 2: Read and verify all chart text into local review files

**Files:**
- Create: `.context/adventure-ocr/A/verified.json`
- Create: `.context/adventure-ocr/B/verified.json`
- Create: `.context/adventure-ocr/C/verified.json`
- Create: `.context/adventure-ocr/D/verified.json`
- Create: `.context/adventure-ocr/E/verified.json`
- Create: `.context/adventure-ocr/F/verified.json`
- Create: `.context/adventure-ocr/G/verified.json`
- Create: `.context/adventure-ocr/H/verified.json`
- Create: `.context/adventure-ocr/I/verified.json`
- Create: `.context/adventure-ocr/J/verified.json`
- Create: `.context/adventure-ocr/K/verified.json`
- Create: `.context/adventure-ocr/L/verified.json`
- Create: `.context/adventure-ocr/M/verified.json`
- Create: `.context/adventure-ocr/N/verified.json`
- Create: `.context/adventure-ocr/O/verified.json`

**Step 1: Read every source image**

Read:

- `~/Downloads/DOTLW-VASSAL-Module/images/A Adventure.png`
- `~/Downloads/DOTLW-VASSAL-Module/images/B Adventure.png`
- `~/Downloads/DOTLW-VASSAL-Module/images/C Adventure.png`
- `~/Downloads/DOTLW-VASSAL-Module/images/D Adventure.png`
- `~/Downloads/DOTLW-VASSAL-Module/images/E Adventure.png`
- `~/Downloads/DOTLW-VASSAL-Module/images/F Adventure.png`
- `~/Downloads/DOTLW-VASSAL-Module/images/G Adventure.png`
- `~/Downloads/DOTLW-VASSAL-Module/images/H Adventure.png`
- `~/Downloads/DOTLW-VASSAL-Module/images/I Adventure.png`
- `~/Downloads/DOTLW-VASSAL-Module/images/J Adventure.png`
- `~/Downloads/DOTLW-VASSAL-Module/images/K Adventure.png`
- `~/Downloads/DOTLW-VASSAL-Module/images/L Adventure.png`
- `~/Downloads/DOTLW-VASSAL-Module/images/M Adventure.png`
- `~/Downloads/DOTLW-VASSAL-Module/images/N Adventure.png`
- `~/Downloads/DOTLW-VASSAL-Module/images/O Adventure.png`

**Step 2: Write verified local transcriptions**

For each chart, write `.context/adventure-ocr/<ID>/verified.json` with:

```json
{
  "id": "A",
  "title": "Apatosaurus Swamp Adventure",
  "startingBonuses": {
    "experienceCards": 1,
    "tools": { "fishTank": 1, "canoe": 1 }
  },
  "footerText": "Return all Experience Cards; draw 1 new Experience Card if Adventure completed.",
  "frames": [
    {
      "number": 1,
      "sourceText": {
        "headline": "Carnivores hunt here!",
        "instruction": "Battle Tyrannosaurus."
      },
      "effects": [
        { "type": "battle", "target": "tyrannosaurus" }
      ]
    }
  ]
}
```

Every value in these local files must be manually verified against the image. Do not copy current checked-in JSON text into them.

**Step 3: Spot-check completeness**

Run: `jq '.frames | length' .context/adventure-ocr/*/verified.json`
Expected: counts match source charts before any checked-in JSON changes begin.

### Task 3: TDD the checked-in adventure schema and loader

**Files:**
- Modify: `src/engine/adventureData.ts`
- Modify: `src/engine/__tests__/adventures.test.ts`
- Create: `src/engine/__tests__/adventureFacts.test.ts`

**Step 1: Write the failing tests**

Add loader assertions that each checked-in adventure frame has:

- `sourceText`
- `effects`
- validated ordered effect types
- validated start-of-chart tool bonus data

Add source-fact tests against a few reviewed truths, for example:

```ts
it('Adventure A frame 1 matches the source chart', () => {
  const frame = getAdventure('A').frames[0]
  expect(frame.sourceText.headline).toBe('Carnivores hunt here!')
  expect(frame.effects).toContainEqual({
    type: 'battle',
    target: 'tyrannosaurus',
  })
})

it('Adventure F frame 14 grants Indian allies and completes the adventure', () => {
  const frame = getAdventure('F').frames[13]
  expect(frame.effects).toContainEqual({ type: 'gainAlly', ally: 'indians' })
  expect(frame.effects).toContainEqual({ type: 'completeAdventure' })
})
```

**Step 2: Run tests to verify they fail**

Run: `npx vitest run src/engine/__tests__/adventures.test.ts src/engine/__tests__/adventureFacts.test.ts`
Expected: FAIL because the current JSON shape and content do not match the new assertions.

**Step 3: Write the minimal implementation**

Update `src/engine/adventureData.ts` to define the richer types:

```ts
export interface AdventureFrameText {
  headline?: string
  instruction?: string
  footerNote?: string
}

export type AdventureEffect =
  | { type: 'battle'; target: string }
  | { type: 'gainVP'; amount: number; condition?: ToolCondition }
  | { type: 'drawExperienceCards'; count: number; condition?: ToolCondition }
  | { type: 'drawEventCard' }
  | { type: 'loseTool'; count: number }
  | { type: 'loseAmmo'; count: number }
  | { type: 'loseExperienceCards'; count: number }
  | { type: 'moveBackward'; frames: number; timing: 'now' | 'nextMove' }
  | { type: 'returnToCamp' }
  | { type: 'gainAlly'; ally: 'indians' | 'apemen' }
  | { type: 'exitAdventure' }
  | { type: 'completeAdventure' }
  | { type: 'choice'; choiceId: string; options: AdventureChoiceOption[] }
```

Keep validation in `validateAdventureChart()` and reject any checked-in chart that is missing `sourceText`, `effects`, or uses an unsupported effect discriminator.

**Step 4: Run tests to verify the loader is ready**

Run: `npx vitest run src/engine/__tests__/adventures.test.ts src/engine/__tests__/adventureFacts.test.ts`
Expected: still FAIL on data content, but type/validation failures should now point to the JSON files rather than missing schema support.

**Step 5: Commit**

```bash
git add src/engine/adventureData.ts src/engine/__tests__/adventures.test.ts src/engine/__tests__/adventureFacts.test.ts
git commit -m "test: redesign adventure data schema for source fidelity"
```

### Task 4: Replace checked-in JSON for adventures A through E

**Files:**
- Modify: `src/engine/adventures/A.json`
- Modify: `src/engine/adventures/B.json`
- Modify: `src/engine/adventures/C.json`
- Modify: `src/engine/adventures/D.json`
- Modify: `src/engine/adventures/E.json`
- Modify: `src/engine/__tests__/adventureFacts.test.ts`

**Step 1: Write the failing source-fact tests**

Add one or two chart-specific assertions per adventure from the verified local files, for example:

```ts
it('Adventure C frame 1 begins with a battle against Elasmosaurus', () => {
  const frame = getAdventure('C').frames[0]
  expect(frame.effects).toContainEqual({ type: 'battle', target: 'elasmosaurus' })
})

it('Adventure D includes a choice to play an Experience Card or exit', () => {
  const frame = getAdventure('D').frames[2]
  expect(frame.effects).toContainEqual({
    type: 'choice',
    choiceId: 'd-frame-3',
    options: expect.any(Array),
  })
})
```

**Step 2: Run tests to verify they fail**

Run: `npx vitest run src/engine/__tests__/adventureFacts.test.ts -t "Adventure [ABCDE]"`
Expected: FAIL

**Step 3: Write the minimal implementation**

Replace `A.json` through `E.json` using only the reviewed `.context/adventure-ocr/<ID>/verified.json` content. Keep the literal chart text and structured effects aligned panel by panel.

**Step 4: Run tests to verify they pass**

Run: `npx vitest run src/engine/__tests__/adventures.test.ts src/engine/__tests__/adventureFacts.test.ts`
Expected: PASS for A-E source facts; remaining failures should be limited to adventures not yet migrated.

**Step 5: Commit**

```bash
git add src/engine/adventures/A.json src/engine/adventures/B.json src/engine/adventures/C.json src/engine/adventures/D.json src/engine/adventures/E.json src/engine/__tests__/adventureFacts.test.ts
git commit -m "fix: replace adventures A through E with verified source data"
```

### Task 5: Replace checked-in JSON for adventures F through J

**Files:**
- Modify: `src/engine/adventures/F.json`
- Modify: `src/engine/adventures/G.json`
- Modify: `src/engine/adventures/H.json`
- Modify: `src/engine/adventures/I.json`
- Modify: `src/engine/adventures/J.json`
- Modify: `src/engine/__tests__/adventureFacts.test.ts`

**Step 1: Write the failing source-fact tests**

Add reviewed assertions for F-J, including:

- Indian ally gain and completion on F
- escape-repeat structure on I
- any frame that loses ammo or returns to camp

**Step 2: Run tests to verify they fail**

Run: `npx vitest run src/engine/__tests__/adventureFacts.test.ts -t "Adventure [FGHIJ]"`
Expected: FAIL

**Step 3: Write the minimal implementation**

Replace `F.json` through `J.json` from the reviewed local transcriptions.

**Step 4: Run tests to verify they pass**

Run: `npx vitest run src/engine/__tests__/adventures.test.ts src/engine/__tests__/adventureFacts.test.ts`
Expected: PASS for F-J source facts.

**Step 5: Commit**

```bash
git add src/engine/adventures/F.json src/engine/adventures/G.json src/engine/adventures/H.json src/engine/adventures/I.json src/engine/adventures/J.json src/engine/__tests__/adventureFacts.test.ts
git commit -m "fix: replace adventures F through J with verified source data"
```

### Task 6: Replace checked-in JSON for adventures K through O

**Files:**
- Modify: `src/engine/adventures/K.json`
- Modify: `src/engine/adventures/L.json`
- Modify: `src/engine/adventures/M.json`
- Modify: `src/engine/adventures/N.json`
- Modify: `src/engine/adventures/O.json`
- Modify: `src/engine/__tests__/adventureFacts.test.ts`

**Step 1: Write the failing source-fact tests**

Add reviewed assertions for K-O, including:

- return-to-camp choice frames
- camera-conditional VP frames
- battle-plus-completion frames

**Step 2: Run tests to verify they fail**

Run: `npx vitest run src/engine/__tests__/adventureFacts.test.ts -t "Adventure [KLMNO]"`
Expected: FAIL

**Step 3: Write the minimal implementation**

Replace `K.json` through `O.json` from the reviewed local transcriptions.

**Step 4: Run tests to verify they pass**

Run: `npx vitest run src/engine/__tests__/adventures.test.ts src/engine/__tests__/adventureFacts.test.ts`
Expected: PASS for all 15 verified charts.

**Step 5: Commit**

```bash
git add src/engine/adventures/K.json src/engine/adventures/L.json src/engine/adventures/M.json src/engine/adventures/N.json src/engine/adventures/O.json src/engine/__tests__/adventureFacts.test.ts
git commit -m "fix: replace adventures K through O with verified source data"
```

### Task 7: TDD the new adventure interpreter effect families

**Files:**
- Modify: `src/engine/adventures.ts`
- Modify: `src/engine/__tests__/adventures.test.ts`
- Modify: `src/engine/gameState.ts`

**Step 1: Write the failing tests**

Add tests for each effect family not supported by the current engine, for example:

```ts
it('queues a choice when a frame offers play-an-experience-card or return-to-camp', () => {
  const result = advanceAdventure(stateAtChoiceFrame, 0, 1)
  expect(result.state.pendingAdventureChoice).toEqual({
    choiceId: 'n-frame-7',
    options: expect.any(Array),
  })
})

it('applies loseAmmo effects by consuming one rifle round', () => {
  const result = advanceAdventure(stateAtAmmoLossFrame, 0, 1)
  expect(result.state.players[0].rifleAmmo[0]).toBe(4)
})

it('stores post-combat continuation for battle-plus-completion frames', () => {
  const result = advanceAdventure(stateAtBattleCompletionFrame, 0, 1)
  expect(result.state.pendingAdventureCombatResolution).toEqual({
    chartId: 'N',
    frameNumber: 16,
    followUpEffects: [{ type: 'completeAdventure' }],
  })
})
```

**Step 2: Run tests to verify they fail**

Run: `npx vitest run src/engine/__tests__/adventures.test.ts`
Expected: FAIL on missing state and missing effect handling.

**Step 3: Write the minimal implementation**

In `src/engine/gameState.ts`, add:

```ts
pendingAdventureChoice: PendingAdventureChoice | null
pendingAdventureCombatResolution: PendingAdventureCombatResolution | null
adventureSummary: AdventureSummary | null
```

In `src/engine/adventures.ts`, replace the single-action resolver with ordered effect interpretation that:

- iterates `frame.effects`
- applies immediate effects
- pauses for choices
- queues follow-up effects after battle
- writes summary/log output from resolved literal text

**Step 4: Run tests to verify they pass**

Run: `npx vitest run src/engine/__tests__/adventures.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/engine/adventures.ts src/engine/gameState.ts src/engine/__tests__/adventures.test.ts
git commit -m "feat: add adventure effect interpreter"
```

### Task 8: TDD reducer actions for adventure choices and combat continuation

**Files:**
- Modify: `src/engine/turnMachine.ts`
- Modify: `src/engine/combat.ts`
- Modify: `src/engine/__tests__/turnMachine.test.ts`
- Modify: `src/engine/__tests__/combat.test.ts`

**Step 1: Write the failing tests**

Add reducer tests for:

- resolving a pending adventure choice
- resuming queued adventure follow-up after combat
- preserving normal end-turn behavior after exit/completion summaries are acknowledged

Example:

```ts
it('resolves an adventure choice through the reducer', () => {
  const next = advanceTurn(stateWithPendingAdventureChoice, {
    type: 'resolveAdventureChoice',
    optionId: 'return-to-camp',
  })
  expect(next.players[0].pawnHexId).toBe('camp')
  expect(next.pendingAdventureChoice).toBeNull()
})
```

**Step 2: Run tests to verify they fail**

Run: `npx vitest run src/engine/__tests__/turnMachine.test.ts src/engine/__tests__/combat.test.ts`
Expected: FAIL because the new actions and continuation hooks are missing.

**Step 3: Write the minimal implementation**

Extend `TurnAction` in `src/engine/turnMachine.ts`:

```ts
| { type: 'resolveAdventureChoice'; optionId: string }
| { type: 'acknowledgeAdventureSummary' }
```

Teach combat/adventure integration to call back into the queued post-combat adventure resolution after combat finishes.

**Step 4: Run tests to verify they pass**

Run: `npx vitest run src/engine/__tests__/turnMachine.test.ts src/engine/__tests__/combat.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/engine/turnMachine.ts src/engine/combat.ts src/engine/__tests__/turnMachine.test.ts src/engine/__tests__/combat.test.ts
git commit -m "feat: wire reducer adventure choices and combat continuation"
```

### Task 9: TDD the adventure panel UI for new choice and summary states

**Files:**
- Modify: `src/components/AdventurePanel.tsx`
- Modify: `src/components/GameView.tsx`
- Modify: `src/components/__tests__/GameView.test.tsx`
- Modify: `src/hooks/useGameController.ts`

**Step 1: Write the failing tests**

Add UI tests that verify:

- literal frame text is shown from `sourceText`
- choice options render when `pendingAdventureChoice` exists
- a completion/exit summary is shown when `adventureSummary` exists

Example:

```tsx
it('renders adventure choices from pending adventure state', () => {
  render(<GameView state={stateWithPendingAdventureChoice} ... />)
  expect(screen.getByRole('button', { name: /return to camp/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /play an experience card/i })).toBeInTheDocument()
})
```

**Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/__tests__/GameView.test.tsx`
Expected: FAIL

**Step 3: Write the minimal implementation**

Update the game controller and adventure panel so the UI dispatches:

- `resolveAdventureChoice`
- `acknowledgeAdventureSummary`

Render literal text blocks and available choice actions from the engine-owned state.

**Step 4: Run tests to verify they pass**

Run: `npx vitest run src/components/__tests__/GameView.test.tsx`
Expected: PASS

**Step 5: Commit**

```bash
git add src/components/AdventurePanel.tsx src/components/GameView.tsx src/components/__tests__/GameView.test.tsx src/hooks/useGameController.ts
git commit -m "feat: render adventure choices and summaries in the UI"
```

### Task 10: Full verification and cleanup

**Files:**
- Modify: `README.md` (only if behavior/user-visible adventure flow needs documenting)

**Step 1: Run the focused engine and UI suites**

Run: `npx vitest run src/engine/__tests__/adventures.test.ts src/engine/__tests__/adventureFacts.test.ts src/engine/__tests__/turnMachine.test.ts src/engine/__tests__/combat.test.ts src/components/__tests__/GameView.test.tsx`
Expected: PASS

**Step 2: Run the full suite**

Run: `npm test`
Expected: PASS

**Step 3: Run lint and build**

Run: `npm run lint`
Expected: PASS

Run: `npm run build`
Expected: PASS

**Step 4: Commit**

```bash
git add src README.md
git commit -m "feat: ship faithful adventure charts and execution flow"
```
