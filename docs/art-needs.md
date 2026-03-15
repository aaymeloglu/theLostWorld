# Art Asset Tracker

Track all visual assets needed for the game. Status: `needed` | `sourced` | `placeholder` | `generated`

## Board Assets

| Asset | Description | Status | Source/Notes |
|-------|-------------|--------|-------------|
| Board background | Full outer track + inner plateau | needed | High-res scan of original board |
| Hex grid overlay | Inner plateau hex boundaries | needed | Can derive from board scan |
| Movement Track squares | Individual square graphics | needed | Part of board scan |
| Chase Track | Coiled track between board sections | needed | Part of board scan |
| Camp hex | Starting camp location art | needed | |
| Central Lake hex | Lake landmark art | needed | |
| Indian Caves hex | Caves landmark art | needed | |
| Rocky Tract hex | Rocky terrain landmark art | needed | |
| Pinnacle hex | Mountain pinnacle art | needed | |
| Marsh hex | Swamp/marsh landmark art | needed | |
| Watering Place hex | Watering hole landmark art | needed | |

## Tile Assets (30 Unexplored Sites)

| Asset | Status | Notes |
|-------|--------|-------|
| Tile back (generic unexplored) | needed | White star design |
| 11 Landmark tile faces | needed | Each with red star + creature name |
| 4 Hazard tile faces | needed | Bamboo Brake, Carnivorous Plant, Lava Pit, Pit Trap |
| 5 Discovery tile faces | needed | Tarpaulin, Lost Map, Rope, Abandoned Camp, Shortcut |
| ~10 Nothing Here tile faces | needed | Various "nothing found" designs |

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
All creature portraits are vintage natural history illustrations. Files in `public/assets/dinosaurs/`.

## Expedition Figures (4 colors)

| Color | Figure | Status |
|-------|--------|--------|
| Red | Arrow-shaped expedition figure | needed |
| Blue | Arrow-shaped expedition figure | needed |
| Green | Arrow-shaped expedition figure | needed |
| Yellow | Arrow-shaped expedition figure | needed |
| Chase | Expedition-in-Flight figure | needed |

## Card Art

| Card Type | Count | Status | Notes |
|-----------|-------|--------|-------|
| Experience Card backs | 1 | needed | |
| Experience Card faces | 26 | needed | Each has unique ability text |
| Event Card backs | 1 | needed | |
| Event Card faces (black) | ~20 | needed | Player-choice cards |
| Event Card faces (red) | ~14 | needed | Immediate-play cards |

## Tool/Weapon Markers (18)

| Tool | Status | Notes |
|------|--------|-------|
| Binoculars | needed | |
| Rope | needed | |
| Canoe | needed | |
| Egg Crate | needed | |
| Fish Tank | needed | |
| Food Stores | needed | (set with Flashlight) |
| Gas Bomb | needed | |
| Flashlight | needed | (set with Food Stores) |
| Italian Caves Map | needed | |
| Lariat | needed | |
| Hook | needed | |
| Protective Clothing | needed | (set with Horse) |
| Machete | needed | |
| Net | needed | |
| Rifle | needed | |
| Shovel | needed | |
| Specimen Cage | needed | |
| Tarpaulin | needed | |
| Horse | needed | (set with Protective Clothing) |

## Adventure Chart Art (15 charts, ~225 frames total)

| Chart | Adventure Name | Frames | Status |
|-------|---------------|--------|--------|
| A | Central Lake (alt) | ~15 | needed |
| B | Apemen | ~15 | needed |
| C | Central Lake | ~15 | needed |
| D | Geyser | ~15 | needed |
| E | Iguanodon | ~15 | needed |
| F | Indian Caves | ~15 | needed |
| G | Specimen Meadow | ~15 | needed |
| H | Pterodactyl | ~15 | needed |
| I | Pinnacle | ~15 | needed |
| J | (Unknown) | ~15 | needed |
| K | Rocky Tract | ~15 | needed |
| L | Stegosaurus Meadow | ~15 | needed |
| M | Tyrannosaurus | ~15 | needed |
| N | Triceratops Hatchery | ~15 | needed |
| O | (15th chart) | ~15 | needed |

## UI Chrome

| Asset | Status | Notes |
|-------|--------|-------|
| Aged paper background texture | needed | Victorian journal aesthetic |
| Border flourishes | needed | Hand-drawn style |
| Dice graphics (1-6 faces) | needed | |
| Button styles | needed | Period-appropriate |
| Font: display serif | needed | e.g., IM Fell English (free) |
| Font: body text | needed | Readable period serif |
| Player panel background | needed | |
| Card tray/holder graphic | needed | |
| Victory banner | needed | For win screen |

## Generation Queue (for Nano Banana)

Assets that cannot be sourced from archives go here for AI generation.
See [`docs/art-prompts.md`](art-prompts.md) for full prompt templates.

| Asset | Style Reference | Status |
|-------|----------------|--------|
| 14 creature icons | Bold black silhouettes on beige | generated |
| 14 creature portraits | Vintage natural history illustrations | generated |
