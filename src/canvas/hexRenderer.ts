/**
 * Hex drawing utilities for the canvas board renderer.
 *
 * Uses pointy-top hex orientation to match the original 1987 board.
 */

import { COLORS, PLAYER_COLOR_MAP } from '../styles/theme'
import type { MovementTrackSquare } from '../engine/board'
import type { HexCoord } from '../engine/hexMap'
import type { CreatureId } from '../engine/creatures'
import { getCreatureIcon } from './creatureImages'

const TRACK_FILL_BY_TYPE: Record<MovementTrackSquare['type'], string> = {
  climbTree: '#c9794b',
  event: '#94c97e',
  experience: '#e57d74',
  findTool: '#dfe9f4',
  findTrail: '#e3cc65',
  moveCreature: '#f1ede5',
  start: '#d55d54',
}

// --- Coordinate conversion ---

/**
 * Convert axial hex coordinates (q, r) to pixel coordinates (x, y)
 * for pointy-top hex orientation.
 */
export function hexToPixel(q: number, r: number, size: number, cx: number, cy: number): [number, number] {
  const x = cx + size * Math.sqrt(3) * (q + r / 2)
  const y = cy + size * (3 / 2 * r)
  return [x, y]
}

/**
 * Convert pixel coordinates to the nearest axial hex coordinate.
 */
export function pixelToHex(px: number, py: number, size: number, cx: number, cy: number): HexCoord {
  const x = px - cx
  const y = py - cy
  const q = (Math.sqrt(3) / 3 * x - 1 / 3 * y) / size
  const r = (2 / 3 * y) / size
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
 * Get the 6 corner points of a pointy-top hexagon.
 */
export function getHexCorners(cx: number, cy: number, size: number): [number, number][] {
  const corners: [number, number][] = []
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i + 30)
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
 * Draw a creature marker — uses preloaded icon image if available,
 * falls back to colored circle with first letter.
 */
export function drawCreatureMarker(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  creatureName: string,
  radius: number = 10,
  creatureId?: CreatureId,
) {
  const icon = creatureId ? getCreatureIcon(creatureId) : null

  if (icon) {
    const size = radius * 2.4
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, radius + 1, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(icon, cx - size / 2, cy - size / 2, size, size)
    ctx.restore()

    // Draw border ring
    ctx.beginPath()
    ctx.arc(cx, cy, radius + 1, 0, Math.PI * 2)
    ctx.strokeStyle = COLORS.darkBrown
    ctx.lineWidth = 1.5
    ctx.stroke()
  } else {
    // Fallback: colored circle with first letter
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
}

// --- Movement track square drawing ---

export interface TrackSquareBounds {
  left: number
  top: number
  width: number
  height: number
  centerX: number
  centerY: number
}

/**
 * Convert a normalized track entry into absolute canvas bounds.
 */
export function getTrackSquareBounds(
  square: Pick<MovementTrackSquare, 'x' | 'y' | 'width' | 'height'>,
  boardLeft: number,
  boardTop: number,
  boardWidth: number,
  boardHeight: number,
): TrackSquareBounds {
  const width = square.width * boardWidth
  const height = square.height * boardHeight
  const centerX = boardLeft + square.x * boardWidth
  const centerY = boardTop + square.y * boardHeight

  return {
    left: centerX - width / 2,
    top: centerY - height / 2,
    width,
    height,
    centerX,
    centerY,
  }
}

function getTrackLabelLines(square: MovementTrackSquare): string[] {
  if (square.isStart) return ['START']

  switch (square.type) {
    case 'climbTree':
      return ['CLIMB A', 'TREE']
    case 'event':
      return ['EVENT']
    case 'experience':
      return ['EXPERIENCE']
    case 'findTool':
      return ['FIND A TOOL']
    case 'findTrail':
      return ['FIND A', 'PATH']
    case 'moveCreature':
      return ['MOVE A', 'CREATURE']
    case 'start':
      return ['START']
  }
}

function drawTrackAllowanceBadge(
  ctx: CanvasRenderingContext2D,
  bounds: TrackSquareBounds,
  movementAllowance: number,
) {
  const size = Math.max(9, Math.min(bounds.width, bounds.height) * 0.16)
  const cx = bounds.left + bounds.width - size * 1.7
  const cy = bounds.top + bounds.height - size * 1.55

  drawHexPath(ctx, cx, cy, size)
  ctx.fillStyle = COLORS.white
  ctx.fill()
  ctx.strokeStyle = COLORS.darkBrown
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.fillStyle = COLORS.darkBrown
  ctx.font = `bold ${Math.max(11, size * 1.25)}px "Crimson Text", Georgia, serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(movementAllowance), cx, cy + 0.5)
}

function drawTrackLabel(
  ctx: CanvasRenderingContext2D,
  bounds: TrackSquareBounds,
  square: MovementTrackSquare,
) {
  const lines = getTrackLabelLines(square)
  const vertical = bounds.height > bounds.width
  const drawWidth = vertical ? bounds.height : bounds.width
  const fontSize = Math.max(10, Math.min(18, drawWidth * 0.14))
  const lineHeight = fontSize * 0.92
  const totalHeight = lineHeight * lines.length

  ctx.save()
  ctx.translate(bounds.centerX, bounds.centerY - Math.min(bounds.width, bounds.height) * 0.08)
  if (vertical) {
    ctx.rotate(-Math.PI / 2)
  }

  ctx.fillStyle = COLORS.darkBrown
  ctx.font = `bold ${fontSize}px "Crimson Text", Georgia, serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  lines.forEach((line, index) => {
    const y = index * lineHeight - totalHeight / 2 + lineHeight / 2
    ctx.fillText(line, 0, y)
  })

  ctx.restore()
}

/**
 * Draw a movement track square.
 */
export function drawTrackSquare(
  ctx: CanvasRenderingContext2D,
  square: MovementTrackSquare,
  bounds: TrackSquareBounds,
  isHighlighted: boolean,
) {
  ctx.fillStyle = isHighlighted ? '#f1d97a' : TRACK_FILL_BY_TYPE[square.type]
  ctx.fillRect(bounds.left, bounds.top, bounds.width, bounds.height)

  ctx.strokeStyle = square.isCorner || square.isStart ? COLORS.darkBrown : COLORS.trackBorder
  ctx.lineWidth = square.isCorner || square.isStart ? 2.5 : 1.5
  ctx.strokeRect(bounds.left, bounds.top, bounds.width, bounds.height)

  if (isHighlighted) {
    ctx.strokeStyle = COLORS.gold
    ctx.lineWidth = 2
    ctx.strokeRect(bounds.left + 2, bounds.top + 2, bounds.width - 4, bounds.height - 4)
  }

  drawTrackLabel(ctx, bounds, square)
  drawTrackAllowanceBadge(ctx, bounds, square.movementAllowance)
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
