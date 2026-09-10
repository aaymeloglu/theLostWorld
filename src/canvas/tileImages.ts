import { ALL_TILES } from '../engine/tiles'

const TILE_BACK_ID = 'tile-back'
const imageCache = new Map<string, HTMLImageElement>()
let loadPromise: Promise<void> | null = null

export function getTileArtId(tileId: string): string {
  const match = /^nothing-(\d+)$/.exec(tileId)
  if (!match) return tileId

  const variant = ((Number(match[1]) - 1) % 3) + 1
  return `nothing-here-${variant}`
}

export function preloadTileImages(): Promise<void> {
  if (loadPromise) return loadPromise

  const artIds = new Set([
    TILE_BACK_ID,
    ...ALL_TILES.map((tile) => getTileArtId(tile.id)),
  ])

  loadPromise = Promise.all([...artIds].map((id) => (
    new Promise<void>((resolve) => {
      const image = new Image()
      image.onload = () => {
        imageCache.set(id, image)
        resolve()
      }
      image.onerror = () => resolve()
      image.src = `/assets/tiles/${id}.webp`
    })
  ))).then(() => undefined)

  return loadPromise
}

export function getTileImage(tileId?: string): HTMLImageElement | null {
  const artId = tileId ? getTileArtId(tileId) : TILE_BACK_ID
  return imageCache.get(artId) ?? null
}
