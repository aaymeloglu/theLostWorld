const PLAYER_COLORS = ['red', 'blue', 'green', 'yellow'] as const
type PlayerColor = typeof PLAYER_COLORS[number]

const imageCache = new Map<PlayerColor, HTMLImageElement>()
let loadPromise: Promise<void> | null = null

export function preloadPawnImages(): Promise<void> {
  if (loadPromise) return loadPromise

  loadPromise = Promise.all(PLAYER_COLORS.map((color) => (
    new Promise<void>((resolve) => {
      const image = new Image()
      image.onload = () => {
        imageCache.set(color, image)
        resolve()
      }
      image.onerror = () => resolve()
      image.src = `/assets/pawns/${color}-pawn.webp`
    })
  ))).then(() => undefined)

  return loadPromise
}

export function getPawnImage(color: string): HTMLImageElement | null {
  return imageCache.get(color as PlayerColor) ?? null
}
