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

interface BoardCanvasProps {
  gameState: GameState
  validTrackMoves: number[]
  validHexMoves: string[]
  peekedHexId?: string | null
  onTrackSquareClick: (index: number) => void
  onHexClick: (hexId: string) => void
}

// Layout constants
const HEX_SIZE = 30
const BOARD_PADDING = 20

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
  layout: { trackLeft: number; trackTop: number; trackWidth: number; trackHeight: number; hexCenterX: number; hexCenterY: number },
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
  const hexCoord = pixelToHex(mx, my, HEX_SIZE, layout.hexCenterX, layout.hexCenterY)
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

  // Compute layout dimensions
  const getLayout = useCallback((width: number, height: number) => {
    const trackLeft = BOARD_PADDING
    const trackTop = BOARD_PADDING
    const trackWidth = width - BOARD_PADDING * 2
    const trackHeight = height - BOARD_PADDING * 2
    const hexCenterX = trackLeft + trackWidth * 0.5
    const hexCenterY = trackTop + trackHeight * 0.56

    return {
      trackLeft,
      trackTop,
      trackWidth,
      trackHeight,
      hexCenterX,
      hexCenterY,
    }
  }, [])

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

      const layout = getLayout(width, height)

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
    layout: ReturnType<typeof getLayout>,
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
          drawTrackPlayerMarker(
            ctx,
            bounds.centerX,
            bounds.centerY,
            gameState.players[playerIdx].color,
            pi,
            Math.max(5, Math.min(bounds.width, bounds.height) * 0.12),
          )
        }
      }
    }
  }

  function drawHexPlateau(
    ctx: CanvasRenderingContext2D,
    layout: ReturnType<typeof getLayout>,
  ) {
    const plateauImage = getBoardImage('plateau')
    if (plateauImage) {
      const centers = ALL_HEXES.map((hex) => hexToPixel(
        hex.coord.q,
        hex.coord.r,
        HEX_SIZE,
        layout.hexCenterX,
        layout.hexCenterY,
      ))
      const minX = Math.min(...centers.map(([x]) => x)) - HEX_SIZE * Math.sqrt(3) / 2
      const maxX = Math.max(...centers.map(([x]) => x)) + HEX_SIZE * Math.sqrt(3) / 2
      const minY = Math.min(...centers.map(([, y]) => y)) - HEX_SIZE
      const maxY = Math.max(...centers.map(([, y]) => y)) + HEX_SIZE
      ctx.save()
      ctx.beginPath()
      for (const [px, py] of centers) {
        const corners = getHexCorners(px, py, HEX_SIZE)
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
        minX,
        minY,
        maxX - minX,
        maxY - minY,
      )
      ctx.restore()
    }

    for (const hex of ALL_HEXES) {
      const [px, py] = hexToPixel(
        hex.coord.q,
        hex.coord.r,
        HEX_SIZE,
        layout.hexCenterX,
        layout.hexCenterY,
      )

      // Determine hex color
      let fillColor: string = COLORS.emptyGreen
      let label = ''
      let labelColor: string = COLORS.darkBrown

      const isPeeked = peekedHexId === hex.id
      let tileImage: HTMLImageElement | null = null

      if (hex.isLandmark) {
        fillColor = hex.landmarkId === 'camp' ? COLORS.campBrown : COLORS.revealedGold
        label = LANDMARK_NAMES[hex.landmarkId ?? ''] ?? hex.id
        labelColor = COLORS.white
      } else if (isPeeked) {
        // Temporarily revealed via Climb a Tree — show tile face-up
        const tileId = gameState.unexploredTileAssignments[hex.id]
        if (tileId) {
          const tile = getTileById(tileId)
          tileImage = getTileImage(tileId)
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
      } else if (gameState.revealedHexes[hex.id]) {
        // Revealed tile — check if it's a hazard
        const tileId = gameState.revealedHexes[hex.id]
        tileImage = getTileImage(tileId)
        if (tileId.startsWith('hazard')) {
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
        drawHexImage(ctx, campImage, px, py, HEX_SIZE)
        drawHex(ctx, px, py, HEX_SIZE, COLORS.campBrown + '66', COLORS.darkBrown + '90', 1)
      } else if (tileImage) {
        drawHexImage(ctx, tileImage, px, py, HEX_SIZE)
        drawHex(ctx, px, py, HEX_SIZE, fillColor + '33', COLORS.darkBrown + '90', 1)
        if (!isPeeked) label = ''
      } else {
        const artAlpha = plateauImage ? '99' : ''
        drawHex(ctx, px, py, HEX_SIZE, fillColor + artAlpha, COLORS.darkBrown + '60', 1)
      }

      // Draw label — use small font for peeked tiles so name fits
      if (label) {
        const fontSize = (isPeeked || hex.isLandmark) ? 9 : 14
        drawHexLabel(ctx, px, py, label, labelColor, fontSize)
      }

      // Highlight peeked hex with a bright border
      if (isPeeked) {
        drawHexHighlight(ctx, px, py, HEX_SIZE, COLORS.gold)
      }

      // Highlight valid hex moves
      if (!isPeeked && validHexSet.has(hex.id)) {
        drawHexHighlight(ctx, px, py, HEX_SIZE, COLORS.goldLight)
      }

      // Draw creatures on this hex
      const creatures = creaturesByHex[hex.id]
      if (creatures) {
        for (let ci = 0; ci < creatures.length; ci++) {
          const creatureId = creatures[ci]
          const creature = CREATURES[creatureId as keyof typeof CREATURES]
          const offsetX = (ci % 2) * 14 - 7
          const offsetY = Math.floor(ci / 2) * 14 - 7 + (hex.isLandmark ? 10 : 8)
          drawCreatureMarker(
            ctx,
            px + offsetX,
            py + offsetY,
            creature?.name ?? creatureId,
            7,
            creatureId as CreatureId,
          )
        }
      }

      // Draw player pawns on this hex
      const players = playersByHex[hex.id]
      if (players) {
        for (let pi = 0; pi < players.length; pi++) {
          const playerIdx = players[pi]
          const offsetX = (pi % 2) * 16 - 8
          const offsetY = Math.floor(pi / 2) * 16 - 8 - (hex.isLandmark ? 10 : 8)
          drawPlayerPawn(
            ctx,
            px + offsetX,
            py + offsetY,
            gameState.players[playerIdx].color,
            8,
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
      const layout = getLayout(rect.width, rect.height)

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
        const layout = getLayout(rect.width, rect.height)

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
    [gameState, getLayout],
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
