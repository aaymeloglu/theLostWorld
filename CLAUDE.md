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
- 15 comic book-style adventures (charts A–O), each with 14-16 spaces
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

- **React 19 + TypeScript 5** — React for UI chrome, HTML5 Canvas for board rendering
- **Vite** — bundler and dev server
- **Vitest** — unit and integration tests
- **No database** — all state in localStorage (auto-save + 5 manual save slots)
- **Deployed on Vercel** — auto-deploys from `main`; live at [the-lost-world.vercel.app](https://the-lost-world.vercel.app/). Keep the build Vercel-compatible (no custom server; output is static files from `vite build`). The one exception is `api/jev.ts`, a Vercel Edge Function that proxies the AI opponent's calls to TypeSafe's Jev API so the key never ships to the browser. It only forwards requests matching the exact shape in `src/ai/jevProxyGuard.ts`; keep it that way. Requires `TYPESAFE_API_KEY` in the Vercel project env.
- **CLI tools available**: `gh` (GitHub CLI) for PRs/issues, `vercel` CLI for deployment management
- **Debugging failed Vercel deployments**: Use `vercel inspect <deployment-url-or-id> --logs` to get full build logs. Use `vercel ls the-lost-world` to list recent deployments and find failures. Note: `vercel logs` is for runtime logs only, not build errors.
- **Image generation**: Use Codex/ChatGPT's built-in `imagegen` skill and GPT Image for all new project artwork. It uses the signed-in Codex allowance and does not require `OPENAI_API_KEY` or `GEMINI_API_KEY`. Generate one distinct asset per call, save final files under `public/assets/`, and record the prompts in `docs/art-prompts.md`. The legacy `.mcp.json` Gemini server is not part of the production art workflow.

### Architecture

- `src/engine/` — Pure TypeScript game engine (no React). State machine where `advanceTurn(state, action) => newState`. Fully testable without rendering.
- `src/components/` — React UI components (menus, card displays, player panels)
- `src/canvas/` — Canvas rendering for the board (outer track + inner hex plateau)
- `src/ai/` — AI player module consuming the same GameState interface. `RandomAI` (sync, seeded, used in tests) and `JevAI` (TypeSafe Jev model via a same-origin proxy) implement `AIDecision`; `createDefaultAI()` picks one

## Progress

Current implementation status is tracked in [`docs/plans/PROGRESS.md`](docs/plans/PROGRESS.md). Check it before starting work to see what's done and what's next.

Full implementation plan: [`docs/plans/2026-03-13-implementation-plan.md`](docs/plans/2026-03-13-implementation-plan.md)
Complete rules reference: [`docs/rules-reference.md`](docs/rules-reference.md)
Art direction (visual vision): [`docs/ART_DIRECTION.md`](docs/ART_DIRECTION.md)
Art asset tracker: [`docs/art-needs.md`](docs/art-needs.md)
Art generation prompts: [`docs/art-prompts.md`](docs/art-prompts.md)

## CSS / Styling Guidelines

- **All component styles go in CSS Module files** (`ComponentName.module.css`), not inline style objects
- **CSS custom properties** are defined in `src/styles/theme.css` and imported via `src/index.css`. Use `var(--color-parchment)` etc. in CSS files
- **`src/styles/theme.ts`** still exists for values needed in JS/canvas code (PLAYER_COLOR_MAP, SQUARE_TYPE_ICONS, COLORS for canvas rendering). Keep it in sync with `theme.css`
- **Shared styles** live in `src/styles/common.module.css` and are composed into component modules via CSS Modules `composes` syntax
- **Inline styles are only for truly dynamic values** — e.g. player colors from state, conditional border colors. Static appearance always goes in CSS
- **Conditional class toggling**: use template literals — `` className={`${styles.btn} ${isActive ? styles.active : ''}`} ``
- **Do not use** styled-components, emotion, Tailwind, or other CSS-in-JS libraries
- When creating a new component, create a matching `.module.css` file alongside it

## Testable Component Architecture

When a component has substantial state or branching logic alongside its JSX, split the logic out so it can be tested in Node without a browser. A component should contain logic OR JSX, not heavy amounts of both — but trivial components don't need this treatment.

- Pure helpers live in `<name>Logic.ts` (e.g. `gameViewLogic.ts`, `weaponToggleLogic.ts`). Zero React imports; tested as plain functions.
- Stateful logic with side effects lives in `use<Name>.ts` (e.g. `useSaveLoadDialog.ts`). Side-effect deps (storage, API, toaster) are injected via the args so tests can pass fakes — no module mocking.
- The component file becomes a thin JSX shell that calls the hook/helpers and wires return values to children.

Apply this only when extraction adds test value. A 60-line component that reads props and renders does not need three files.

## Development Guidelines

- Pin all `dependencies` and `devDependencies` in `package.json` to exact versions. Do not use version ranges such as `^` or `~`; use `npm install --save-exact` when adding or updating packages, and commit the updated lockfile.
- Faithfulness to the original board game mechanics is the top priority
- Game logic must be cleanly separated from presentation
- All game state should be serializable for save/load and multiplayer sync
- Write tests for game logic -- especially combat resolution, movement rules, and victory conditions
- Keep the UI responsive and accessible

## Code Intelligence (LSP)

The TypeScript language server is available for this repo. Use it — game logic, state
types, and UI components are interconnected, and the type boundary is load-bearing.

- Run `findReferences` before renaming or changing the signature of shared types,
  game-state shapes, or exported functions. Don't refactor across components blind.
- Use `goToDefinition` to navigate unfamiliar code instead of guessing from grep.
- Check LSP diagnostics after every edit, before moving on — keep `theme.ts` and
  `theme.css` in sync as called out above, and let the checker catch the drift.
