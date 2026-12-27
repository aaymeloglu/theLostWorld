# Dinosaurs of the Lost World

A web-based faithful adaptation of **Dinosaurs of the Lost World**, the 1987 Avalon Hill board game based on Arthur Conan Doyle's classic novel *The Lost World*.

## Spawn 7

GitHub is the source of truth for the [Spawn implementation](spawn/README.md). Run `npm ci` and `npm run spawn:test` with Node 24+ and Bun 1.5. The build uses the rules and interface in this repository. It supports solo expeditions, shared-device play and offline computer opponents.

The rest of this README describes the original browser prototype.

## Quick Start

```bash
npm install
npm run dev
```

Then open [http://localhost:5173](http://localhost:5173) in your browser.

## T3 Code Setup

The project uses these T3 Code project scripts:

| Name | Command | Settings |
| --- | --- | --- |
| Setup | `bash scripts/setup-worktree.sh` | Run on worktree creation |
| Dev | `npm run dev` | Automatically open preview at [localhost:5173](http://localhost:5173) |

Setup installs the locked dependencies with `npm ci`. In a new worktree, it also
copies `.vercel` and `.env.local` from the primary Git checkout when available,
preserving any configuration already present in the worktree. These files remain
Git-ignored. Setup can also be run manually in the primary checkout.

T3 stores the script entries in its project settings; configure the entries above
when adding this repository to another T3 installation. The setup implementation
is tracked in [`scripts/setup-worktree.sh`](scripts/setup-worktree.sh).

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

The Vitest suite covers the game engine (movement, combat and chases, adventures, cards, exploration, trading, victory, solitaire, save/load), the AI players, and the React components. A live test against the Jev API runs only when `TYPESAFE_API_KEY` is set.

## Tech Stack

- React 19 + TypeScript 5
- Vite (dev server and bundler)
- Vitest (testing)
- HTML5 Canvas (board rendering)
- localStorage (save system)
- No database: the game runs entirely in the browser as static files. The one server piece is a Vercel Edge Function (`api/jev.ts`) that proxies the AI opponent's calls to TypeSafe's Jev API so the key never reaches the browser.

## Project Structure

```
src/
  engine/          # Pure TypeScript game logic (no React dependencies)
    creatures.ts   # 14 creatures with stats from the Creature Chart
    tools.ts       # 18 Tool markers (two of them combined sets)
    board.ts       # 36-square Movement Track with VP-gated corners
    hexMap.ts      # 60-hex Lost World plateau with 7 printed landmarks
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
    creatureMovement.ts # Where Creatures may move
    cards.ts       # 26 Experience and 34 Event Cards
    allies.ts      # Indian and Apemen Allies
    losses.ts      # Losing Tools, ammunition, and VP
    trading.ts     # Trading between expeditions
    interaction.ts # Whose decision it is
    victory.ts     # VP tracking and escape system
    solitaire.ts   # Solitaire variant rules
    saveLoad.ts    # localStorage save/load, with repairs for older saves
  components/      # React UI components
  canvas/          # Canvas board rendering
  ai/              # AI players (RandomAI, JevAI) and the Jev client and proxy guard
  hooks/           # React hooks (game controller)
  styles/          # Theme constants
api/
  jev.ts           # Vercel Edge Function proxying the AI to TypeSafe's Jev API
public/assets/     # Game art (display-sized)
art-source/        # Full-size art originals (not served)
docs/
  rules-reference.md  # Complete transcription of the 1987 rulebook
  art-needs.md        # Art asset tracker
  plans/              # Design docs and implementation progress
```

## About the Original Game

**Dinosaurs of the Lost World** (Avalon Hill, 1987) is a board game for 1-4 players where each player leads an expedition to explore a mysterious plateau teeming with prehistoric creatures. The goal: be the first expedition to escape the Lost World with 25 Victory Points earned through discoveries, specimen collection, and surviving encounters with dinosaurs.

## Credits

This is an unofficial fan adaptation. It is not affiliated with, endorsed by, or sponsored by
Avalon Hill or Hasbro. *Dinosaurs of the Lost World* and Avalon Hill are trademarks of their
respective owners; the rules are transcribed here only to implement the game faithfully.

The setting comes from Arthur Conan Doyle's novel *The Lost World* (1912). The artwork was
generated with AI image models for this project (prompts in `docs/art-prompts.md`). Type is
set in Crimson Text and IM Fell English via Google Fonts.

## License

TBD
