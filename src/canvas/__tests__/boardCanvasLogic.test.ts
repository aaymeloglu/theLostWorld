import { describe, expect, it } from 'vitest'
import { getBoardCanvasLayout } from '../boardCanvasLogic'

describe('getBoardCanvasLayout', () => {
  it('enlarges the plateau to use the opening on a large board', () => {
    const layout = getBoardCanvasLayout(1800, 1000)

    expect(layout.hexSize).toBeGreaterThan(50)
    expect(layout.plateauHeight).toBeGreaterThan(600)
  })

  it.each([
    [600, 400],
    [800, 1200],
    [1200, 800],
    [1800, 1000],
    [2400, 900],
  ])('keeps the plateau inside the track opening at %ix%i', (width, height) => {
    const layout = getBoardCanvasLayout(width, height)
    const openingLeft = layout.trackLeft + layout.trackWidth * 0.125
    const openingRight = layout.trackLeft + layout.trackWidth * 0.875
    const openingTop = layout.trackTop + layout.trackHeight * 0.145
    const openingBottom = layout.trackTop + layout.trackHeight * 0.865

    expect(layout.plateauLeft).toBeGreaterThan(openingLeft)
    expect(layout.plateauLeft + layout.plateauWidth).toBeLessThan(openingRight)
    expect(layout.plateauTop).toBeGreaterThan(openingTop)
    expect(layout.plateauTop + layout.plateauHeight).toBeLessThan(openingBottom)
  })

  it('uses height as the limiting dimension for a wide board', () => {
    const regular = getBoardCanvasLayout(1800, 1000)
    const wider = getBoardCanvasLayout(2400, 1000)

    expect(wider.hexSize).toBeCloseTo(regular.hexSize)
  })

  it('uses width as the limiting dimension for a tall board', () => {
    const regular = getBoardCanvasLayout(800, 1000)
    const taller = getBoardCanvasLayout(800, 1400)

    expect(taller.hexSize).toBeCloseTo(regular.hexSize)
  })
})
