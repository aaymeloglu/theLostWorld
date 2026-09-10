/**
 * Preloads generated board artwork while keeping canvas rendering resilient when
 * an asset is unavailable (for example during tests or a partial deployment).
 */

export type BoardImageId = 'track' | 'plateau' | 'camp'

const BOARD_IMAGE_URLS: Record<BoardImageId, string> = {
  track: '/assets/board/track-background.webp',
  plateau: '/assets/board/plateau-background.webp',
  camp: '/assets/board/camp-hex.webp',
}

const imageCache = new Map<BoardImageId, HTMLImageElement>()
let loadPromise: Promise<void> | null = null

export function preloadBoardImages(): Promise<void> {
  if (loadPromise) return loadPromise

  loadPromise = Promise.all(
    (Object.entries(BOARD_IMAGE_URLS) as [BoardImageId, string][]).map(([id, url]) => (
      new Promise<void>((resolve) => {
        const image = new Image()
        image.onload = () => {
          imageCache.set(id, image)
          resolve()
        }
        image.onerror = () => resolve()
        image.src = url
      })
    )),
  ).then(() => undefined)

  return loadPromise
}

export function getBoardImage(id: BoardImageId): HTMLImageElement | null {
  return imageCache.get(id) ?? null
}

/** Draw an image with object-fit: cover semantics inside the requested bounds. */
export function drawImageCover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const sourceWidth = image.naturalWidth
  const sourceHeight = image.naturalHeight
  const scale = Math.max(width / sourceWidth, height / sourceHeight)
  const cropWidth = width / scale
  const cropHeight = height / scale
  const sourceX = (sourceWidth - cropWidth) / 2
  const sourceY = (sourceHeight - cropHeight) / 2

  ctx.drawImage(
    image,
    sourceX,
    sourceY,
    cropWidth,
    cropHeight,
    x,
    y,
    width,
    height,
  )
}
