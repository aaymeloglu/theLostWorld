/**
 * Preloads creature icon and portrait images for canvas and tooltip rendering.
 */

import type { CreatureId } from '../engine/creatures'

const CREATURE_IDS: CreatureId[] = [
  'pterodactyl', 'dimetrodon', 'arthropleura', 'iguanodon',
  'megalosaurus', 'stegosaurus', 'tyrannosaurus', 'apatosaurus',
  'indians', 'apemen', 'elasmosaurus', 'ankylosaurus',
  'phorusrhacos', 'triceratops',
]

const iconCache = new Map<CreatureId, HTMLImageElement>()
let iconsLoaded = false

/**
 * Preload all creature icon images. Call once at startup.
 * Returns a promise that resolves when all images are loaded.
 */
export function preloadCreatureIcons(): Promise<void> {
  if (iconsLoaded) return Promise.resolve()

  const promises = CREATURE_IDS.map((id) => {
    return new Promise<void>((resolve) => {
      const img = new Image()
      img.onload = () => {
        iconCache.set(id, img)
        resolve()
      }
      img.onerror = () => {
        // Silently skip missing images — fallback to letter marker
        resolve()
      }
      img.src = `/assets/dinosaurs/${id}-icon.webp`
    })
  })

  return Promise.all(promises).then(() => {
    iconsLoaded = true
  })
}

/**
 * Get a preloaded creature icon image, or null if not yet loaded.
 */
export function getCreatureIcon(id: CreatureId): HTMLImageElement | null {
  return iconCache.get(id) ?? null
}

/**
 * Get the URL for a creature's portrait image.
 */
export function getCreaturePortraitUrl(id: CreatureId): string {
  return `/assets/dinosaurs/${id}-portrait.webp`
}
