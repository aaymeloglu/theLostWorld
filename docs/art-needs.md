# Art Asset Tracker

Track all visual assets needed for the game. Status: `needed` | `sourced` | `placeholder` | `generated`

## Board Assets

| Asset | Description | Status | Source/Notes |
|-------|-------------|--------|-------------|
| Board background | Full outer track + inner plateau | generated | Split into optimized track and plateau layers in `public/assets/board/` |
| Hex grid overlay | Inner plateau hex boundaries | generated | Drawn crisply by Canvas over the generated plateau art |
| Movement Track squares | Individual square graphics | generated | Canvas track remains legible over generated track art |
| Chase Track | Coiled track between board sections | generated | Drawn by Canvas with generated chase pawn artwork |
| Camp hex | Starting camp location art | generated | `public/assets/board/camp-hex.webp` |
| Fixed landmark hexes | Central Lake, Indian Caves, Rocky Tract, Pinnacle, Marsh, Watering Place | generated | Integrated into plateau background and Canvas labels |

## Tile Assets (30 Unexplored Sites)

| Asset | Status | Notes |
|-------|--------|-------|
| Tile back (generic unexplored) | generated | White star design |
| 11 Landmark tile faces | generated | Each has distinct landmark artwork |
| 3 Hazard tile faces | generated | Bamboo Brake, Carnivorous Plant Patch, Pit Trap (Lava Pit is a Landmark) |
| 5 Discovery tile faces | generated | Tarpaulin, Lost Map, Rope, Lost Camp, Shortcut |
| 11 Nothing Here tile faces | generated | Three visual variants reused across the eleven tiles |

## Creature Art (14 creatures)

| Creature | Icon (hex marker) | Portrait (tooltip) | Status |
|----------|-------------------|-------------------|--------|
| Pterodactyl | generated | generated | Silhouette icon + vintage portrait |
| Dimetrodon | generated | generated | Silhouette icon + vintage portrait |
| Arthropleura | generated | generated | Silhouette icon + vintage portrait |
| Iguanodon | generated | generated | Silhouette icon + vintage portrait |
| Megalosaurus | generated | generated | Silhouette icon + vintage portrait |
| Stegosaurus | generated | generated | Silhouette icon + vintage portrait |
| Tyrannosaurus | generated | generated | Silhouette icon + vintage portrait |
| Apatosaurus | generated | generated | Silhouette icon + vintage portrait |
| Indians | generated | generated | Silhouette icon + vintage portrait |
| Apemen | generated | generated | Silhouette icon + vintage portrait |
| Elasmosaurus | generated | generated | Silhouette icon + vintage portrait |
| Ankylosaurus | generated | generated | Silhouette icon + vintage portrait |
| Phorusrhacos | generated | generated | Silhouette icon + vintage portrait |
| Triceratops | generated | generated | Silhouette icon + vintage portrait |

All creature icons are bold black silhouettes on warm beige, optimized for ~16px display.
All creature portraits are vintage natural history illustrations.

The game ships them as WebP sized for display: 128×128 icons and 256 px-wide portraits in
`public/assets/dinosaurs/` (about 0.4 MB in all). The full-size generated PNGs (1024² icons,
896×1200 portraits) are kept in `art-source/dinosaurs/`, which is not served; re-export from
there with `cwebp -q 85 -resize 128 128` (icons) and `cwebp -q 80 -resize 256 0` (portraits).

## Expedition Figures (4 colors)

| Color | Figure | Status |
|-------|--------|--------|
| Red | Arrow-shaped expedition figure | generated | High-contrast GPT Image revision for 24px display |
| Blue | Arrow-shaped expedition figure | generated | High-contrast GPT Image revision for 24px display |
| Green | Arrow-shaped expedition figure | generated | High-contrast GPT Image revision for 24px display |
| Yellow | Arrow-shaped expedition figure | generated | High-contrast GPT Image revision for 24px display |
| Chase | Expedition-in-Flight figure | generated |

