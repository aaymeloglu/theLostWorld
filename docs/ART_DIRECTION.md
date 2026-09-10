# Art Direction

The living visual vision for The Lost World. Update this whenever the aesthetic direction shifts or a new asset category is introduced.

Companion files:
- [`docs/art-needs.md`](art-needs.md) — asset inventory and tracker
- [`docs/art-prompts.md`](art-prompts.md) — prompt library for image generation

## Core Aesthetic

**Vintage natural-history journal meets 1920s adventure serial.** The game evokes a turn-of-the-century explorer's field notebook: aged paper, sepia and warm-earth tones, hand-drawn illustration. Faithful in spirit to the 1987 Avalon Hill board game, but rendered as if the original had been lavishly illustrated by a Victorian naturalist.

Two illustration registers coexist intentionally:

1. **Reference register** — creature portraits, hex tile faces. Calm, study-like, sepia pencil/ink. Like plates from a field guide.
2. **Action register** — adventure panel banners. Dynamic, ink-and-watercolor, more saturated. Like serial pulp covers.

Both share the warm earthy palette so they read as one world.

## Palette

- **Base**: aged parchment, warm beige (`#e8d9b8`-ish family)
- **Ink**: deep brown-black, never pure black on UI surfaces
- **Wash tones**: sepia browns, olive green, amber, dusty red
- **Avoid**: cool blues/purples in art, neon or saturated primaries, pure white backgrounds, modern flat-design palettes

UI accent colors (player tokens) live in `src/styles/theme.ts` (`PLAYER_COLOR_MAP`) and may be more saturated — they're game-state markers, not art.

## Asset Categories

| Category | Style | Format | Source |
|---|---|---|---|
| Creature icons (hex markers) | Bold black silhouette on warm beige, no detail | 1:1 PNG, ~16px display | Generated (Gemini/Nano Banana) |
| Creature portraits (tooltips) | Sepia pencil/ink, full-bleed, naturalist plate style minus the labels | 3:4 PNG, ~64×85px display | Generated |
| Adventure panel banners | Bold ink + muted watercolor wash, action scene | 16:9 PNG, full-width banner | Generated |
| Board / tiles / tools / cards | Ink-and-watercolor game components — see [`art-needs.md`](art-needs.md) | Optimized WebP | Generated with GPT Image; original scans preferred where available |

## Sources In Use

- **Codex/ChatGPT built-in `imagegen` skill (GPT Image)** — default for all new production art
- **Gemini/Nano Banana** — historical source for the creature and adventure assets already present; do not use for new generations unless explicitly requested
- **Original 1987 board scan** — desired but not yet sourced for board, tiles, cards

## UI Chrome (current)

- CSS modules in `src/components/`, custom properties in `src/styles/theme.css`
- Parchment-leaning palette intended; specifics still evolving
- No styled-components / Tailwind — see [`CLAUDE.md`](../CLAUDE.md) "CSS / Styling Guidelines"

## Prompt-Engineering Lessons (Hard-Won)

Image models will sabotage the look if you let them. Keep these rules:

- **Ban the word "label"** and its cousins ("plate", "field sketch", "annotation", "caption", "nameplate") — they trigger the model to add scientific labels and borders.
- **Avoid "vintage", "naturalist", "1920s adventure serial", "comic book panel"** in the *style prefix* — same problem. The full template in [`art-prompts.md`](art-prompts.md) wraps these safely.
- **The verbose no-text suffix is mandatory.** Short forms like "no text no border" are unreliable. Use the full "absolutely zero text zero words zero letters..." litany from `art-prompts.md`.
- **Indoor descriptions drift modern.** For adventure frames mentioning cages, specimens, or labs, append "outdoors on a prehistoric plateau".
- **Don't say the creature's name** in portrait prompts — describe it ("a sail-backed synapsid reptile" beats "a Dimetrodon"). Names trigger labels.

## Known Issues / Tensions

- `art-needs.md` is partly stale — adventure chart art is shipped (218/231 frames), tracker still reads "needed".
- Board, tiles, tools, expedition figures, and card backs are all unsourced. The game currently runs without them.
- Two illustration registers (reference vs action) is a deliberate choice but worth re-examining if a player ever finds it jarring.

## Decisions Log

Record settled visual decisions here so they don't get re-litigated.

- **2026-03-25** — Adventure panels use ink + watercolor (action register), not the sepia pencil of creature portraits. Two-register approach is intentional.
- **2026-03-25** — Avoid "comic book panel" in prompts — adds speech bubbles. Use "1920s adventure serial artwork" instead (in body, not style prefix).
- **(creature art rollout)** — Creature icons are bold black silhouettes on warm beige, optimized for ~16px display. Portraits are full-bleed sepia naturalist illustrations.
