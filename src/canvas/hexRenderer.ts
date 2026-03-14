/**
 * Hex drawing utilities for the canvas board renderer.
 *
 * Uses flat-top hex orientation to match the axial coordinate system
 * in hexMap.ts.
 */

import { COLORS, PLAYER_COLOR_MAP, SQUARE_TYPE_ICONS } from '../styles/theme'
import type { HexCoord } from '../engine/hexMap'

// --- Coordinate conversion ---

/**
 * Convert axial hex coordinates (q, r) to pixel coordinates (x, y)
 * for flat-top hex orientation.
 */
export function hexToPixel(q: number, r: number, size: number, cx: number, cy: number): [number, number] {
  const x = cx + size * (3 / 2 * q)
  const y = cy + size * (Math.sqrt(3) / 2 * q + Math.sqrt(3) * r)
  return [x, y]
}

/**
 * Convert pixel coordinates to the nearest axial hex coordinate.
 */
export function pixelToHex(px: number, py: number, size: number, cx: number, cy: number): HexCoord {
  const x = px - cx
  const y = py - cy
  const q = (2 / 3 * x) / size
  const r = (-1 / 3 * x + Math.sqrt(3) / 3 * y) / size
  return hexRound(q, r)
}

function hexRound(q: number, r: number): HexCoord {
  const s = -q - r
  let rq = Math.round(q)
  let rr = Math.round(r)
  const rs = Math.round(s)

  const dq = Math.abs(rq - q)
  const dr = Math.abs(rr - r)
  const ds = Math.abs(rs - s)

  if (dq > dr && dq > ds) {
    rq = -rr - rs
  } else if (dr > ds) {
    rr = -rq - rs
  }

  return { q: rq, r: rr }
}

// --- Hex drawing ---

/**
 * Get the 6 corner points of a flat-top hexagon.
 */
export function getHexCorners(cx: number, cy: number, size: number): [number, number][] {
  const corners: [number, number][] = []
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i)
    corners.push([
      cx + size * Math.cos(angle),
      cy + size * Math.sin(angle),
    ])
  }
  return corners
}

/**
 * Draw a hexagon path on the canvas context.
 */
export function drawHexPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  const corners = getHexCorners(cx, cy, size)
  ctx.beginPath()
  ctx.moveTo(corners[0][0], corners[0][1])
  for (let i = 1; i < 6; i++) {
    ctx.lineTo(corners[i][0], corners[i][1])
  }
  ctx.closePath()
}

/**
 * Draw a filled and stroked hex.
 */
export function drawHex(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fillColor: string,
  strokeColor: string,
  lineWidth: number = 1.5,
) {
  drawHexPath(ctx, cx, cy, size)
  ctx.fillStyle = fillColor
  ctx.fill()
  ctx.strokeStyle = strokeColor
  ctx.lineWidth = lineWidth
  ctx.stroke()
}

/**
 * Draw a text label centered in a hex.
 */
export function drawHexLabel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  text: string,
  color: string,
  fontSize: number = 11,
) {
  ctx.fillStyle = color
  ctx.font = `${fontSize}px "Crimson Text", Georgia, serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, cx, cy)
}

/**
 * Draw a player pawn as a diamond shape.
 */
export function drawPlayerPawn(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  playerColor: string,
  pawnSize: number = 8,
) {
  const color = PLAYER_COLOR_MAP[playerColor] ?? playerColor
  ctx.beginPath()
  ctx.moveTo(cx, cy - pawnSize)
  ctx.lineTo(cx + pawnSize * 0.7, cy)
  ctx.lineTo(cx, cy + pawnSize)
  ctx.lineTo(cx - pawnSize * 0.7, cy)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  ctx.strokeStyle = '#000'
  ctx.lineWidth = 1.5
  ctx.stroke()
}

/**
 * Draw a creature marker as a colored circle with first letter.
 */
export function drawCreatureMarker(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  creatureName: string,
  radius: number = 10,
) {
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.fillStyle = COLORS.dangerRed
  ctx.fill()
  ctx.strokeStyle = '#000'
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.fillStyle = COLORS.white
  ctx.font = `bold ${radius}px "Crimson Text", Georgia, serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(creatureName[0].toUpperCase(), cx, cy)
}

