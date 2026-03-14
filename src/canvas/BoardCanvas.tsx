/**
 * Canvas board component — renders the inner hex plateau and outer movement track.
 *
 * The canvas is responsive and fills the available center space.
 */

import { useRef, useEffect, useCallback } from 'react'
import type { GameState } from '../engine/gameState'
import { HEX_MAP, getHex } from '../engine/hexMap'
import { MOVEMENT_TRACK } from '../engine/board'
import { CREATURES } from '../engine/creatures'
import { COLORS, PLAYER_COLOR_MAP } from '../styles/theme'
import {
  hexToPixel,
  pixelToHex,
  drawHex,
  drawHexLabel,
  drawHexHighlight,
  drawPlayerPawn,
  drawCreatureMarker,
  getTrackSquarePosition,
  drawTrackSquare,
  drawTrackPlayerMarker,
} from './hexRenderer'

interface BoardCanvasProps {
  gameState: GameState
  validTrackMoves: number[]
  validHexMoves: string[]
  onTrackSquareClick: (index: number) => void
  onHexClick: (hexId: string) => void
}

// Layout constants
const HEX_SIZE = 30
const TRACK_SQUARE_SIZE = 28
const TRACK_MARGIN = 50

// Landmark display names
const LANDMARK_NAMES: Record<string, string> = {
  camp: 'Camp',
  centralLake: 'Lake',
  indianCaves: 'Caves',
  rockyTract: 'Rocky',
  pinnacle: 'Pinnacle',
  marsh: 'Marsh',
  wateringPlace: 'Water',
}

