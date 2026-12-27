/**
 * Canvas board component — renders the inner hex plateau and outer movement track.
 *
 * The canvas is responsive and fills the available center space.
 */

import { useRef, useEffect, useCallback, useState, useMemo } from 'react'
import type { GameState } from '../engine/gameState'
import { HEX_MAP } from '../engine/hexMap'
import type { Hex } from '../engine/hexMap'
import { MOVEMENT_TRACK } from '../engine/board'
import { CREATURES } from '../engine/creatures'
import type { CreatureId } from '../engine/creatures'
import { getTileById } from '../engine/tiles'
import { getHexesWithUnexploredTiles, getHexesWithCreatures } from '../engine/hexMovement'
import { COLORS, FONTS } from '../styles/theme'
import {
  hexToPixel,
  pixelToHex,
  drawHex,
  drawHexImage,
  getHexCorners,
  drawHexLabel,
  drawHexHighlight,
  drawPlayerPawn,
  drawCreatureMarker,
  getTrackSquareBounds,
  drawTrackSquareBackground,
  drawTrackSquareForeground,
  drawTrackPlayerMarker,
} from './hexRenderer'
import { preloadCreatureIcons, getCreaturePortraitUrl } from './creatureImages'
import { drawImageCover, getBoardImage, preloadBoardImages } from './boardImages'
import { getTileImage, preloadTileImages } from './tileImages'
import { preloadPawnImages } from './pawnImages'
import { getVisibleSite, STAR_POINTS } from './adventureStar'
import { getBoardCanvasLayout } from './boardCanvasLogic'

interface BoardCanvasProps {
  gameState: GameState
  validTrackMoves: number[]
  validHexMoves: string[]
  peekedHexId?: string | null
  onTrackSquareClick: (index: number) => void
  onHexClick: (hexId: string) => void
}

const BASE_HEX_SIZE = 30

