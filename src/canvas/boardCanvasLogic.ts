import { HEX_MAP } from '../engine/hexMap'

const MAX_BOARD_PADDING = 20
const BOARD_PADDING_RATIO = 0.025
const MAX_PLATEAU_GUTTER = 28
const PLATEAU_GUTTER_RATIO = 0.04

// These are the inner edges of the movement-track squares in hexRenderer.
const TRACK_INNER_LEFT = 0.125
const TRACK_INNER_RIGHT = 0.875
const TRACK_INNER_TOP = 0.145
const TRACK_INNER_BOTTOM = 0.865

const SQRT_THREE = Math.sqrt(3)
const HEX_X_RADIUS = SQRT_THREE / 2

const hexCentersInSizeUnits = Object.values(HEX_MAP).map(({ coord }) => ({
  x: SQRT_THREE * (coord.q + coord.r / 2),
  y: 1.5 * coord.r,
}))

const plateauUnitBounds = {
  left: Math.min(...hexCentersInSizeUnits.map(({ x }) => x)) - HEX_X_RADIUS,
  right: Math.max(...hexCentersInSizeUnits.map(({ x }) => x)) + HEX_X_RADIUS,
  top: Math.min(...hexCentersInSizeUnits.map(({ y }) => y)) - 1,
  bottom: Math.max(...hexCentersInSizeUnits.map(({ y }) => y)) + 1,
}

const PLATEAU_WIDTH_UNITS = plateauUnitBounds.right - plateauUnitBounds.left
const PLATEAU_HEIGHT_UNITS = plateauUnitBounds.bottom - plateauUnitBounds.top

export interface BoardCanvasLayout {
  trackLeft: number
  trackTop: number
  trackWidth: number
  trackHeight: number
  hexCenterX: number
  hexCenterY: number
  hexSize: number
  plateauLeft: number
  plateauTop: number
  plateauWidth: number
  plateauHeight: number
}

/**
 * Fit the complete plateau into the opening inside the movement track.
 *
 * Both dimensions participate in the calculation, so a wide board grows only
 * until the plateau reaches the top/bottom track and a tall board grows only
 * until it reaches the side tracks.
 */
export function getBoardCanvasLayout(width: number, height: number): BoardCanvasLayout {
  const safeWidth = Math.max(0, width)
  const safeHeight = Math.max(0, height)
  const boardPadding = Math.min(
    MAX_BOARD_PADDING,
    Math.min(safeWidth, safeHeight) * BOARD_PADDING_RATIO,
  )
  const trackLeft = boardPadding
  const trackTop = boardPadding
  const trackWidth = Math.max(0, safeWidth - boardPadding * 2)
  const trackHeight = Math.max(0, safeHeight - boardPadding * 2)

  const openingLeft = trackLeft + trackWidth * TRACK_INNER_LEFT
  const openingTop = trackTop + trackHeight * TRACK_INNER_TOP
  const openingWidth = trackWidth * (TRACK_INNER_RIGHT - TRACK_INNER_LEFT)
  const openingHeight = trackHeight * (TRACK_INNER_BOTTOM - TRACK_INNER_TOP)
  const plateauGutter = Math.min(
    MAX_PLATEAU_GUTTER,
    Math.min(openingWidth, openingHeight) * PLATEAU_GUTTER_RATIO,
  )
  const availableWidth = Math.max(0, openingWidth - plateauGutter * 2)
  const availableHeight = Math.max(0, openingHeight - plateauGutter * 2)
  const hexSize = Math.max(
    Number.EPSILON,
    Math.min(
      availableWidth / PLATEAU_WIDTH_UNITS,
      availableHeight / PLATEAU_HEIGHT_UNITS,
    ),
  )

  const plateauWidth = PLATEAU_WIDTH_UNITS * hexSize
  const plateauHeight = PLATEAU_HEIGHT_UNITS * hexSize
  const plateauLeft = openingLeft + (openingWidth - plateauWidth) / 2
  const plateauTop = openingTop + (openingHeight - plateauHeight) / 2

  // hexCenter is the pixel origin for axial coordinate (0, 0), which is not
  // necessarily the center of an arbitrary plateau footprint.
  const hexCenterX = plateauLeft - plateauUnitBounds.left * hexSize
  const hexCenterY = plateauTop - plateauUnitBounds.top * hexSize

  return {
    trackLeft,
    trackTop,
    trackWidth,
    trackHeight,
    hexCenterX,
    hexCenterY,
    hexSize,
    plateauLeft,
    plateauTop,
    plateauWidth,
    plateauHeight,
  }
}
