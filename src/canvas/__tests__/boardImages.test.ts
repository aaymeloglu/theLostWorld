import { describe, expect, it, vi } from 'vitest'
import { drawImageCover } from '../boardImages'

describe('drawImageCover', () => {
  it('center-crops a wide image into a square destination', () => {
    const drawImage = vi.fn()
    const ctx = { drawImage } as unknown as CanvasRenderingContext2D
    const image = { naturalWidth: 400, naturalHeight: 200 } as HTMLImageElement

    drawImageCover(ctx, image, 10, 20, 100, 100)

    expect(drawImage).toHaveBeenCalledWith(
      image,
      100,
      0,
      200,
      200,
      10,
      20,
      100,
      100,
    )
  })

  it('center-crops a tall image into a wide destination', () => {
    const drawImage = vi.fn()
    const ctx = { drawImage } as unknown as CanvasRenderingContext2D
    const image = { naturalWidth: 200, naturalHeight: 400 } as HTMLImageElement

    drawImageCover(ctx, image, 0, 0, 200, 100)

    expect(drawImage).toHaveBeenCalledWith(
      image,
      0,
      150,
      200,
      100,
      0,
      0,
      200,
      100,
    )
  })
})
