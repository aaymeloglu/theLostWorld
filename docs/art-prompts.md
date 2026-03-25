# Art Generation Prompts

Reference for all image generation prompts used with the mcp-image tool (Gemini/Nano Banana).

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

**File naming:** `public/assets/adventures/{adventureId}-{frameNumber}.png` (zero-padded, e.g. `A-01.png`)

**Tips:**
- The artDescription for each frame lives in `src/engine/adventures/{letter}.json`. Wrap each description in the common prompt pattern above.
- CRITICAL: Avoid words like "vintage", "naturalist", "1920s", "adventure serial", "comic book panel", "plate", or "illustration" in the style prefix — all of these trigger Gemini to add text labels, scientific annotations, or speech bubbles.
- For indoor-sounding descriptions (cages, specimens, labs), add "outdoors on a prehistoric plateau" to keep the setting consistent.
- The no-text suffix ("this illustration contains absolutely zero text...") is essential. Shorter variants like "no text no border" are unreliable.
