# Art Generation Prompts

Reference for all image generation prompts. Use Codex/ChatGPT's built-in `imagegen` skill (GPT Image) for new artwork. Do not use the legacy Gemini/Nano Banana MCP workflow unless a user explicitly requests it.

Built-in generations count against the signed-in Codex usage allowance. Generate one distinct asset per call, checkpoint between large categories, and save every approved project asset under `public/assets/`.

Keep the original full-resolution PNG in the ImageGen output directory. Project copies use screen-sized WebP—cards at 512×768, adventure panels at 1032×576, tiles at 384×384, and tool markers at 256×256—so the static Vercel build remains lightweight.

## Player Pawns

Player pawns are transparent 2:3 sprites rendered only about 24px tall on the plateau. Use a simplified expedition explorer standing on a broad upward arrow, vivid saturated player color, broad uninterrupted color areas, warm-ivory separation lines, and a thick near-black outer silhouette. Avoid maroon/forest/ochre shifts, heavy interior shading, glows, scenery, and fine detail that disappears at game scale. Generate one master, derive color variants from it, then use a background-extraction pass to guarantee genuine alpha. The chase pawn is a separate asset and should not be recolored with this set.

## Card Decks

Card backs and faces use a 2:3 portrait composition modeled after a late-1980s adventure board game: parchment stock, worn offset-print texture, period ink-and-watercolor artwork, and strong category-colored borders. Experience cards use warm ochre and jungle green; held Event cards use charcoal; immediate Event cards use oxblood red.

**Experience face template:** `Create a complete portrait Experience Card for a 1980s Lost World expedition board game. Title: [NAME]. Large central scene: [SCENE]. Clearly show movement value [VALUE] and the concise ability [ABILITY]. Match the approved Experience-card back's parchment, ink weight, muted palette, border language, and worn print texture. Keep all text comfortably inside safe margins. No logos or watermarks.`

**Event face template:** `Create a complete portrait [HELD/IMMEDIATE] Event Card for a 1980s Lost World expedition board game. Title: [NAME]. Large central scene: [SCENE]. Include only this concise display copy: [SUMMARY]. Use a [CHARCOAL/OXBLOOD] border, parchment field, original ink-and-watercolor art, and worn offset-print texture. Keep text inside safe margins. No logos or watermarks.`

The generated Event-card copy is intentionally concise. Exact definitions such as ranges, timing, and valid targets live in the engine's `rulesText` and are displayed alongside the artwork in-game.

## Equipment Markers

Square markers share one approved template: circular dark-brown and gold rim, parchment field, one centered object filling roughly 75% of the token, clean ink outlines, warm watercolor, and worn lithographic texture. No people, scenery, title, letters, numbers, logos, watermark, or shadow outside the token. Each new marker uses an approved marker as its image reference and changes only the depicted object.

## Creature Icons (hex markers)

Small circular markers displayed on the hex board at ~16-18px diameter. Must be extremely simple and readable at tiny sizes.

**Common parameters:**
- aspectRatio: 1:1
- purpose: Tiny 16px game board token, must be readable at very small sizes
- quality: quality

**Common prompt pattern:**
`Simple bold black silhouette of a [CREATURE DESCRIPTION], solid black shape on plain warm beige background, no detail no texture no text no border, flat graphic icon`

### Prompts

**pterodactyl-icon.png**
Simple bold black silhouette of a Pterodactyl in flight, wings spread wide, solid black shape on plain warm beige background, no detail no texture no text no border, flat graphic icon

**dimetrodon-icon.png**
Simple bold black silhouette of a Dimetrodon in side profile, showing its distinctive tall sail fin on its back, solid black shape on plain warm beige background, no detail no texture no text no border, flat graphic icon

**arthropleura-icon.png**
Simple bold black silhouette of a giant centipede Arthropleura, long segmented body curving in S shape, many legs visible, solid black shape on plain warm beige background, no detail no texture no text no border, flat graphic icon

**iguanodon-icon.png**
Simple bold black silhouette of an Iguanodon dinosaur standing on hind legs, thumb spike visible, solid black shape on plain warm beige background, no detail no texture no text no border, flat graphic icon

**megalosaurus-icon.png**
Simple bold black silhouette of a Megalosaurus bipedal predator dinosaur, open jaws side profile, solid black shape on plain warm beige background, no detail no texture no text no border, flat graphic icon

**stegosaurus-icon.png**
Simple bold black silhouette of a Stegosaurus in side profile, showing distinctive back plates and spiked tail, solid black shape on plain warm beige background, no detail no texture no text no border, flat graphic icon

**tyrannosaurus-icon.png**
Simple bold black silhouette of a Tyrannosaurus Rex, side profile, massive head open jaws tiny arms, solid black shape on plain warm beige background, no detail no texture no text no border, flat graphic icon