function drawAdventureStar(ctx: CanvasRenderingContext2D, x: number, y: number, hexSize: number, letter: string) {
  const size = hexSize * 0.68
  ctx.save()
  ctx.translate(x, y - hexSize * 0.54)
  ctx.beginPath()
  for (const [sx, sy] of STAR_POINTS) {
    ctx.lineTo((sx / 100 - 0.5) * size, (sy / 100 - 0.5) * size)
  }
  ctx.closePath()
  ctx.fillStyle = COLORS.dangerRedLight
  ctx.fill()
  ctx.lineJoin = 'round'
  ctx.lineWidth = size * 0.04
  ctx.strokeStyle = COLORS.parchmentLight
  ctx.stroke()
  ctx.fillStyle = COLORS.white
  ctx.font = `bold ${size * 0.45}px ${FONTS.body}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(letter, 0, 0.06 * size)
  ctx.restore()
}

// Precompute hex array and coord lookup (HEX_MAP is immutable)
const ALL_HEXES = Object.values(HEX_MAP)
const HEX_BY_COORD = new Map<string, Hex>(
  ALL_HEXES.map((h) => [`${h.coord.q},${h.coord.r}`, h]),
)

// Landmark display names (short, for hex labels)
const LANDMARK_NAMES: Record<string, string> = {
  camp: 'Camp',
  centralLake: 'Lake',
  indianCaves: 'Caves',
  rockyTract: 'Rocky',
  pinnacle: 'Pinnacle',
  marsh: 'Marsh',
  wateringPlace: 'Water',
}

// Landmark full names (for tooltips)
const LANDMARK_FULL_NAMES: Record<string, string> = {
  camp: 'Camp',
  centralLake: 'Central Lake',
  indianCaves: 'Indian Caves',
  rockyTract: 'Rocky Tract',
  pinnacle: 'Pinnacle',
  marsh: 'Marsh',
  wateringPlace: 'Watering Place',
}

// Track square type descriptions
const SQUARE_TYPE_DESCRIPTIONS: Record<string, string> = {
  climbTree: 'Climb a Tree — peek at a nearby unexplored tile',
  findTrail: 'Find a Path — take an extra turn',
  moveCreature: 'Move a Creature — relocate a dinosaur on the map',
  experience: 'Experience — draw an experience card',
  event: 'Event — draw an event card',
  findTool: 'Find a Tool — draw a tool or weapon',
  start: 'Start — expedition base camp',
}

// Hazard effect display labels
const HAZARD_EFFECT_LABELS: Record<string, string> = {
  loseTurn: 'Lose a turn',
  loseTool: 'Lose a tool',
  loseTurnAndTool: 'Lose a turn and a tool',
}

interface TooltipState {
  x: number
  y: number
  lines: string[]
  creatureIds?: CreatureId[]
}

type HitResult =
  | { type: 'track'; index: number }
  | { type: 'hex'; hex: Hex }
  | null

/**
 * Hit-test a mouse position against track squares and hex grid.
 * Shared between click and hover handlers.
 */
function hitTest(
  mx: number,
  my: number,
  layout: ReturnType<typeof getBoardCanvasLayout>,
): HitResult {
  for (let i = 0; i < MOVEMENT_TRACK.length; i++) {
    const bounds = getTrackSquareBounds(
      MOVEMENT_TRACK[i],
      layout.trackLeft,
      layout.trackTop,
      layout.trackWidth,
      layout.trackHeight,
    )

    if (
      mx >= bounds.left
      && mx <= bounds.left + bounds.width
      && my >= bounds.top
      && my <= bounds.top + bounds.height
    ) {
      return { type: 'track', index: i }
    }
  }

  // Check hexes via coord lookup
  const hexCoord = pixelToHex(mx, my, layout.hexSize, layout.hexCenterX, layout.hexCenterY)
  const hex = HEX_BY_COORD.get(`${hexCoord.q},${hexCoord.r}`)
  if (hex) {
    return { type: 'hex', hex }
  }

  return null
}

export function BoardCanvas({
  gameState,
  validTrackMoves,
  validHexMoves,
  peekedHexId,
  onTrackSquareClick,
  onHexClick,
}: BoardCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [tooltip, setTooltip] = useState<TooltipState | null>(null)
  const rafPending = useRef(false)
  const [iconsReady, setIconsReady] = useState(false)
  const [boardArtReady, setBoardArtReady] = useState(false)
  const [tileArtReady, setTileArtReady] = useState(false)
  const [pawnArtReady, setPawnArtReady] = useState(false)

  // Preload creature icons on mount
  useEffect(() => {
    preloadCreatureIcons().then(() => setIconsReady(true))
    preloadBoardImages().then(() => setBoardArtReady(true))
    preloadTileImages().then(() => setTileArtReady(true))
    preloadPawnImages().then(() => setPawnArtReady(true))
  }, [])

  // Memoized lookup tables — only recompute when underlying data changes
  const unexploredSet = useMemo(
    () => new Set(getHexesWithUnexploredTiles(gameState)),
    [gameState],
  )

  const creaturesByHex = useMemo(
    () => getHexesWithCreatures(gameState),
    [gameState],
  )

  const playersByHex = useMemo(() => {
    const result: Record<string, number[]> = {}
    for (let i = 0; i < gameState.players.length; i++) {
      const p = gameState.players[i]
      if (!result[p.pawnHexId]) result[p.pawnHexId] = []
      result[p.pawnHexId].push(i)
    }
    return result
  }, [gameState.players])

  const playersByTrack = useMemo(() => {
    const result: Record<number, number[]> = {}
    for (let i = 0; i < gameState.players.length; i++) {
      const pos = gameState.players[i].movementTrackPosition
      if (!result[pos]) result[pos] = []
      result[pos].push(i)
    }
    return result
  }, [gameState.players])

  const validTrackSet = useMemo(() => new Set(validTrackMoves), [validTrackMoves])
  const validHexSet = useMemo(() => new Set(validHexMoves), [validHexMoves])

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, width: number, height: number) => {
      const dpr = window.devicePixelRatio || 1

      // Clear
      ctx.clearRect(0, 0, width * dpr, height * dpr)
      ctx.save()
      ctx.scale(dpr, dpr)

      // Background
      ctx.fillStyle = COLORS.parchment
      ctx.fillRect(0, 0, width, height)

      const layout = getBoardCanvasLayout(width, height)

      // --- Draw outer movement track ---
      drawMovementTrack(ctx, layout)

      // --- Draw inner hex plateau ---
      drawHexPlateau(ctx, layout)

      ctx.restore()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gameState, validTrackMoves, validHexMoves, peekedHexId, iconsReady, boardArtReady, tileArtReady, pawnArtReady],
  )

  function drawMovementTrack(
    ctx: CanvasRenderingContext2D,
    layout: ReturnType<typeof getBoardCanvasLayout>,
  ) {
    const trackImage = getBoardImage('track')
    if (trackImage) {
      drawImageCover(
        ctx,
        trackImage,
        layout.trackLeft,
        layout.trackTop,
        layout.trackWidth,
        layout.trackHeight,
      )
    } else {
      ctx.fillStyle = COLORS.parchmentLight
      ctx.fillRect(layout.trackLeft, layout.trackTop, layout.trackWidth, layout.trackHeight)
    }

    ctx.strokeStyle = COLORS.gold
    ctx.lineWidth = 2
    ctx.strokeRect(layout.trackLeft, layout.trackTop, layout.trackWidth, layout.trackHeight)

    // Pass 1: draw all square backgrounds so overlapping edges are settled
    const trackBounds: ReturnType<typeof getTrackSquareBounds>[] = []
    for (let i = 0; i < MOVEMENT_TRACK.length; i++) {
      const sq = MOVEMENT_TRACK[i]
      const bounds = getTrackSquareBounds(
        sq,
        layout.trackLeft,
        layout.trackTop,
        layout.trackWidth,
        layout.trackHeight,
      )
      trackBounds.push(bounds)
      drawTrackSquareBackground(ctx, sq, bounds, validTrackSet.has(i))
    }

    // Pass 2: draw labels, badges, and player markers on top
    for (let i = 0; i < MOVEMENT_TRACK.length; i++) {
      const sq = MOVEMENT_TRACK[i]
      const bounds = trackBounds[i]

      drawTrackSquareForeground(ctx, sq, bounds)

      const playersHere = playersByTrack[i]
      if (playersHere) {
        for (let pi = 0; pi < playersHere.length; pi++) {
          const playerIdx = playersHere[pi]
          const player = gameState.players[playerIdx]
          if (player.lostTurn) {
            ctx.save()
            ctx.translate(bounds.centerX, bounds.centerY)
            ctx.rotate(Math.PI / 2)
            ctx.translate(-bounds.centerX, -bounds.centerY)
          }
          drawTrackPlayerMarker(
            ctx,
            bounds.centerX,
            bounds.centerY,
            player.color,
            pi,
            Math.max(5, Math.min(bounds.width, bounds.height) * 0.12),
          )
          if (player.lostTurn) ctx.restore()
        }
      }
    }
  }

  function drawHexPlateau(
    ctx: CanvasRenderingContext2D,
    layout: ReturnType<typeof getBoardCanvasLayout>,
  ) {
    const { hexSize } = layout
    const visualScale = hexSize / BASE_HEX_SIZE
    const plateauImage = getBoardImage('plateau')
    if (plateauImage) {
      const centers = ALL_HEXES.map((hex) => hexToPixel(
        hex.coord.q,
        hex.coord.r,
        hexSize,
        layout.hexCenterX,
        layout.hexCenterY,
      ))
      ctx.save()
      ctx.beginPath()
      for (const [px, py] of centers) {
        const corners = getHexCorners(px, py, hexSize)
        ctx.moveTo(corners[0][0], corners[0][1])
        for (let i = 1; i < corners.length; i++) {
          ctx.lineTo(corners[i][0], corners[i][1])
        }
        ctx.closePath()
      }
      ctx.clip()
      drawImageCover(
        ctx,
        plateauImage,
        layout.plateauLeft,
        layout.plateauTop,
        layout.plateauWidth,
        layout.plateauHeight,
      )
      ctx.restore()
    }

    for (const hex of ALL_HEXES) {
      const [px, py] = hexToPixel(
        hex.coord.q,
        hex.coord.r,
        hexSize,
        layout.hexCenterX,
        layout.hexCenterY,
      )

      // Determine hex color
      let fillColor: string = COLORS.emptyGreen
      let label = ''
      let labelColor: string = COLORS.darkBrown

      const isPeeked = peekedHexId === hex.id
      const { tile, chart } = getVisibleSite(hex, gameState, peekedHexId)
      let tileImage: HTMLImageElement | null = null

      if (hex.isLandmark) {
        fillColor = hex.landmarkId === 'camp' ? COLORS.campBrown : COLORS.revealedGold
        label = LANDMARK_NAMES[hex.landmarkId ?? ''] ?? hex.id
        labelColor = COLORS.white
      } else if (isPeeked) {
        // Temporarily revealed via Climb a Tree — show tile face-up
        if (tile) {
          tileImage = getTileImage(tile.id)
          if (tile.type === 'hazard') {
            fillColor = COLORS.hazardRed
            labelColor = COLORS.white
          } else {
            fillColor = COLORS.revealedGold
            labelColor = COLORS.darkBrown
          }
          label = tile.name
        }
      } else if (unexploredSet.has(hex.id)) {
        fillColor = COLORS.unexploredGreen
        label = '?'
        labelColor = COLORS.parchment
        tileImage = getTileImage()
      } else if (tile) {
        tileImage = getTileImage(tile.id)
        if (tile.type === 'hazard') {
          fillColor = COLORS.hazardRed
          labelColor = COLORS.white
          label = '!'
        } else {
          fillColor = COLORS.revealedGold
          labelColor = COLORS.darkBrown
        }
      }

      const campImage = hex.landmarkId === 'camp' ? getBoardImage('camp') : null
      if (campImage) {
        drawHexImage(ctx, campImage, px, py, hexSize)
        drawHex(ctx, px, py, hexSize, COLORS.campBrown + '66', COLORS.darkBrown + '90', visualScale)
      } else if (tileImage) {
        drawHexImage(ctx, tileImage, px, py, hexSize)
        drawHex(ctx, px, py, hexSize, fillColor + '33', COLORS.darkBrown + '90', visualScale)
        if (!isPeeked) label = ''
      } else {
        const artAlpha = plateauImage ? '99' : ''
        drawHex(ctx, px, py, hexSize, fillColor + artAlpha, COLORS.darkBrown + '60', visualScale)
      }

      if (chart) drawAdventureStar(ctx, px, py, hexSize, chart)

      // Draw label — use small font for peeked tiles so name fits
      if (label) {
        const fontSize = Math.max(7, (isPeeked || hex.isLandmark ? 9 : 14) * visualScale)
        drawHexLabel(ctx, px, py, label, labelColor, fontSize)
      }

      // Highlight peeked hex with a bright border
      if (isPeeked) {
        drawHexHighlight(ctx, px, py, hexSize, COLORS.gold, 3 * visualScale)
      }

      // Highlight valid hex moves
      if (!isPeeked && validHexSet.has(hex.id)) {
        drawHexHighlight(ctx, px, py, hexSize, COLORS.goldLight, 3 * visualScale)
      }

      // Draw creatures on this hex
      const creatures = creaturesByHex[hex.id]
      if (creatures) {
        for (let ci = 0; ci < creatures.length; ci++) {
          const creatureId = creatures[ci]
          const creature = CREATURES[creatureId as keyof typeof CREATURES]
          const offsetX = chart && creatures.length === 1 ? 0 : ((ci % 2) * 14 - 7) * visualScale
          const baseY = chart && label ? 13 : hex.isLandmark ? 3 : 1
          const offsetY = (Math.floor(ci / 2) * 14 + baseY) * visualScale
          drawCreatureMarker(
            ctx,
            px + offsetX,
            py + offsetY,
            creature?.name ?? creatureId,
            7 * visualScale,
            creatureId as CreatureId,
          )
        }
      }

      // Draw player pawns on this hex
      const players = playersByHex[hex.id]
      if (players) {
        for (let pi = 0; pi < players.length; pi++) {
          const playerIdx = players[pi]
          const offsetX = ((pi % 2) - 0.5) * (chart ? 36 : 16) * visualScale
          const offsetY = chart
            ? (Math.floor(pi / 2) * 18 - 9) * visualScale
            : (Math.floor(pi / 2) * 16 - 8 - (hex.isLandmark ? 10 : 8)) * visualScale
          drawPlayerPawn(
            ctx,
            px + offsetX,
            py + offsetY,
            gameState.players[playerIdx].color,
            (chart ? 6 : 8) * visualScale,
          )
        }
      }
    }
  }

  // Handle clicks
  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current
      if (!canvas) return

      const rect = canvas.getBoundingClientRect()
      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top
      const layout = getBoardCanvasLayout(rect.width, rect.height)

      const hit = hitTest(mx, my, layout)
      if (!hit) return

      if (hit.type === 'track') {
        if (validTrackSet.has(hit.index)) {
          onTrackSquareClick(hit.index)
        }
      } else if (hit.type === 'hex') {
        if (validHexSet.has(hit.hex.id)) {
          onHexClick(hit.hex.id)
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gameState, validTrackMoves, validHexMoves, onTrackSquareClick, onHexClick],
  )

  // Handle hover for tooltips (RAF-gated to avoid excessive renders)
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (rafPending.current) return
      rafPending.current = true

      const clientX = e.clientX
      const clientY = e.clientY
      const canvas = canvasRef.current

      requestAnimationFrame(() => {
        rafPending.current = false
        if (!canvas) return

        const rect = canvas.getBoundingClientRect()
        const mx = clientX - rect.left
        const my = clientY - rect.top
        const layout = getBoardCanvasLayout(rect.width, rect.height)

        const hit = hitTest(mx, my, layout)

        if (!hit) {
          setTooltip(null)
          return
        }

        if (hit.type === 'track') {
          const sq = MOVEMENT_TRACK[hit.index]
          const lines: string[] = [
            sq.label,
            SQUARE_TYPE_DESCRIPTIONS[sq.type] ?? sq.type,
            `Move ${sq.movementAllowance} hex${sq.movementAllowance !== 1 ? 'es' : ''} on plateau`,
          ]
          if (sq.isCorner && sq.vpRequired > 0) {
            lines.push(`Need ${sq.vpRequired} VP to pass`)
          }
          setTooltip({ x: mx, y: my, lines })
          return
        }

        // hit.type === 'hex'
        const hoveredHex = hit.hex
        const lines: string[] = []

        if (hoveredHex.isLandmark) {
          lines.push(LANDMARK_FULL_NAMES[hoveredHex.landmarkId ?? ''] ?? hoveredHex.id)
          if (hoveredHex.hasAdventureStar) {
            lines.push(`Adventure Chart ${hoveredHex.adventureChartId}`)
          }
        } else if (gameState.revealedHexes[hoveredHex.id]) {
          const tileId = gameState.revealedHexes[hoveredHex.id]
          try {
            const tile = getTileById(tileId)
            lines.push(tile.name)
            if (tile.type === 'hazard') {
              lines.push(HAZARD_EFFECT_LABELS[tile.hazardEffect ?? ''] ?? 'Hazard')
            }
            if (tile.adventureChartId) {
              lines.push(`Adventure Chart ${tile.adventureChartId}`)
            }
          } catch {
            lines.push(tileId)
          }
        } else if (unexploredSet.has(hoveredHex.id)) {
          lines.push('Unexplored Area')
        } else {
          lines.push('Empty')
        }

        // Show creatures
        const creatures = creaturesByHex[hoveredHex.id]
        const tooltipCreatureIds: CreatureId[] = []
        if (creatures && creatures.length > 0) {
          for (const cId of creatures) {
            const c = CREATURES[cId as CreatureId]
            if (c) {
              lines.push(`${c.name} (str ${c.strength}, spd ${c.speed})`)
              tooltipCreatureIds.push(cId as CreatureId)
            }
          }
        }

        // Show players
        const players = playersByHex[hoveredHex.id]
        if (players && players.length > 0) {
          for (const pi of players) {
            lines.push(`Player ${pi + 1}`)
          }
        }

        setTooltip({ x: mx, y: my, lines, creatureIds: tooltipCreatureIds.length > 0 ? tooltipCreatureIds : undefined })
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gameState],
  )

  const handleMouseLeave = useCallback(() => {
    setTooltip(null)
  }, [])

  // Resize and redraw
  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      const width = container.clientWidth
      const height = container.clientHeight
      canvas.width = width * dpr
      canvas.height = height * dpr
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      const ctx = canvas.getContext('2d')
      if (ctx) draw(ctx, width, height)
    }

    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(container)
    return () => observer.disconnect()
  }, [draw])

  return (
    <div
      ref={containerRef}
      style={{
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        position: 'relative',
        background: COLORS.parchment,
      }}
    >
      <canvas
        ref={canvasRef}
        onClick={handleClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          display: 'block',
          cursor: 'pointer',
        }}
      />
      {tooltip && (
        <div
          style={{
            position: 'absolute',
            left: tooltip.x + 12,
            top: tooltip.y - 8,
            background: COLORS.parchment,
            border: `1px solid ${COLORS.gold}`,
            borderRadius: 4,
            padding: '4px 8px',
            pointerEvents: 'none',
            zIndex: 10,
            fontFamily: FONTS.body,
            fontSize: 13,
            color: COLORS.darkBrown,
            whiteSpace: 'nowrap',
            boxShadow: `1px 2px 6px ${COLORS.shadow}`,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <div>
            {tooltip.lines.map((line, i) => (
              <div key={i} style={{ fontWeight: i === 0 ? 'bold' : 'normal' }}>
                {line}
              </div>
            ))}
          </div>
          {tooltip.creatureIds && tooltip.creatureIds.length > 0 && (
            <div style={{ display: 'flex', gap: 4 }}>
              {tooltip.creatureIds.map((cId) => (
                <img
                  key={cId}
                  src={getCreaturePortraitUrl(cId)}
                  alt={cId}
                  style={{
                    width: 64,
                    height: 85,
                    objectFit: 'cover',
                    borderRadius: 4,
                    border: `1px solid ${COLORS.gold}`,
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
