# Implementation Progress

Tracks completion status against the implementation plans:
- Phases 1-14: [original plan](./2026-03-13-implementation-plan.md)
- Phases 15-18: [remaining plan](./2026-03-15-remaining-implementation.md) (15 mostly done; 16-18 open)
- Phase 19: [integration & wiring plan](./2026-07-11-integration-and-wiring.md) (open — start here for gameplay work)

> **2026-07-11 correction:** a full audit ([bug audit](./2026-07-11-bug-audit.md)) found that
> Phases 9, 12.3, and 13 — and parts of 7 and 8 — had their engine modules written and
> unit-tested but never wired into the turn machine or UI. Those boxes were previously checked;
> they have been unchecked below and the missing integration work is now Phase 19.
> Plain bugs (as opposed to unwired features) are tracked as GitHub issues **#49–#73** — see
> the audit doc's issue index. **A box may only be checked when the feature works end-to-end
> through `advanceTurn`/the UI, not when its module exists with unit tests.**

## Phase 1: Project Scaffolding
- [x] Task 1.1: Initialize Vite + React + TypeScript project

## Phase 2: Core Data Types and Game Constants
- [x] Task 2.1: Creature data (12 creatures, stats from Creature Chart)
- [x] Task 2.2: Tool and weapon data (19 tools, sets, escape items) — pile composition under verification, see issue #72
- [x] Task 2.3: Board topology — Movement Track (currently 36 squares, 4 VP-gated corners; count vs original board under verification, see issue #72)
- [x] Task 2.4: Board topology — Lost World hex map (currently 67 hexes, 7 landmarks, 30 unexplored sites; count under verification, see issue #72)
- [x] Task 2.5: Unexplored Site tiles (30 tiles: 11 landmarks, 3 hazards, 5 discoveries, 11 nothing — matches rules-reference §6.12; this line previously said 4 hazards/10 nothing in error)

## Phase 3: Game State and Turn Machine
- [x] Task 3.1: Core GameState type (full state, initialization, JSON serializable)
- [x] Task 3.2: Dice rolling (injectable randomness for testing) — deck shuffles still use raw Math.random, see issue #73
- [x] Task 3.3: Turn state machine (pure function, phase transitions, player cycling) — known bugs: stacked lost turns, solo turn counter (issue #54)
- [x] Task 3.4: Movement Track movement rules (VP-gated corners, reversal logic) — known bugs: backward corner pass-through, corner passes unrecorded, facing not persisted (issue #49)
- [x] Task 3.5: Lost World hex movement (BFS pathfinding, blocking rules, Canoe check)

## Phase 4: Movement Track Actions
- [x] Task 4.1-4.6: All 6 track actions — EXCEPT the Move-a-Creature attack declaration, which was never implemented (→ Task 19.4); creature-move legality bugs in issue #67

## Phase 5: Exploration
- [x] Task 5.1-5.5: Full tile reveal system (landmarks, hazards, discoveries, nothing here, shortcut) — hazard re-entry semantics bug in issue #66

## Phase 6: Adventures
- [x] Task 6.1-6.4: Adventure system (15 charts, frame navigation, completion, repetition rules) — critical bugs open: final-frame battles skipped (#55), mid-adventure event soft-lock (#56), escape-adventure VP farming (#57), exit card-return (#58)

## Phase 7: Combat
- [x] Task 7.1-7.4: Creature combat and Chase Track engine
- [ ] Combat initiation routes 8.1B (Move-a-Creature attack) and 8.1C (expedition vs expedition) — never wired (→ Task 19.4). Chase/ally bugs open: #50, #51, #52, #53, #62

## Phase 8: Cards
- [x] Task 8.1-8.3: Card decks, draw paths, and effect handlers implemented
- [ ] Event-card RESOLUTION wiring — `pendingEventResolution`/`resolvePendingEvent` have no consumers; immediate cards currently vanish on draw (→ Task 19.2)
- [ ] PLAYING optional event cards — `playEventCard` unreachable from UI; escape cards evt_21/22/23 stuck in hand (→ Task 19.3)
- Card data bugs open: #60, #61

## Phase 9: Victory and Escape
- [x] Task 9.2: VP tracking
- [ ] Task 9.1: Escape the Plateau — **the game currently cannot be won.** `checkVictory`/`attemptEscape` are dead code; `completeAdventure` never checks VP/escape items/escape frame; no game-over UI (→ Task 19.1)

## Phase 10+11: React UI and Canvas Board
- [x] App shell with menu/setup/playing views
- [x] Victorian journal-themed main menu
- [x] Game setup (1-4 players, names, AI toggle)
- [x] In-game layout (player panel, canvas board, game log, action panel)
- [x] Canvas hex grid rendering with creature/pawn markers
- [x] Canvas movement track with player positions
- [x] Interactive hex and track click targeting
- [x] CSS dice display with animation
- [x] Phase-aware action panel
- UI bugs open: #70 (in-game load dialog dead), #71 (hidden-hand leak)

## Phase 12: AI Players
- [x] Task 12.1-12.2: RandomAI (legal random choices for core decision points)
- [ ] Task 12.3: AI turn integration — `executeAITurn` has zero production callers; AI players stall waiting for human input; AI adventure play dead-ends (→ Task 19.5)

## Phase 13: Solitaire Variant
- [ ] Task 13.1: Solitaire rules (40 turns, volcano, tool-loss death) — module exists with zero callers; solo turn counter frozen (issue #54) (→ Task 19.6)
- [ ] Task 13.2: Creature autonomous movement with directional dice — unwired, and has known latent bugs (direction mapping, right-turn deflection, §17.5 attacks) (→ Task 19.6)

## Phase 14: Save/Load
- [x] Auto-save to localStorage after every action
- [x] 5 manual save slots with metadata
- [x] Save/Load dialog UI (main menu; the in-game dialog can only save — issue #70)
- [x] Continue from auto-save on main menu
- [ ] Save schema versioning/validation — old-format saves silently freeze the game (issue #70)

## Phase 15: Gameplay Completeness
- [x] Task 15.1: Fix creature home advantage in combat — works for printed-landmark creatures only; Apemen (tile-revealed home) never get it (issue #62)
- [x] Task 15.2: Wire ally usage tracking in combat — implemented as single-use; the rulebook says 3 uses (issue #52)
- [x] Task 15.3: Extract adventure text from VASSAL images (15 adventures: A-O) — data errors open in issue #59
- [ ] Task 15.4: Remaining adventure semantics: next-move requirements/penalties, explicit player choices, escape completion checks (→ Task 19.7, with the escape checks in Task 19.1)

## Phase 16: Core Art Assets
- [x] Creature icons (14 silhouettes) — generated via Nano Banana
- [x] Creature portraits (14 vintage illustrations) — generated via Nano Banana
- [ ] Task 16.1: Board background art
- [ ] Task 16.2: Unexplored tile art (30 tiles)
- [ ] Task 16.3: Expedition figure markers
- [ ] Task 16.4: Card art (26 experience + 34 event)
- [ ] Task 16.5: Tool and weapon markers (18 items)

## Phase 17: UI Polish
- [x] Victorian journal theme (fonts, colors, parchment palette)
- [ ] Task 17.1: Integrate board art into canvas
- [ ] Task 17.2: Card display polish
- [ ] Task 17.3: General UI refinements

## Phase 18: Adventure Illustrations (Low Priority)
- [ ] Task 18.1: Generate adventure frame illustrations (~225 images)

## Phase 19: Integration & Wiring — [plan](./2026-07-11-integration-and-wiring.md)
- [ ] Task 19.1: Victory & escape (game can be won; game-over UI)
- [ ] Task 19.2: Event-card resolution (pending events surface and resolve; deck conservation)
- [ ] Task 19.3: Playing optional event cards (incl. escape items evt_21/22/23)
- [ ] Task 19.4: Missing combat routes (Move-a-Creature attack, expedition vs expedition, loot rules)
- [ ] Task 19.5: AI turn driver (all-AI game runs to completion)
- [ ] Task 19.6: Solitaire wiring (turn clock, creature chart, volcano, tool-loss death)
- [ ] Task 19.7: Remaining adventure semantics (next-move penalties, player choices, no-VP repeats)

## Bug backlog

Plain bugs from the 2026-07-11 audit are GitHub issues **#49–#73** — severity-ranked index in
[the audit doc](./2026-07-11-bug-audit.md). They are independent of Phase 19 and can be fixed
in parallel. Highest priority: #55, #56, #70 (soft-locks / session loss), then #49, #50, #51,
#52, #54, #57 (core rules).