**apatosaurus-icon.png**
Simple bold black silhouette of an Apatosaurus brontosaurus, side profile, very long neck and tail massive body, solid black shape on plain warm beige background, no detail no texture no text no border, flat graphic icon

**indians-icon.png**
Simple bold black silhouette of a native warrior holding a spear, standing upright, solid black shape on plain warm beige background, no detail no texture no text no border, flat graphic icon

**apemen-icon.png**
Simple bold black silhouette of a hunched ape-man caveman holding a club, muscular figure, solid black shape on plain warm beige background, no detail no texture no text no border, flat graphic icon

**elasmosaurus-icon.png**
Simple bold black silhouette of an Elasmosaurus plesiosaur, long serpentine neck rising from water, flippers visible, solid black shape on plain warm beige background, no detail no texture no text no border, flat graphic icon

**ankylosaurus-icon.png**
Simple bold black silhouette of an Ankylosaurus, low armored body with distinctive club tail, side profile, solid black shape on plain warm beige background, no detail no texture no text no border, flat graphic icon

**phorusrhacos-icon.png**
Simple bold black silhouette of a Phorusrhacos terror bird, tall flightless bird with massive hooked beak, solid black shape on plain warm beige background, no detail no texture no text no border, flat graphic icon

**triceratops-icon.png**
Simple bold black silhouette of a Triceratops in side profile, three horns and large frill clearly visible, solid black shape on plain warm beige background, no detail no texture no text no border, flat graphic icon

## Creature Portraits (tooltip images)

Larger images shown in hover tooltips at ~64x85px. Can have more detail. The creature should fill the entire frame with no borders, frames, or text labels.

**Common parameters:**
- aspectRatio: 3:4
- purpose: Full-bleed artwork with no UI elements, no typography, no decorative frames
- quality: quality

**Tips:** Avoid using creature names or words like "illustration", "plate", or "field sketch" in prompts — these trigger the model to add scientific labels, borders, and captions. Use generic descriptions of the creature instead.

### Prompts

**pterodactyl-portrait.png**
A Pterodactyl in flight with wings spread wide against a cloudy prehistoric sky, vintage natural history illustration style, warm earthy sepia tones, highly detailed pencil and ink drawing, the creature fills the entire frame edge to edge, no border, no frame, no label, no nameplate, no text, no caption, no margin

**dimetrodon-portrait.png**
A sail-backed synapsid reptile walking through a misty primeval swamp, rendered in warm brown pencil sketch style with detailed hatching, the creature is centered and fills most of the composition, surrounded by prehistoric vegetation, aged parchment color palette

**arthropleura-portrait.png**
A colossal segmented arthropod with many legs slithering through giant prehistoric ferns, painted in warm brown watercolor wash tones, dramatic lighting from above filtering through the canopy, the creature curves through the frame filling the entire canvas, lush carboniferous jungle setting

**iguanodon-portrait.png**
An Iguanodon standing upright on hind legs with thumb spikes visible, in a lush prehistoric landscape, vintage natural history illustration style, warm earthy sepia tones, highly detailed pencil and ink drawing, the creature fills the entire frame edge to edge, no border, no frame, no label, no nameplate, no text, no caption, no margin

**megalosaurus-portrait.png**
A large bipedal theropod predator dinosaur with powerful jaws stalking through a rocky ravine, rendered in warm brown pencil sketch style with detailed hatching, the creature is centered and fills most of the composition, aged parchment color palette

**stegosaurus-portrait.png**
A Stegosaurus in side profile showing distinctive back plates and spiked tail, in a prehistoric fern meadow, vintage natural history illustration style, warm earthy sepia tones, highly detailed pencil and ink drawing, the creature fills the entire frame edge to edge, no border, no frame, no label, no nameplate, no text, no caption, no margin

**tyrannosaurus-portrait.png**
Tyrannosaurus Rex with massive jaws open roaring, towering over volcanic landscape, sepia-toned pencil artwork, warm earthy browns, detailed crosshatching and shading, the animal dominates the full canvas with scenery behind it, absolutely zero text zero words zero letters zero labels zero borders zero frames anywhere in the image

**apatosaurus-portrait.png**
An Apatosaurus brontosaurus with very long neck and tail, massive body in a prehistoric lake landscape with tall trees, vintage natural history illustration style, warm earthy sepia tones, highly detailed pencil and ink drawing, the creature fills the entire frame edge to edge, no border, no frame, no label, no nameplate, no text, no caption, no margin

**elasmosaurus-portrait.png**
Elasmosaurus plesiosaur with long serpentine neck rising from dark ocean waves, sepia-toned pencil artwork, warm earthy browns, detailed crosshatching and shading, the creature dominates the full canvas, absolutely zero text zero words zero letters zero labels zero borders zero frames anywhere in the image

