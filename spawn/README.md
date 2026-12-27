# Lost World on Spawn 7

This branch targets the existing solitaire, hotseat and computer-opponent modes. Each player has their own table. Online seats on different devices are not implemented.

GitHub holds the editable source. The build reuses the TypeScript rules, setup, turn controller and component logic. Changes belong here. Never commit a Spawn credential, a Vercel environment file or the generated world.

## Build and check

Use Node 24 or newer, Bun 1.5 and the pinned dependencies.

```sh
npm ci
npm run spawn:test
npm test
```

The build writes the runtime files and local artwork to `dist/spawn/`. The smoke test drives these files with a small in-memory stand-in for Spawn boxes and player saves. It covers setup, the field guide, selecting a loadout, moving on the track and plateau, ending a turn, handing off to another human or a bot, saving and resuming. It cannot test the Spawn compiler, layout, file limits or persistence across real rooms.

## Runtime

- `table.tsx` binds the current player's save and routes button presses to the game.
- `view.ts` renders JSX as Spawn boxes, schedules effects and timers, and supplies the storage interface used by the save code.
- `board.tsx` uses the original track bounds, hex geometry, artwork and click handlers.
- `bots.ts` selects the existing offline computer player. The Vercel Jev proxy is outside this build.
- `build.ts` compiles CSS modules and assembles the world. Only runtime files and artwork go in the output. Source docs, history, development tools and credentials stay out.

## Live verification still required

Use an authorized clone of the owner's world. Read its AGENTS.md and engine reference before integrating the generated files. Preserve the world's engine configuration. Check how that engine handles local images, box children and variable-length per-player data. Run a private preview and test on desktop and phone, including a reload and a combat or adventure. Keep the public release separate from development pushes.
