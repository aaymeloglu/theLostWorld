# Implementation Progress

Tracks completion status against the [implementation plan](./2026-03-13-implementation-plan.md).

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

## Phase 10: React UI Shell
- [ ] Task 10.1: App layout and routing
- [ ] Task 10.2: Game setup screen
- [ ] Task 10.3: In-game layout
- [ ] Task 10.4: Dice rolling UI
- [ ] Task 10.5: Card display components

## Phase 11: Board Rendering (Canvas)
- [ ] Task 11.1: Canvas setup and hex grid rendering
- [ ] Task 11.2: Movement Track rendering
- [ ] Task 11.3: Interactive elements
- [ ] Task 11.4: Tile reveal animation
- [ ] Task 11.5: Chase Track rendering

## Phase 12: AI Players
- [ ] Task 12.1: AI action interface
- [ ] Task 12.2: Random AI
- [ ] Task 12.3: AI turn integration

## Phase 13: Solitaire Variant
- [ ] Task 13.1: Solitaire rules
- [ ] Task 13.2: Creature autonomous movement

## Phase 14: Save/Load
- [ ] Task 14.1: Auto-save to localStorage
- [ ] Task 14.2: Save slots UI

## Phase 15: Art and Polish
- [ ] Task 15.1: Art audit
- [ ] Task 15.2: Source available art
- [ ] Task 15.3: Generate missing art
- [ ] Task 15.4: Victorian journal UI theme
