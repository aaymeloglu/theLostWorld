import { getBoardCanvasLayout } from '../src/canvas/boardCanvasLogic'
import { getTrackSquareBounds, hexToPixel } from '../src/canvas/hexRenderer'
import { HEX_MAP } from '../src/engine/hexMap'
import { getHexesWithCreatures } from '../src/engine/hexMovement'
import { MOVEMENT_TRACK } from '../src/engine/board'
import { getTileArtId } from '../src/canvas/tileImages'
import { getTileById } from '../src/engine/tiles'
import type { GameState } from '../src/engine/gameState'
const landmarks: Record<string, string> = {
  camp: 'Camp',
  centralLake: 'Lake',
  indianCaves: 'Caves',
  rockyTract: 'Rocky',
  pinnacle: 'Pinnacle',
  marsh: 'Marsh',
  wateringPlace: 'Water',
}
const size = 880
const L = getBoardCanvasLayout(size, size)
const pct = (n: number) => (n * 100) / size + '%'
function rect(x: number, y: number, w: number, h: number) {
  return {
    position: 'absolute' as const,
    left: pct(x),
    top: pct(y),
    width: pct(w),
    height: pct(h),
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap' as const,
    gap: '1px',
    padding: '1px',
    textAlign: 'center' as const,
    fontWeight: 'bold',
    fontSize: 'clamp(8px,0.84vw,14px)',
    lineHeight: 1.08,
  }
}
const piece = (path: string) => (
  <img
    key={path}
    src={'/assets/' + path + '.webp'}
    style={{ width: '40%', height: '42%', objectFit: 'contain' }}
  />
)
const labels = {
  climbTree: 'Tree',
  findTrail: 'Trail',
  moveCreature: 'Creature',
  experience: 'XP',
  event: 'Event',
  findTool: 'Tool',
  start: 'Camp',
}
export function BoardCanvas({
  gameState: g,
  validTrackMoves,
  validHexMoves,
  peekedHexId,
  onTrackSquareClick,
  onHexClick,
}: {
  gameState: GameState
  validTrackMoves: number[]
  validHexMoves: string[]
  peekedHexId?: string
  onTrackSquareClick: (i: number) => void
  onHexClick: (id: string) => void
}) {
  const creatures = getHexesWithCreatures(g)
  const pawns = (
    key: 'movementTrackPosition' | 'pawnHexId',
    id: string | number,
  ) =>
    g.players
      .filter((p) => p[key] === id)
      .map((p) => piece('pawns/' + p.color + '-pawn'))
  return (
    <div
      className="expeditionBoard"
      style={{
        position: 'relative',
        margin: 'auto',
        width: '100%',
        minWidth: '0',
        height: '100%',
        minHeight: '320px',
        background: 'url(/assets/board/track-background.webp) center/cover',
      }}
    >
      <div
        style={{
          ...rect(116, 135, 650, 620),
          background: 'url(/assets/board/plateau-background.webp) center/cover',
          borderRadius: '14%',
        }}
      />
      {MOVEMENT_TRACK.map((s) => {
        const r = getTrackSquareBounds(
          s,
          L.trackLeft,
          L.trackTop,
          L.trackWidth,
          L.trackHeight,
        )
        const active = validTrackMoves.includes(s.index)
        return (
          <button
            key={s.index}
            style={{
              ...rect(r.left, r.top, r.width, r.height),
              color: '#301f0e',
              background: active ? '#ffe07d' : '#f7e5bada',
              border: active ? '3px solid #008360' : '1px solid #805c32',
              borderRadius: '5px',
            }}
            onClick={() => onTrackSquareClick(s.index)}
          >
            {labels[s.type]} {s.movementAllowance || ''}
            {s.vpRequired > 0 ? ' · ' + s.vpRequired + ' VP' : ''}
            {pawns('movementTrackPosition', s.index)}
          </button>
        )
      })}
      {Object.values(HEX_MAP).map((h) => {
        const id = h.id,
          r = L.hexSize,
          w = r * Math.sqrt(3)
        const [x, y] = hexToPixel(
          h.coord.q,
          h.coord.r,
          r,
          L.hexCenterX,
          L.hexCenterY,
        )
        const tile =
          g.revealedHexes[id] ||
          (id === peekedHexId ? g.unexploredTileAssignments[id] : null)
        const back = !tile && g.unexploredTileAssignments[id]
        const art = tile
          ? 'tiles/' + getTileArtId(tile)
          : back
            ? 'tiles/tile-back'
            : id === 'camp'
              ? 'board/camp-hex'
              : ''
        const active = validHexMoves.includes(id)
        return (
          <button
            key={id}
            onClick={() => onHexClick(id)}
            style={{
              ...rect(x - w / 2, y - r, w - 1, 2 * r - 1),
              clipPath: 'polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)',
              padding: '0',
              overflow: 'hidden',
              color: '#fff',
              textShadow: '0 1px 3px black',
              border: 'none',
              background: art
                ? 'url(/assets/' + art + '.webp) center/cover #355c42'
                : h.isLandmark
                  ? '#8e6028c9'
                  : '#294d37a6',
              boxShadow: active
                ? 'inset 0 0 0 7px #ffdb51,inset 0 0 26px 12px #ffc40099'
                : 'none',
            }}
          >
            {active ? '◆ ' : ''}
            {tile
              ? getTileById(tile).name
              : back
                ? '?'
                : landmarks[h.landmarkId || ''] || ''}
            {(creatures[id] || []).map((c) =>
              piece('dinosaurs/' + c + '-icon'),
            )}
            {pawns('pawnHexId', id)}
          </button>
        )
      })}
    </div>
  )
}
