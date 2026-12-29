# Implementation Progress

Tracks completion status against the implementation plans:
- Phases 1-14: [original plan](./2026-03-13-implementation-plan.md)
- Phases 15-18: [remaining plan](./2026-03-15-remaining-implementation.md) (complete)
- Phase 19: [integration & wiring plan](./2026-07-11-integration-and-wiring.md) (complete)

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
- [x] Task 2.2: Tool and weapon data (18 physical Tool markers, including 2 combined markers; Rope and Tarpaulin are discovery tiles) — verified against the VASSAL 1.4 module (#72)
- [x] Task 2.3: Board topology — Movement Track (36 squares, 4 VP-gated corners) — verified against the VASSAL 1.4 module (#72)
- [x] Task 2.4: Board topology — Lost World hex map (60 hexes, 7 landmarks, 30 unexplored sites) — verified against the VASSAL 1.4 module (#72)
- [x] Task 2.5: Unexplored Site tiles (30 tiles: 11 landmarks, 3 hazards, 5 discoveries, 11 nothing — matches rules-reference §6.12; this line previously said 4 hazards/10 nothing in error)

## Phase 3: Game State and Turn Machine
- [x] Task 3.1: Core GameState type (full state, initialization, JSON serializable)
- [x] Task 3.2: Dice rolling and deck shuffling (injectable randomness for testing, replay, and sync)
- [x] Task 3.3: Turn state machine (pure function, phase transitions, player cycling, stacked lost/extra turns, solo turn counter)
- [x] Task 3.4: Movement Track movement rules (VP-gated corners, backward bounce handling, persistent facing and one-time corner passes)
- [x] Task 3.5: Lost World hex movement (BFS pathfinding, blocking rules, Canoe check)

## Phase 4: Movement Track Actions
- [x] Task 4.1-4.6: All 6 track actions — EXCEPT the Move-a-Creature attack declaration, which was never implemented (→ Task 19.4); relocation legality now enforces Camp, Central Lake, and Elasmosaurus restrictions

## Phase 5: Exploration
- [x] Task 5.1-5.5: Full tile reveal system (landmarks, persistent stop-on-entry hazards, discoveries, nothing here, stackable shortcut turns)

## Phase 6: Adventures
- [x] Task 6.1-6.4: Adventure system (15 charts, frame navigation, final-frame battles, completion/exit card returns, no-reward escape repeats)

## Phase 7: Combat
- [x] Task 7.1-7.4: Creature combat and Chase Track engine
- [x] Combat initiation routes 8.1B (Move-a-Creature attack) and 8.1C (expedition vs expedition), including defender-owned combat controls and winner-selected legal loot
- [x] Allies use canonical IDs, last for three battles, respect broken alliances, and are limited to one Allies weapon per battle
- [x] Trading (§11) — offers between Expeditions in the same hex (Camp included) before any attack; Tools (combined markers as one, rifles with ammo), Escape items, VP, and a blind count of Experience Cards; hand limit enforced; AIs answer offers but never propose — [design](./2026-09-25-trading-design.md)

## Phase 8: Cards
- [x] Task 8.1-8.3: Card decks, draw paths, and effect handlers implemented
- [x] Event-card RESOLUTION wiring — immediate cards pause the turn for required input, resume their originating flow, and remain conserved in the Event deck lifecycle
- [x] PLAYING optional event cards — current-player hand controls dispatch through the turn machine, enforce card requirements, pause for choices, and declare evt_21/22/23 as escape items; timing permits owner-turn phases (including reactive combat/chase play) except during an unresolved Event choice; cards printed "when ending your turn" wait for the end of the turn, and evt_28 replaces the Movement Track roll
- Event-card IDs and audited resolution rules are corrected (#60); persistent card effects and Experience Card roll specials are wired through engine and UI (#61)

## Phase 9: Victory and Escape
- [x] Task 9.2: VP tracking
- [x] Task 9.1: Escape the Plateau — escape-frame completion checks chart-specific items and current VP; successful escape ends the game with a final-score UI

## Phase 10+11: React UI and Canvas Board
- [x] App shell with menu/setup/playing views
- [x] Victorian journal-themed main menu
- [x] Game setup (1-4 players, names, AI toggle)
- [x] In-game layout (player panel, canvas board, game log, action panel)
- [x] In-game Rules / main-menu How to Play guide (quick start, nine rule topics, responsive layout, keyboard-accessible modal)
- [x] Canvas hex grid rendering with creature/pawn markers
- [x] Canvas movement track with player positions
- [x] Interactive hex and track click targeting
- [x] CSS dice display with animation
- [x] Phase-aware action panel
- Rival hands expose counts only; exact Experience/Event Card details are restricted to the current player
- In-game save/load controls are wired and covered by component tests (#70)

## Phase 12: AI Players
- [x] Task 12.1-12.2: RandomAI (legal random choices for core decision points)
- [x] Task 12.4: JevAI — `AIDecision` implemented by TypeSafe's Jev model (Choice/Noul over a hidden-information board description), async-capable interface, `createDefaultAI()` factory, locked-down `api/jev.ts` proxy for production
- [x] Task 12.3: AI turn integration — the controller schedules one state-machine action at a time with readable delays and stale-timer/StrictMode guards; AI decisions cover adventures, Events, optional cards, creature and expedition combat, loot, and chases

## Phase 13: Solitaire Variant
- [x] Task 13.1: Solitaire rules (40-turn clock, free extra turns, counted lost turns, Lava Pit-gated volcano, under-25 tie escape, tool-loss death)
- [x] Task 13.2: Creature autonomous movement with directional dice (fixed axial directions, right-turn deflection, species terrain rules, and staged attacks)

## Phase 14: Save/Load
- [x] Auto-save to localStorage after every action
- [x] 5 manual save slots with metadata
- [x] Save/Load dialog UI (main menu and in-game save/load controls)
- [x] Continue from auto-save on main menu
- [x] Save schema versioning/validation with legacy migration and user-visible load/action errors

## Phase 15: Gameplay Completeness
- [x] Task 15.1: Fix creature home advantage in combat (printed and tile-revealed home landmarks)
- [x] Task 15.2: Wire ally usage tracking in combat — Allies now last for the printed three battle uses
- [x] Task 15.3: Extract adventure text from VASSAL images (15 adventures: A-O), with useful-tool tables and audited frame effects corrected (#59)
- [x] Task 15.4: Remaining adventure semantics: next-move requirements/penalties, explicit item/card choices, no-reward escape repeats, and escape completion checks

## Phase 16: Core Art Assets
- [x] Creature icons (14 silhouettes) — generated via Nano Banana
- [x] Creature portraits (14 vintage illustrations) — generated via Nano Banana
- [x] Task 16.1: Board background art
- [x] Task 16.2: Unexplored tile art (30 game tiles, using 23 reusable raster assets)
- [x] Task 16.3: Expedition figure markers
- [x] Task 16.4: Card art (26 Experience + 34 Event faces, plus both card backs) — GPT Image
- [x] Task 16.5: Tool and weapon markers (22 items) — GPT Image

## Phase 17: UI Polish
- [x] Victorian journal theme (fonts, colors, parchment palette)
- [x] Task 17.1: Integrate board art into canvas
- [x] Task 17.2: Card display polish (draw banners, held-card thumbnails/full rules, and Event resolution art)
- [x] Task 17.3: General UI refinements (paper textures, ornamental dialogs, illustrated adventure frames, period dice, and reduced-motion-aware transitions)

## Phase 18: Adventure Illustrations (Low Priority)
- [x] Task 18.1: Generate adventure frame illustrations (231 images)

## Phase 19: Integration & Wiring — [plan](./2026-07-11-integration-and-wiring.md)
- [x] Task 19.1: Victory & escape (game can be won; game-over UI)
- [x] Task 19.2: Event-card resolution (pending events surface and resolve; deck conservation)
- [x] Task 19.3: Playing optional event cards (incl. escape items evt_21/22/23)
- [x] Task 19.4: Missing combat routes (Move-a-Creature attack, expedition vs expedition, loot rules)
- [x] Task 19.5: AI turn driver (seeded four-AI game runs through many rounds to a real escape victory without exceptions or stalls)
- [x] Task 19.6: Solitaire wiring (turn clock, creature chart, volcano, tool-loss death, and distinct result UI)
- [x] Task 19.7: Remaining adventure semantics (backward/card-required moves, explicit loss/return choices, evt_08 movement choice, and no-VP repeats)

## Bug backlog

Plain bugs from the 2026-07-11 audit are GitHub issues **#49–#73** — severity-ranked index in
[the audit doc](./2026-07-11-bug-audit.md). They are independent of Phase 19 and can be fixed
in parallel. Physical-component verification and corrections for the final audit issue, #72,
were completed against the official VASSAL 1.4 module.
