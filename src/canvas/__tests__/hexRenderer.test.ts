import { describe, expect, it } from 'vitest'
import type { MovementTrackSquare } from '../../engine/board'
import { getCornerMarkerLayout } from '../hexRenderer'

const PROGRESSION_CORNER: MovementTrackSquare = {
  index: 18,
  type: 'experience',
  movementAllowance: 4,
  isStart: false,
  isCorner: true,
  vpRequired: 12,
  label: 'Experience',
  side: 'top',
  x: 0.07,
  y: 0.09,
  width: 0.11,
  height: 0.11,
}

const TOP_RIGHT_CORNER: MovementTrackSquare = {
  ...PROGRESSION_CORNER,
  index: 27,
  vpRequired: 18,
  x: 0.93,
}

const BOTTOM_LEFT_CORNER: MovementTrackSquare = {
  ...PROGRESSION_CORNER,
  index: 9,
  type: 'climbTree',
  movementAllowance: 3,
  vpRequired: 6,
  label: 'Climb a Tree',
  side: 'bottom',
  y: 0.92,
}

describe('getCornerMarkerLayout', () => {
  it('returns a direction-aware marker layout for a corner square', () => {
    const marker = getCornerMarkerLayout(PROGRESSION_CORNER, {
      left: 100,
      top: 200,
      width: 120,
      height: 120,
      centerX: 160,
      centerY: 260,
    })

    expect(marker).toMatchObject({
      direction: 'right',
      label: '12',
    })
    expect(marker?.left).toBeLessThan(100)
    expect(marker?.top).toBeLessThan(200)
  })

  it('keeps the top-left gutter marker inset from the board frame', () => {
    const marker = getCornerMarkerLayout(PROGRESSION_CORNER, {
      left: 20,
      top: 20,
      width: 80,
      height: 80,
      centerX: 60,
      centerY: 60,
    })

    expect(marker?.left).toBeGreaterThanOrEqual(6)
    expect(marker?.top).toBeGreaterThanOrEqual(6)
  })

  it('keeps the top-right gutter marker inset from the board frame', () => {
    const marker = getCornerMarkerLayout(TOP_RIGHT_CORNER, {
      left: 900,
      top: 20,
      width: 80,
      height: 80,
      centerX: 940,
      centerY: 60,
    })

    expect(marker?.top).toBeGreaterThanOrEqual(0)
  })

  it('uses a smaller cue for the top corners than for the bottom-left corner', () => {
    const topLeftMarker = getCornerMarkerLayout(PROGRESSION_CORNER, {
      left: 20,
      top: 20,
      width: 80,
      height: 80,
      centerX: 60,
      centerY: 60,
    })

    const bottomLeftMarker = getCornerMarkerLayout(BOTTOM_LEFT_CORNER, {
      left: 20,
      top: 700,
      width: 80,
      height: 80,
      centerX: 60,
      centerY: 740,
    })

    expect(topLeftMarker?.width).toBeLessThan(bottomLeftMarker?.width ?? 0)
  })

  it('places the top-right cue slightly higher than the top-left cue', () => {
    const topLeftMarker = getCornerMarkerLayout(PROGRESSION_CORNER, {
      left: 20,
      top: 20,
      width: 80,
      height: 80,
      centerX: 60,
      centerY: 60,
    })

    const topRightMarker = getCornerMarkerLayout(TOP_RIGHT_CORNER, {
      left: 900,
      top: 20,
      width: 80,
      height: 80,
      centerX: 940,
      centerY: 60,
    })

    expect(topRightMarker?.top).toBeLessThan(topLeftMarker?.top ?? Infinity)
  })

  it('returns null for the start corner', () => {
    expect(
      getCornerMarkerLayout(
        {
          ...PROGRESSION_CORNER,
          index: 0,
          isStart: true,
          vpRequired: 0,
          type: 'start',
          label: 'Start',
        },
        {
          left: 100,
          top: 200,
          width: 120,
          height: 120,
          centerX: 160,
          centerY: 260,
        },
      ),
    ).toBeNull()
  })

  it('returns null for non-corner squares', () => {
    expect(
      getCornerMarkerLayout(
        {
          ...PROGRESSION_CORNER,
          index: 1,
          isCorner: false,
          type: 'findTool',
          label: 'Find a Tool',
        },
        {
          left: 100,
          top: 200,
          width: 120,
          height: 120,
          centerX: 160,
          centerY: 260,
        },
      ),
    ).toBeNull()
  })
})
