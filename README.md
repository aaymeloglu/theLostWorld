# Dinosaurs of the Lost World

A web-based faithful adaptation of **Dinosaurs of the Lost World**, the 1987 Avalon Hill board game based on Arthur Conan Doyle's classic novel *The Lost World*.

**Play now at [the-lost-world.vercel.app](https://the-lost-world.vercel.app/)**

## Quick Start

```bash
npm install
npm run dev
```

Then open [http://localhost:5173](http://localhost:5173) in your browser.

## Claude Code Setup

This repo enables the `typescript-lsp` plugin (see `.claude/settings.json`) so Claude Code
gets real TypeScript code intelligence — find-references, go-to-definition, and post-edit
diagnostics — instead of plain text search. It shells out to a language server binary that
must be installed globally:

```bash
npm install -g typescript-language-server typescript
```

This is only needed if you use Claude Code in this repo. Without it Claude Code still runs;
it just falls back to text search for navigating the TypeScript.

## How to Play

1. Click **New Game** from the main menu
2. Choose 1-4 players, name them, and optionally toggle AI for players 2-4
3. Click **Start Expedition**

Each turn:
- **Roll dice** to move your Expedition figure around the outer Movement Track
- **Resolve the track action** (find tools, draw cards, move creatures, etc.)
- **Move your pawn** on the inner Lost World hex map to explore

Discover landmarks, fight dinosaurs, collect 25 Victory Points, and escape the plateau to win.

## Game Modes

- **Hotseat multiplayer** (1-4 players on the same device)
- **AI opponents** (any player except Player 1 can be computer-controlled). Judgment calls (where to move, whether to start an adventure, when to spend the gas bomb, where to shove a creature) are made by **Jev**, TypeSafe's System One decision model, through a same-origin proxy (`api/jev.ts` in production, the Vite dev proxy locally with `TYPESAFE_API_KEY` in `.env.local`). Without a key, a heuristic random AI plays. See `src/ai/`.
- **Solitaire** (1 player, 40-turn limit, autonomous creature movement)

## Save/Load

- The game **auto-saves** after every action -- reload the page to continue
- **5 manual save slots** accessible via the Save/Load button during play
- **Continue** button on the main menu resumes your last session

## Running Tests

```bash
npm test
```

433 tests covering all game engine logic: creatures, tools, board topology, movement rules, combat, adventures, cards, exploration, victory conditions, AI, solitaire, and save/load.

## Tech Stack

- React 18 + TypeScript 5
- Vite (dev server and bundler)
- Vitest (testing)
- HTML5 Canvas (board rendering)
- localStorage (save system)
- No database, no server -- runs entirely in the browser as static files

## Project Structure

```
src/
  engine/          # Pure TypeScript game logic (no React dependencies)
    creatures.ts   # 12 creatures with stats from the Creature Chart
    tools.ts       # 19 tools and weapons
    board.ts       # 48-square Movement Track with VP-gated corners
    hexMap.ts      # 61-hex Lost World plateau with 7 landmarks
    tiles.ts       # 30 Unexplored Site tiles
    gameState.ts   # Central GameState type and initialization
    dice.ts        # Dice rolling with injectable randomness
    turnMachine.ts # Turn state machine (pure function)
    movement.ts    # Movement Track rules
    hexMovement.ts # Hex pathfinding and movement validation
    trackActions.ts# 6 track action types
    exploration.ts # Tile reveal and discovery system
    adventures.ts  # Adventure state machine
    adventureData.ts # 15 adventure charts with frame data
    combat.ts      # Battle resolution and Chase Track
    cards.ts       # Experience and Event card decks
    victory.ts     # VP tracking and escape system
    solitaire.ts   # Solitaire variant rules
    saveLoad.ts    # localStorage save/load
  components/      # React UI components
  canvas/          # Canvas board rendering
  ai/              # AI player module
  hooks/           # React hooks (game controller)
  styles/          # Theme constants
docs/
  rules-reference.md  # Complete transcription of the 1987 rulebook
  art-needs.md        # Art asset tracker
  plans/              # Design docs and implementation progress
```

## About the Original Game

**Dinosaurs of the Lost World** (Avalon Hill, 1987) is a board game for 1-4 players where each player leads an expedition to explore a mysterious plateau teeming with prehistoric creatures. The goal: be the first expedition to escape the Lost World with 25 Victory Points earned through discoveries, specimen collection, and surviving encounters with dinosaurs.

## License

TBD
