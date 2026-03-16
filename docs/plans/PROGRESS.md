# Implementation Progress

Tracks completion status against the implementation plans:
- Phases 1-14: [original plan](./2026-03-13-implementation-plan.md) (complete)
- Phases 15-18: [remaining plan](./2026-03-15-remaining-implementation.md) (in progress)

## Phase 1: Project Scaffolding
- [x] Task 1.1: Initialize Vite + React + TypeScript project

## Phase 2: Core Data Types and Game Constants
- [x] Task 2.1: Creature data (12 creatures, stats from Creature Chart)
- [x] Task 2.2: Tool and weapon data (19 tools, sets, escape items)
- [x] Task 2.3: Board topology — Movement Track (48 squares, 4 VP-gated corners)
- [x] Task 2.4: Board topology — Lost World hex map (61 hexes, 7 landmarks, 30 unexplored sites)
- [x] Task 2.5: Unexplored Site tiles (30 tiles: 11 landmarks, 4 hazards, 5 discoveries, 10 nothing)

## Phase 3: Game State and Turn Machine
- [x] Task 3.1: Core GameState type (full state, initialization, JSON serializable)
- [x] Task 3.2: Dice rolling (injectable randomness for testing)
- [x] Task 3.3: Turn state machine (pure function, phase transitions, player cycling)
- [x] Task 3.4: Movement Track movement rules (VP-gated corners, reversal logic)
- [x] Task 3.5: Lost World hex movement (BFS pathfinding, blocking rules, Canoe check)

## Phase 4: Movement Track Actions
- [x] Task 4.1-4.6: All 6 track actions (Climb Tree, Find Trail, Move Creature, Experience, Event, Find Tool)

## Phase 5: Exploration
- [x] Task 5.1-5.5: Full tile reveal system (landmarks, hazards, discoveries, nothing here, shortcut)

## Phase 6: Adventures
- [x] Task 6.1-6.4: Adventure system (15 charts, frame navigation, completion, repetition rules)

## Phase 7: Combat
- [x] Task 7.1-7.4: Combat and Chase Track (creature/expedition combat, weapons, chase mechanics)

## Phase 8: Cards
- [x] Task 8.1-8.3: Card decks and play mechanics (26 experience, 34 event, escape items)

## Phase 9: Victory and Escape
- [x] Task 9.1-9.2: VP tracking and escape system (25 VP + escape items to win)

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

## Phase 12+13: AI and Solitaire
- [x] RandomAI (legal random choices for all decision points)
- [x] AI turn execution (full automated turn)
- [x] Solitaire creature chart movement
- [x] Solitaire rules (40 turns, volcano, tool-loss death)
- [x] Creature autonomous movement with directional dice

## Phase 14: Save/Load
- [x] Auto-save to localStorage after every action
- [x] 5 manual save slots with metadata
- [x] Save/Load dialog UI
- [x] Continue from auto-save on main menu

## Phase 15: Gameplay Completeness
- [x] Task 15.1: Fix creature home advantage in combat
- [x] Task 15.2: Wire ally usage tracking in combat
- [x] Task 15.3: Extract adventure text from VASSAL images (15 adventures: A-O)
- [ ] Task 15.4: Verify adventure engine handles all action types
  Current status:
  - [x] All 15 adventure charts (`A-O`) now use verified source-backed text/effects data from the VASSAL images
  - [x] Adventure engine executes ordered source effects for battles, VP, draws, exits/completions, filming, ally gain, tool-gated branches, and ammo loss
  - [x] Adventure-related UI and turn-machine tests updated to the verified chart text
  - [ ] Remaining engine semantics: next-move requirements/penalties, explicit player choices during adventures, and escape-specific completion checks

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
