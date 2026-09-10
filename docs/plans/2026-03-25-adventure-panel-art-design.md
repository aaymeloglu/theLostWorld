# Adventure Panel Art Design

## Art Style

**Vintage comic book ink + watercolor.** Bold ink linework with muted watercolor washes. Warm earthy palette (browns, olive greens, amber, dusty reds). Evokes 1920s adventure serial illustrations. No text, no borders, no UI elements in the images. Scenes should feel dynamic and action-oriented.

This style is intentionally distinct from the sepia pencil/ink creature portraits — adventures are action scenes (like comic book panels), while creature art is reference art (like a field guide). Both share the warm earthy palette family.

## Prompt Template

Each image prompt wraps the frame's `artDescription` in a consistent style envelope:

```
Bold ink linework with muted watercolor washes, warm earthy palette of browns olive greens and amber, 1920s adventure serial artwork, [FRAME artDescription], absolutely zero text zero words zero letters zero speech bubbles zero captions zero titles zero labels zero borders zero frames anywhere in the image
```

Note: Avoid using "comic book panel" in the prompt — it triggers the model to add speech bubbles, titles, and panel borders.

## Image Generation Parameters

- **Aspect ratio:** 16:9 (landscape banner)
- **Quality:** quality
- **Tool:** Codex/ChatGPT built-in `imagegen` skill (GPT Image)

## File Organization

- Path: `public/assets/adventures/{adventureId}-{frameNumber}.webp`
- Frame numbers zero-padded to 2 digits
- Examples: `A-01.webp`, `A-02.webp`, `B-14.webp`

## Scope

15 adventures (A-O), each with 14-16 frames = ~231 total images.

## UI Integration

- Adventure panel displays a landscape banner image between the header and body sections
- Image updates based on current `adventureId` and `frameNumber`
- Graceful fallback: if no image file exists for a frame, panel renders as text-only (no broken image)
- Panel may grow taller to accommodate the banner; no fixed height constraint

## Implementation Plan

1. Update `docs/art-prompts.md` with adventure panel art style guide
2. Generate all ~231 images using the prompt template + each frame's artDescription
3. Update `AdventurePanel` component to display the banner image
4. Update `AdventurePanel.module.css` for banner layout
5. Pass `adventureId` and `frameNumber` through to construct the image path
