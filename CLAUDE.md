# CLAUDE.md -- The Lost World

## Project Overview

Web-based faithful adaptation of **Dinosaurs of the Lost World** (Avalon Hill, 1987). This is a board game about leading expeditions through a dinosaur-filled plateau, collecting Victory Points, and escaping first with 25 VP.

## Game Rules Reference

The original game has these core systems that must be faithfully implemented:

### Board Layout
- **Outer ring track**: Roll-and-move with VP-gated movement restrictions. Spaces trigger actions: find tools, trigger events, climb trees (peek at hidden encounters), move creatures, take additional turns.
- **Inner hex plateau**: Exploration map with 30 hexagonal "Unexplored Area" tiles that reveal creature lairs, towns, traps, and items when flipped.

### Turn Structure
Each turn has two mini-turns:
1. Roll two dice and move on the outer track (or skip to take an encounter on the inner board)
2. Resolve the resulting action on the plateau map

### Adventures
- 14 comic book-style adventures, each with 14-16 spaces
- Adventures take at least 3 turns to complete
- Spaces yield: experience cards, event cards, direct VP, or dinosaur battles

### Combat
- Each dinosaur has **strength** (2 for Pterodactyl up to 8 for T-Rex) and **speed** (1-3; stronger = slower)
- Expedition-vs-expedition combat: winner takes one experience card, non-weapon tool, or event card from loser; loser returns to camp and loses next turn

### Victory
First expedition to escape the Lost World with 25+ Victory Points wins.

### Card Types
- **Experience cards**: Gained through adventures and encounters
- **Event cards**: Triggered by board spaces and adventures
- **Tools/Weapons**: Found on the outer track; weapons used in combat, tools for exploration

### Dinosaurs
Megalosaurus, Iguanodon, Stegosaurus, Tyrannosaurus, Apatosaurus, Pterodactyl, Arthropleura, and others.

## Tech Stack

TBD -- to be decided as development begins.

## Development Guidelines

- Faithfulness to the original board game mechanics is the top priority
- Game logic must be cleanly separated from presentation
- All game state should be serializable for save/load and multiplayer sync
- Write tests for game logic -- especially combat resolution, movement rules, and victory conditions
- Keep the UI responsive and accessible