## Card Art

| Card Type | Count | Status | Notes |
|-----------|-------|--------|-------|
| Experience Card backs | 1 | generated | Optimized WebP in `public/assets/cards/experience/` |
| Experience Card faces | 26 | generated | Unique scene, movement value, and ability treatment |
| Event Card backs | 1 | generated | Optimized WebP in `public/assets/cards/event/` |
| Event Card faces (black) | 20 | generated | Charcoal border; held/player-choice cards |
| Event Card faces (red) | 14 | generated | Oxblood border; immediate-play cards |

Card illustrations use concise display copy. The authoritative `rulesText` remains rendered by the game when the card is drawn/resolved and in the held-card “Full rules” disclosure.

## Tool/Weapon Markers (22)

| Tool | Status | Notes |
|------|--------|-------|
| Binoculars | generated | |
| Pole | generated | |
| Rope | generated | |
| Canoe | generated | |
| Egg Crate | generated | |
| Fish Tank | generated | |
| Food Stores | generated | Set with Flashlight |
| Flashlight | generated | Set with Food Stores |
| Gas Bomb | generated | Weapon |
| Gifts | generated | |
| Lariat | generated | |
| Protective Clothing | generated | Set with Hose |
| Hose | generated | Set with Protective Clothing |
| Machete | generated | |
| Net | generated | |
| Rifle | generated | Weapon |
| Shovel | generated | |
| Specimen Cage | generated | |
| Camera | generated | |
| Pick | generated | |
| Protective Cage | generated | |
| Tarpaulin | generated | |

## Adventure Chart Art (15 charts, ~225 frames total)

| Chart | Adventure Name | Frames | Status |
|-------|---------------|--------|--------|
| A | Central Lake (alt) | 16 | generated |
| B | Apemen | 16 | generated |
| C | Central Lake | 16 | generated |
| D | Geyser | 15 | generated |
| E | Iguanodon | 15 | generated |
| F | Indian Caves | 16 | generated |
| G | Specimen Meadow | 14 | generated |
| H | Pterodactyl | 15 | generated |
| I | Pinnacle | 14 | generated |
| J | (Unknown) | 15 | generated |
| K | Rocky Tract | 16 | generated |
| L | Stegosaurus Meadow | 15 | generated |
| M | Tyrannosaurus | 16 | generated |
| N | Triceratops Hatchery | 16 | generated |
| O | (15th chart) | 16 | generated |

## UI Chrome

| Asset | Status | Notes |
|-------|--------|-------|
| Aged paper background texture | generated | Lightweight CSS parchment gradients; no raster needed |
| Border flourishes | generated | CSS borders and double rules |
| Dice graphics (1-6 faces) | generated | Responsive CSS-rendered pips |
| Button styles | generated | Period-appropriate CSS component styles |
| Font: display serif | sourced | IM Fell English with Georgia fallback |
| Font: body text | sourced | Crimson Text with Georgia fallback |
| Player panel background | generated | CSS parchment panel treatment |
| Card tray/holder graphic | generated | CSS popover with real card thumbnails |
| Victory banner | generated | Responsive CSS/React game-over card |

## Generation Queue (GPT Image via built-in ImageGen)

Assets that cannot be sourced from archives go here for AI generation.
See [`docs/art-prompts.md`](art-prompts.md) for full prompt templates.

| Asset | Style Reference | Status |
|-------|----------------|--------|
| 14 creature icons | Bold black silhouettes on beige | generated |
| 14 creature portraits | Vintage natural history illustrations | generated |
| Board, tile, and expedition art | 1980s Lost World board-game print style | generated |
| 26 Experience faces + back | Ochre and jungle-green card design | generated |
| 34 Event faces + back | Charcoal held / oxblood immediate card design | generated |
| 22 equipment markers | Circular parchment inventory tokens | generated |