// --- Movement track square drawing ---

/**
 * Calculate the position of a movement track square.
 * The track forms a rectangle around the hex grid.
 */
export function getTrackSquarePosition(
  index: number,
  totalSquares: number,
  boardLeft: number,
  boardTop: number,
  boardWidth: number,
  boardHeight: number,
  squareSize: number,
): [number, number] {
  // 48 squares: 0 at top-left corner, distributed around 4 sides
  // Side 1 (top): 0-12, Side 2 (right): 13-24, Side 3 (bottom): 25-36, Side 4 (left): 37-47

  const sideLength = 12

  if (index <= sideLength) {
    // Top side: left to right
    const t = index / sideLength
    return [boardLeft + t * boardWidth, boardTop]
  } else if (index <= sideLength * 2) {
    // Right side: top to bottom
    const t = (index - sideLength) / sideLength
    return [boardLeft + boardWidth, boardTop + t * boardHeight]
  } else if (index <= sideLength * 3) {
    // Bottom side: right to left
    const t = (index - sideLength * 2) / sideLength
    return [boardLeft + boardWidth - t * boardWidth, boardTop + boardHeight]
  } else {
    // Left side: bottom to top
    const t = (index - sideLength * 3) / (totalSquares - sideLength * 3)
    return [boardLeft, boardTop + boardHeight - t * boardHeight]
  }
}

/**
 * Draw a movement track square.
 */
export function drawTrackSquare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  squareType: string,
  isCorner: boolean,
  isHighlighted: boolean,
  vpRequired: number,
) {
  const half = size / 2

  // Background
  ctx.fillStyle = isHighlighted
    ? COLORS.goldLight
    : isCorner
      ? COLORS.parchmentDark
      : COLORS.trackBg
  ctx.fillRect(x - half, y - half, size, size)

  // Border
  ctx.strokeStyle = isCorner ? COLORS.dangerRed : COLORS.trackBorder
  ctx.lineWidth = isCorner ? 2 : 1
  ctx.strokeRect(x - half, y - half, size, size)

  // Icon
  const icon = SQUARE_TYPE_ICONS[squareType] ?? '?'
  ctx.font = `${size * 0.45}px serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = COLORS.darkBrown
  ctx.fillText(icon, x, y)

  // VP requirement for corners
  if (isCorner && vpRequired > 0) {
    ctx.font = `bold 11px "Crimson Text", Georgia, serif`
    ctx.fillStyle = COLORS.dangerRed
    ctx.fillText(`${vpRequired}VP`, x, y + half - 6)
  }
}

/**
 * Draw a player marker on the movement track.
 */
export function drawTrackPlayerMarker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  playerColor: string,
  offset: number,
  markerSize: number = 6,
) {
  const color = PLAYER_COLOR_MAP[playerColor] ?? playerColor
  const ox = (offset % 2) * markerSize * 1.5 - markerSize * 0.75
  const oy = Math.floor(offset / 2) * markerSize * 1.5 - markerSize * 0.75

  ctx.beginPath()
  ctx.arc(x + ox, y + oy, markerSize, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
  ctx.strokeStyle = '#000'
  ctx.lineWidth = 1
  ctx.stroke()
}

/**
 * Draw a highlight ring on a hex for valid move indication.
 */
export function drawHexHighlight(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string = COLORS.goldLight,
) {
  drawHexPath(ctx, cx, cy, size)
  ctx.strokeStyle = color
  ctx.lineWidth = 3
  ctx.stroke()

  // Semi-transparent fill
  ctx.fillStyle = color + '40'
  ctx.fill()
}
