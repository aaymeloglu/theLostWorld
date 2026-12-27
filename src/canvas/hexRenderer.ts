/**
 * Hex drawing utilities for the canvas board renderer.
 *
 * Uses pointy-top hex orientation to match the original 1987 board.
 */

import { COLORS, PLAYER_COLOR_MAP } from '../styles/theme'
import { getCornerExitDirection } from '../engine/board'
import type { CornerExitDirection, MovementTrackSquare } from '../engine/board'
import type { HexCoord } from '../engine/hexMap'
import type { CreatureId } from '../engine/creatures'
import { getCreatureIcon } from './creatureImages'
import { drawImageCover } from './boardImages'
import { getPawnImage } from './pawnImages'

export const TRACK_FILL_BY_TYPE: Record<MovementTrackSquare['type'], string> = {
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

/** Draw artwork clipped cleanly to a pointy-top hex. */
export function drawHexImage(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  cx: number,
  cy: number,
  size: number,
) {
  ctx.save()
  drawHexPath(ctx, cx, cy, size)
  ctx.clip()
  drawImageCover(ctx, image, cx - size, cy - size, size * 2, size * 2)
  ctx.restore()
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
  const image = getPawnImage(playerColor)
  if (image) {
    const height = pawnSize * 3
    const width = height * (image.naturalWidth / image.naturalHeight)
    ctx.drawImage(image, cx - width / 2, cy - height / 2, width, height)
    return
  }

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

export interface CornerMarkerLayout {
  direction: CornerExitDirection
  label: string
  left: number
  top: number
  width: number
  height: number
}

/**
 * Compute track square bounds from the square's index and side,
 * tiling perfectly with no overlaps.
 *
 * Track geometry (normalized coordinates):
 *   outer rect: left=0.015 right=0.985 top=0.035 bottom=0.975
 *   corner size: 0.11 × 0.11
 *   8 non-corner squares per side, filling the gap between corners
 */
export function getTrackSquareBounds(
  square: Pick<MovementTrackSquare, 'index' | 'side' | 'isCorner'>,
  boardLeft: number,
  boardTop: number,
  boardWidth: number,
  boardHeight: number,
): TrackSquareBounds {
  const CORNER = 0.11
  // Outer edges of the track rectangle
  const L = 0.015, R = 0.985, T = 0.035, B = 0.975
  // Inner edges where non-corner squares begin/end
  const innerL = L + CORNER   // 0.125
  const innerR = R - CORNER   // 0.875
  const innerT = T + CORNER   // 0.145
  const innerB = B - CORNER   // 0.865

  const hSpan = innerR - innerL  // horizontal gap for 8 squares
  const vSpan = innerB - innerT  // vertical gap for 8 squares
  const sqW = hSpan / 8          // width of each horizontal square
  const sqH = vSpan / 8          // height of each vertical square

  let nx: number, ny: number, nw: number, nh: number

  if (square.isCorner) {
    nw = CORNER
    nh = CORNER
    switch (square.index) {
      case 0:  nx = R - CORNER / 2; ny = B - CORNER / 2; break  // bottom-right
      case 9:  nx = L + CORNER / 2; ny = B - CORNER / 2; break  // bottom-left
      case 18: nx = L + CORNER / 2; ny = T + CORNER / 2; break  // top-left
      case 27: nx = R - CORNER / 2; ny = T + CORNER / 2; break  // top-right
      default: nx = 0.5; ny = 0.5
    }
  } else {
    switch (square.side) {
      case 'bottom': {
        // indices 1-8, right to left
        const pos = square.index - 1
        nw = sqW
        nh = CORNER
        nx = innerR - (pos + 0.5) * sqW
        ny = B - CORNER / 2
        break
      }
      case 'left': {
        // indices 10-17, bottom to top
        const pos = square.index - 10
        nw = CORNER
        nh = sqH
        nx = L + CORNER / 2
        ny = innerB - (pos + 0.5) * sqH
        break
      }
      case 'top': {
        // indices 19-26, left to right
        const pos = square.index - 19
        nw = sqW
        nh = CORNER
        nx = innerL + (pos + 0.5) * sqW
        ny = T + CORNER / 2
        break
      }
      case 'right': {
        // indices 28-35, top to bottom
        const pos = square.index - 28
        nw = CORNER
        nh = sqH
        nx = R - CORNER / 2
        ny = innerT + (pos + 0.5) * sqH
        break
      }
      default:
        nx = 0.5; ny = 0.5; nw = 0.1; nh = 0.1
    }
  }

  const width = nw * boardWidth
  const height = nh * boardHeight
  const centerX = boardLeft + nx * boardWidth
  const centerY = boardTop + ny * boardHeight

  return {
    left: centerX - width / 2,
    top: centerY - height / 2,
    width,
    height,
    centerX,
    centerY,
  }
}

export function getCornerMarkerLayout(
  square: MovementTrackSquare,
  bounds: TrackSquareBounds,
): CornerMarkerLayout | null {
  if (!square.isCorner || square.isStart) return null

  const direction = getCornerExitDirection(square.index)
  if (!direction) return null

  const baseSize = Math.max(24, Math.min(bounds.width, bounds.height) * 0.46)
  const size = square.index === 9 ? baseSize : baseSize * 0.82
  const gutterOffset = size * 0.72
  const verticalOffset = size * 0.62
  const bottomOffset = size * 0.46

  let left = bounds.left
  let top = bounds.top

  switch (square.index) {
    case 9:
      left = bounds.left - gutterOffset
      top = bounds.top + bounds.height - bottomOffset
      break
    case 18:
      left = bounds.left - gutterOffset
      top = bounds.top - verticalOffset
      break
    case 27:
      left = bounds.left + bounds.width - size + gutterOffset * 0.95
      top = bounds.top - verticalOffset
      break
    default:
      return null
  }

  const frameInset = 6
  const topInset = square.index === 27 ? 0 : frameInset
  left = Math.max(frameInset, left)
  if (square.index !== 9) {
    top = Math.max(topInset, top)
  }

  return {
    direction,
    label: String(square.vpRequired),
    left,
    top,
    width: size,
    height: size,
  }
}

export function getTrackLabelLines(square: MovementTrackSquare): string[] {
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

function drawCornerDirectionMarker(
  ctx: CanvasRenderingContext2D,
  marker: CornerMarkerLayout,
) {
  const centerX = marker.left + marker.width / 2
  const centerY = marker.top + marker.height / 2
  const arrowInset = marker.width * 0.16
  const arrowReach = marker.width * 0.2
  const arrowHead = marker.width * 0.11
  const arrowCenterY = marker.top + marker.height * 0.28

  let startX = centerX
  let startY = arrowCenterY
  let endX = centerX
  let endY = arrowCenterY

  switch (marker.direction) {
    case 'left':
      startX = marker.left + marker.width - arrowInset
      endX = marker.left + arrowReach
      break
    case 'right':
      startX = marker.left + arrowInset
      endX = marker.left + marker.width - arrowReach
      break
    case 'up':
      startY = marker.top + marker.height * 0.55
      endY = marker.top + arrowReach
      break
    case 'down':
      startY = marker.top + marker.height * 0.21
      endY = marker.top + marker.height * 0.55
      break
  }

  ctx.strokeStyle = COLORS.darkBrown
  ctx.lineWidth = 2.5
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(startX, startY)
  ctx.lineTo(endX, endY)
  ctx.stroke()

  ctx.beginPath()
  switch (marker.direction) {
    case 'left':
      ctx.moveTo(endX + arrowHead, endY - arrowHead)
      ctx.lineTo(endX, endY)
      ctx.lineTo(endX + arrowHead, endY + arrowHead)
      break
    case 'right':
      ctx.moveTo(endX - arrowHead, endY - arrowHead)
      ctx.lineTo(endX, endY)
      ctx.lineTo(endX - arrowHead, endY + arrowHead)
      break
    case 'up':
      ctx.moveTo(endX - arrowHead, endY + arrowHead)
      ctx.lineTo(endX, endY)
      ctx.lineTo(endX + arrowHead, endY + arrowHead)
      break
    case 'down':
      ctx.moveTo(endX - arrowHead, endY - arrowHead)
      ctx.lineTo(endX, endY)
      ctx.lineTo(endX + arrowHead, endY - arrowHead)
      break
  }
  ctx.stroke()

  ctx.font = `bold ${Math.max(14, marker.height * 0.42)}px "Crimson Text", Georgia, serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = COLORS.darkBrown
  ctx.fillText(marker.label, centerX, centerY + marker.height * 0.17)
}

/**
 * Draw the background fill and border of a track square.
 */
export function drawTrackSquareBackground(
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
}

/**
 * Draw the label, badge, and corner marker of a track square (foreground).
 */
export function drawTrackSquareForeground(
  ctx: CanvasRenderingContext2D,
  square: MovementTrackSquare,
  bounds: TrackSquareBounds,
) {
  drawTrackLabel(ctx, bounds, square)
  drawTrackAllowanceBadge(ctx, bounds, square.movementAllowance)

  const cornerMarker = getCornerMarkerLayout(square, bounds)
  if (cornerMarker) {
    drawCornerDirectionMarker(ctx, cornerMarker)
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
  const ox = (offset % 2) * markerSize * 1.5 - markerSize * 0.75
  const oy = Math.floor(offset / 2) * markerSize * 1.5 - markerSize * 0.75
  const image = getPawnImage(playerColor)
  if (image) {
    const height = markerSize * 3.2
    const width = height * (image.naturalWidth / image.naturalHeight)
    ctx.drawImage(image, x + ox - width / 2, y + oy - height / 2, width, height)
    return
  }

  const color = PLAYER_COLOR_MAP[playerColor] ?? playerColor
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
  lineWidth: number = 3,
) {
  drawHexPath(ctx, cx, cy, size)
  ctx.strokeStyle = color
  ctx.lineWidth = lineWidth
  ctx.stroke()

  // Semi-transparent fill
  ctx.fillStyle = color + '40'
  ctx.fill()
}