**ankylosaurus-portrait.png**
A heavily armored herbivore dinosaur with bony plates covering its body and a massive club at the end of its tail, walking through arid terrain with mesas in the background, rendered in warm brown pencil sketch style with detailed hatching, aged parchment color palette

**phorusrhacos-portrait.png**
A Phorusrhacos terror bird, tall flightless predatory bird with massive hooked beak, standing in prehistoric grassland, vintage natural history illustration style, warm earthy sepia tones, highly detailed pencil and ink drawing, the creature fills the entire frame edge to edge, no border, no frame, no label, no nameplate, no text, no caption, no margin

**triceratops-portrait.png**
Triceratops with three horns and large frill charging through a forest clearing, sepia-toned pencil artwork, warm earthy browns, detailed crosshatching and shading, the animal dominates the full canvas with scenery behind it, absolutely zero text zero words zero letters zero labels zero borders zero frames anywhere in the image

**indians-portrait.png**
Three tribal warriors standing guard in a dense tropical jungle, holding wooden spears and round shields, rendered in warm brown pencil sketch style with detailed hatching, the figures fill the frame, aged parchment color palette

**apemen-portrait.png**
Muscular cave-dwelling ape-men with wooden clubs emerging from a dark cave entrance, sepia-toned pencil artwork, warm earthy browns, detailed crosshatching and shading, the figures dominate the full canvas, absolutely zero text zero words zero letters zero labels zero borders zero frames anywhere in the image

## Adventure Panel Art (frame illustrations)

Landscape banner images displayed in the adventure panel UI during gameplay. Each adventure frame has a unique illustration depicting the scene described in the frame's `artDescription` field.

**Art style:** Detailed ink and watercolor illustration. Warm earthy tones of brown, olive green, and amber. Intentionally more dynamic than the sepia creature portraits — these are action scenes, not reference art.

**Common parameters:**
- aspectRatio: 16:9
- purpose: Landscape banner in adventure panel, dynamic action scene
- quality: quality

**Common prompt pattern:**
`Detailed ink and watercolor illustration, warm earthy tones of brown olive green and amber, [FRAME artDescription], this illustration contains absolutely zero text zero words zero letters zero numbers zero annotations zero captions zero labels zero plates zero titles anywhere in the image`

**File naming:** `public/assets/adventures/{adventureId}-{frameNumber}.webp` (zero-padded, e.g. `A-01.webp`)

**Tips:**
- The artDescription for each frame lives in `src/engine/adventures/{letter}.json`. Wrap each description in the common prompt pattern above.
- CRITICAL: Avoid words like "vintage", "naturalist", "1920s", "adventure serial", "comic book panel", "plate", or "illustration" in the style prefix when unwanted text appears. These terms have historically encouraged image models to add labels, scientific annotations, or speech bubbles.
- For indoor-sounding descriptions (cages, specimens, labs), add "outdoors on a prehistoric plateau" to keep the setting consistent.
- The no-text suffix ("this illustration contains absolutely zero text...") is essential. Shorter variants like "no text no border" are unreliable.

### Geyser, frame 1 (D-01.webp)

Generated with the built-in imagegen tool for the Dimetrodon battle.

Create a single wide 16:9 landscape image, a detailed ink and watercolor painting on lightly textured warm paper, crisp fine sepia pen outlines and crosshatching with washes of olive, burnt sienna, tawny ochre and amber. A snarling Dimetrodon lunges over two helmeted adult explorers in a tight, low-angle close-up at a prehistoric geyser field. The animal fills the center and right of the image. Show its unmistakable huge high rounded orange-and-dark-striped fan sail rising from the length of its back, squat powerful four-legged lizard-like body, sprawling clawed forelegs braced on the rocks, thick neck and long deep skull, mouth open with prominent curved canine teeth. Its head lunges down toward the two small explorers in khaki and pith helmets recoiling in the left foreground. Behind it, a white jet of hot water spouts from a rocky vent amid clouds of steam. Energetic dramatic action clearly readable at small size, no injury or blood. Keep the whole sail, head, and both explorers inside the central 84 percent of the image. Full bleed edge to edge. Absolutely zero text, words, letters, numbers, annotations, captions, labels, titles, signatures or borders anywhere.

### Adventure scene corrections, charts A–G

[Panel assignments and prompts](adventure-panel-prompts.json) record the 85 replacement illustrations generated with Nano Banana 3 in the Gemini app. Each assignment maps a frame to a prompt. For a group, read the frames in ascending order against the numbered scenes. The existing Geyser panels D-13 and D-14 supplied the visual references for the ink work, watercolor washes and expedition clothing. Use nearby explorers to keep creature sizes believable. The game copies are 1032 × 576 WebP banners.
