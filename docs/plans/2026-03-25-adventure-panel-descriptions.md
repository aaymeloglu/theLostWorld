# Adventure Panel Descriptions Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add brief panel art descriptions to every adventure frame so later image generation has source-backed prompt text.

**Architecture:** Extend the checked-in adventure frame schema with a new string field for panel art descriptions, validate it in tests, and populate each per-adventure JSON file from the attached source charts. Keep the existing rules text and engine effects unchanged.

**Tech Stack:** TypeScript, Vitest, JSON adventure data

---

### Task 1: Add schema coverage for panel descriptions

**Files:**
- Modify: `src/engine/__tests__/adventures.test.ts`

**Step 1: Write the failing test**

Add assertions that every raw checked-in frame exposes a non-empty `artDescription` string.

**Step 2: Run test to verify it fails**

Run: `npm test -- src/engine/__tests__/adventures.test.ts`
Expected: FAIL because current frame objects do not include `artDescription`.

### Task 2: Expose the new field in engine types

**Files:**
- Modify: `src/engine/adventureData.ts`

**Step 1: Write minimal implementation**

Add `artDescription: string` to `AdventureFrame` and make normalization fall back to `description` if old data is missing.

**Step 2: Run targeted test**

Run: `npm test -- src/engine/__tests__/adventures.test.ts`
Expected: still FAIL until the JSON data is populated.

### Task 3: Populate all adventure JSON files

**Files:**
- Modify: `src/engine/adventures/A.json`
- Modify: `src/engine/adventures/B.json`
- Modify: `src/engine/adventures/C.json`
- Modify: `src/engine/adventures/D.json`
- Modify: `src/engine/adventures/E.json`
- Modify: `src/engine/adventures/F.json`
- Modify: `src/engine/adventures/G.json`
- Modify: `src/engine/adventures/H.json`
- Modify: `src/engine/adventures/I.json`
- Modify: `src/engine/adventures/J.json`
- Modify: `src/engine/adventures/K.json`
- Modify: `src/engine/adventures/L.json`
- Modify: `src/engine/adventures/M.json`
- Modify: `src/engine/adventures/N.json`
- Modify: `src/engine/adventures/O.json`

**Step 1: Add source-backed art descriptions**

Populate each frame with a concise visual description of the panel art from the supplied chart images.

**Step 2: Run targeted test**

Run: `npm test -- src/engine/__tests__/adventures.test.ts`
Expected: PASS.

### Task 4: Lock a few source facts

**Files:**
- Modify: `src/engine/__tests__/adventureFacts.test.ts`

**Step 1: Write fact assertions**

Add a few representative expectations for exact `artDescription` values on known frames.

**Step 2: Run fact tests**

Run: `npm test -- src/engine/__tests__/adventureFacts.test.ts`
Expected: PASS.

### Task 5: Verify the adventure suite

**Files:**
- None

**Step 1: Run verification**

Run: `npm test -- src/engine/__tests__/adventures.test.ts src/engine/__tests__/adventureFacts.test.ts`
Expected: PASS.
