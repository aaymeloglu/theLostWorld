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

The build writes the runtime files and content-addressed references to the artwork to `dist/spawn/`. The smoke test drives these files with a small in-memory stand-in for Spawn boxes and player saves. It covers setup, the field guide, selecting a loadout, moving on the track and plateau, ending a turn, handing off to another human or a bot, saving and resuming. It cannot test the Spawn compiler, layout, file limits or persistence across real rooms.

## Runtime

- `table.tsx` binds the current player's save and routes button presses to the game.
- `view.ts` renders JSX as Spawn boxes, schedules effects and timers, and supplies the storage interface used by the save code.
- `board.tsx` uses the original track bounds, hex geometry, artwork and click handlers.
- `bots.ts` selects the existing offline computer player. The Vercel Jev proxy is outside this build.
- `build.ts` compiles CSS modules and assembles the world. The output references the existing pictures in Spawn’s asset store by their SHA-256 hashes. Source docs, history, development tools and credentials stay out.

The typefaces in `spawn/fonts` come from Google Fonts. [Crimson Text](https://github.com/google/fonts/tree/main/ofl/crimsontext) supplies the body and board lettering. [IM Fell English](https://github.com/google/fonts/tree/main/ofl/imfellenglish) supplies headings and scores. Each directory includes its SIL Open Font License.

## Updating the development world

GitHub is the source of truth. Use the game clone listed for your account by Spawn and read its AGENTS.md. Check that it is clean and pull the latest main before staging a change. Compare the engine in world.config.yaml first. This target runs on Spawn 7 core 2.

Run `npm run spawn:test` from the GitHub checkout. When artwork or fonts have changed, run `bun spawn/art.mjs <world-uuid>` with the target world's UUID. It uploads the WebP artwork and TrueType fonts with the local Spawn credential. It does not call Savi or generate images.

Copy only table.js, save.js, save.yml, world.yml and world.config.yaml from dist/spawn into the dedicated world clone. Preserve any newer engine settings and review the diff. Run `spawn preview --check` and `spawn preview` there, then test in a WebGPU browser. Check the menus, tablet and phone layout, movement, encounters and save slots. Pushing to Spawn main updates the development room. Publishing is a separate decision.
