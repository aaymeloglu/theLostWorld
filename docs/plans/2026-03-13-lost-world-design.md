# Dinosaurs of the Lost World — Design Document

## Goal

Faithful web-based adaptation of Dinosaurs of the Lost World (Avalon Hill, 1987). Playable in-browser, no server required, free to host as static files.

## Tech Stack

- **React + TypeScript** — React for UI (menus, card displays, player panels), HTML Canvas for board rendering
- **Vite** — bundler and dev server
- **Vitest** — unit and integration tests for game logic
- **Hosting** — static files on GitHub Pages, Netlify, or Vercel (free tier)
- **No database** — all state lives client-side

## Play Modes

- **1-4 players, hotseat** — all on the same device/browser
- **Human or AI** — at game start, players 2-4 can individually be set to human or computer-controlled
- **Original solitaire variant** — faithful to the 1987 rules
- **No networked multiplayer** (may revisit later)

## AI Strategy

- **Phase 1**: Simple/random — makes legal moves randomly, fights when forced
- **Phase 2**: Rule-based heuristic — prioritizes VP, avoids bad combat, seeks tools strategically

## Art Sourcing

- **Primary**: Source original art from digital archives (BoardGameGeek, hobbyist scans)
- **Gaps**: Track missing assets in `docs/art-needs.md` for generation via Codex/ChatGPT's built-in GPT Image workflow
- **No physical copy available** — all sourcing is from existing digital materials

## Visual Design

Victorian expedition journal aesthetic:
- Aged paper textures, serif fonts, hand-drawn flourishes
- Explorer's notebook feel wrapping the game mechanics
- Original board game art does the heavy lifting where available

## Save System

- **Auto-save** to localStorage after every action (resume on reload)
- **5 manual save slots** with names and timestamps
- Game state is a single serializable JSON object

## Architecture

### Separation of Concerns

- **Game engine** (pure TypeScript, no React) — state machine, rules, combat resolution, movement, VP tracking
- **Presentation** (React + Canvas) — board rendering, UI panels, animations
- **AI module** (pure TypeScript) — decision-making against the game state interface

### Game State

Single serializable object containing:
- Board state (outer track positions, inner hex tile reveals)
- Player state (position, VP, inventory: cards/tools/weapons)
- Adventure progress (current adventure, space within adventure, turns elapsed)
- Turn phase (which mini-turn, pending actions)
- Dinosaur positions on the plateau
- Deck states (draw piles, discard piles)

## Implementation Phases

1. **Core game engine** — state machine, turn structure, dice, movement rules, VP tracking. All testable with no UI.
2. **Board rendering** — outer track + inner hex plateau on Canvas, clickable spaces, tile reveal animations.
3. **Cards and adventures** — full card decks, adventure booklet system, encounter resolution.
4. **Combat** — dinosaur combat, expedition-vs-expedition combat.
5. **Players and AI** — player setup UI (1-4, human/AI toggle), simple AI, solitaire variant.
6. **Save/load and polish** — save slots, journal-style UI theming, sound effects.
7. **Art integration** — source original art throughout, generate missing assets via the built-in `imagegen` skill.

## Key Design Principles

- Faithfulness to original mechanics is the top priority
- Game logic must be fully testable without rendering
- All game state serializable for save/load
- YAGNI — no networked multiplayer, no features beyond the original game until the base game is complete