export function BoardCanvas({
  gameState,
  validTrackMoves,
  validHexMoves,
  onTrackSquareClick,
  onHexClick,
}: BoardCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Build a set of hexIds with unexplored tiles
  const unexploredSet = new Set(
    Object.keys(gameState.unexploredTileAssignments).filter(
      (hexId) => !gameState.revealedHexes[hexId],
    ),
  )

  // Build creature-hex lookup
  const creaturesByHex: Record<string, string[]> = {}
  for (const [creatureId, hexId] of Object.entries(gameState.creaturePositions)) {
    if (!hexId) continue
    if (!creaturesByHex[hexId]) creaturesByHex[hexId] = []
    creaturesByHex[hexId].push(creatureId)
  }

  // Build player-hex lookup for plateau pawns
  const playersByHex: Record<string, number[]> = {}
  for (let i = 0; i < gameState.players.length; i++) {
    const p = gameState.players[i]
    if (!playersByHex[p.pawnHexId]) playersByHex[p.pawnHexId] = []
    playersByHex[p.pawnHexId].push(i)
  }

  // Build player-track lookup
  const playersByTrack: Record<number, number[]> = {}
  for (let i = 0; i < gameState.players.length; i++) {
    const pos = gameState.players[i].movementTrackPosition
    if (!playersByTrack[pos]) playersByTrack[pos] = []
    playersByTrack[pos].push(i)
  }

  const validTrackSet = new Set(validTrackMoves)
  const validHexSet = new Set(validHexMoves)

  // Compute layout dimensions
  const getLayout = useCallback((width: number, height: number) => {
    const trackPadding = TRACK_MARGIN + TRACK_SQUARE_SIZE
    const hexAreaLeft = trackPadding + 10
    const hexAreaTop = trackPadding + 10
    const hexAreaWidth = width - trackPadding * 2 - 20
    const hexAreaHeight = height - trackPadding * 2 - 20
    const hexCenterX = hexAreaLeft + hexAreaWidth / 2
    const hexCenterY = hexAreaTop + hexAreaHeight / 2

    return {
      trackLeft: TRACK_MARGIN,
      trackTop: TRACK_MARGIN,
      trackWidth: width - TRACK_MARGIN * 2,
      trackHeight: height - TRACK_MARGIN * 2,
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
      drawMovementTrack(ctx, layout, width, height)

      // --- Draw inner hex plateau ---
      drawHexPlateau(ctx, layout)

      ctx.restore()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gameState, validTrackMoves, validHexMoves],
  )

  function drawMovementTrack(
    ctx: CanvasRenderingContext2D,
    layout: ReturnType<typeof getLayout>,
    width: number,
    height: number,
  ) {
    // Draw track border area
    ctx.strokeStyle = COLORS.gold
    ctx.lineWidth = 2
    ctx.strokeRect(layout.trackLeft, layout.trackTop, layout.trackWidth, layout.trackHeight)

    const totalSquares = MOVEMENT_TRACK.length

    for (let i = 0; i < totalSquares; i++) {
      const sq = MOVEMENT_TRACK[i]
      const [x, y] = getTrackSquarePosition(
        i,
        totalSquares,
        layout.trackLeft,
        layout.trackTop,
        layout.trackWidth,
        layout.trackHeight,
        TRACK_SQUARE_SIZE,
      )

      const isHighlighted = validTrackSet.has(i)

      drawTrackSquare(
        ctx,
        x,
        y,
        TRACK_SQUARE_SIZE,
        sq.type,
        sq.isCorner,
        isHighlighted,
        sq.vpRequired,
      )

      // Draw player markers on this track square
      const playersHere = playersByTrack[i]
      if (playersHere) {
        for (let pi = 0; pi < playersHere.length; pi++) {
          const playerIdx = playersHere[pi]
          drawTrackPlayerMarker(
            ctx,
            x,
            y,
            gameState.players[playerIdx].color,
            pi,
            5,
          )
        }
      }
    }
  }

  function drawHexPlateau(
    ctx: CanvasRenderingContext2D,
    layout: ReturnType<typeof getLayout>,
  ) {
    const allHexes = Object.values(HEX_MAP)

    for (const hex of allHexes) {
      const [px, py] = hexToPixel(
        hex.coord.q,
        hex.coord.r,
        HEX_SIZE,
        layout.hexCenterX,
        layout.hexCenterY,
      )

      // Determine hex color
      let fillColor = COLORS.emptyGreen
      let label = ''
      let labelColor = COLORS.darkBrown

      if (hex.isLandmark) {
        fillColor = hex.landmarkId === 'camp' ? COLORS.campBrown : COLORS.revealedGold
        label = LANDMARK_NAMES[hex.landmarkId ?? ''] ?? hex.id
        labelColor = COLORS.white
      } else if (unexploredSet.has(hex.id)) {
        fillColor = COLORS.unexploredGreen
        label = '?'
        labelColor = COLORS.parchment
      } else if (gameState.revealedHexes[hex.id]) {
        // Revealed tile — check if it's a hazard
        const tileId = gameState.revealedHexes[hex.id]
        if (tileId.startsWith('hazard')) {
          fillColor = COLORS.hazardRed
          labelColor = COLORS.white
          label = '!'
        } else {
          fillColor = COLORS.revealedGold
          labelColor = COLORS.darkBrown
        }
      }

      drawHex(ctx, px, py, HEX_SIZE, fillColor, COLORS.darkBrown + '60', 1)

      // Draw label
      if (label) {
        drawHexLabel(ctx, px, py, label, labelColor, hex.isLandmark ? 9 : 14)
      }

      // Highlight valid hex moves
      if (validHexSet.has(hex.id)) {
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
            6,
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
      const dpr = window.devicePixelRatio || 1
      const mx = (e.clientX - rect.left)
      const my = (e.clientY - rect.top)

      const width = rect.width
      const height = rect.height
      const layout = getLayout(width, height)

      // Check if click is on a track square
      const totalSquares = MOVEMENT_TRACK.length
      for (let i = 0; i < totalSquares; i++) {
        const [sx, sy] = getTrackSquarePosition(
          i,
          totalSquares,
          layout.trackLeft,
          layout.trackTop,
          layout.trackWidth,
          layout.trackHeight,
          TRACK_SQUARE_SIZE,
        )
        const half = TRACK_SQUARE_SIZE / 2
        if (
          mx >= sx - half &&
          mx <= sx + half &&
          my >= sy - half &&
          my <= sy + half
        ) {
          if (validTrackSet.has(i)) {
            onTrackSquareClick(i)
          }
          return
        }
      }

      // Check if click is on a hex
      const hexCoord = pixelToHex(mx, my, HEX_SIZE, layout.hexCenterX, layout.hexCenterY)
      // Find hex by coord
      const allHexes = Object.values(HEX_MAP)
      const clickedHex = allHexes.find(
        (h) => h.coord.q === hexCoord.q && h.coord.r === hexCoord.r,
      )
      if (clickedHex && validHexSet.has(clickedHex.id)) {
        onHexClick(clickedHex.id)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gameState, validTrackMoves, validHexMoves, onTrackSquareClick, onHexClick],
  )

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
        style={{
          display: 'block',
          cursor: 'pointer',
        }}
      />
    </div>
  )
}
