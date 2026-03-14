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
- [ ] Task 4.1: Climb a Tree
- [ ] Task 4.2: Find a Trail
- [ ] Task 4.3: Move a Creature
- [ ] Task 4.4: Experience
- [ ] Task 4.5: Event
- [ ] Task 4.6: Find a Tool

## Phase 5: Exploration
- [ ] Task 5.1: Tile reveal system
- [ ] Task 5.2: Landmark discovery
- [ ] Task 5.3: Hazard resolution
- [ ] Task 5.4: Discovery tiles
- [ ] Task 5.5: Nothing Here tiles

## Phase 6: Adventures
- [ ] Task 6.1: Adventure data model
- [ ] Task 6.2: Adventure state machine
- [ ] Task 6.3: Beyond Final Frame rule
- [ ] Task 6.4: Beyond First Frame rule

## Phase 7: Combat
- [ ] Task 7.1: Creature combat
- [ ] Task 7.2: Expedition vs Expedition combat
- [ ] Task 7.3: Battle strength calculation
- [ ] Task 7.4: Chase Track

## Phase 8: Cards
- [ ] Task 8.1: Experience Card deck
- [ ] Task 8.2: Event Card deck
- [ ] Task 8.3: Card play mechanics

## Phase 9: Victory and Escape
- [ ] Task 9.1: Escape the Plateau
- [ ] Task 9.2: VP tracking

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
