import { getBoardCanvasLayout } from '../src/canvas/boardCanvasLogic'
import {
  getTrackSquareBounds,
  hexToPixel,
  TRACK_FILL_BY_TYPE,
  getTrackLabelLines,
} from '../src/canvas/hexRenderer'
import { HEX_MAP } from '../src/engine/hexMap'
import { getHexesWithCreatures } from '../src/engine/hexMovement'
import { MOVEMENT_TRACK, getCornerExitDirection } from '../src/engine/board'
import { getTileArtId } from '../src/canvas/tileImages'
import { getTileById } from '../src/engine/tiles'
import { COLORS } from '../src/styles/theme'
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
const arrows = { left: '←', right: '→', up: '↑', down: '↓' }
const polygon = 'polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)'
const pct = (fraction: number) => fraction * 100 + '%'

// Normalize to the plateau itself. The surrounding track can stretch freely,
// but the map inside it always retains the aspect ratio of the axial grid.
const layout = getBoardCanvasLayout(1057, 764)
const { plateauWidth: pw, plateauHeight: ph, hexSize: r } = layout
const cells = Object.values(HEX_MAP).map((hex) => {
  const [cx, cy] = hexToPixel(
    hex.coord.q,
    hex.coord.r,
    r,
    layout.hexCenterX,
    layout.hexCenterY,
  )
  const w = (Math.sqrt(3) * r) / pw,
    h = (2 * r) / ph
  const x = (cx - layout.plateauLeft) / pw - w / 2,
    y = (cy - layout.plateauTop) / ph - h / 2
  // Sample the same continuous forest across all hexes, including the edge cells.
  const forest =
    'url(/assets/board/plateau-background.webp) ' +
    pct(x / (1 - w)) +
    ' ' +
    pct(y / (1 - h)) +
    ' / ' +
    pct(1 / w) +
    ' ' +
    pct(1 / h)
  return {
    hex,
    forest,
    position: { left: pct(x), top: pct(y), width: pct(w), height: pct(h) },
  }
})
type Props = {
  gameState: GameState
  validTrackMoves: number[]
  validHexMoves: string[]
  peekedHexId?: string | null
  onTrackSquareClick: (i: number) => void
  onHexClick: (id: string) => void
}

function markers(players: GameState['players'], onTrack: boolean) {
  return players.map((player, i) => (
    <img
      key={player.id}
      className="boardPawn"
      src={'/assets/pawns/' + player.color + '-pawn.webp'}
      style={{
        left: pct(
          players.length === 1
            ? 0.5
            : 0.5 + ((i % 2) - 0.5) * (onTrack ? 0.22 : 0.28),
        ),
        top: pct(
          onTrack
            ? (players.length <= 2 ? 0.41 : 0.3) + Math.floor(i / 2) * 0.25
            : (players.length > 2 ? 0.24 : 0.32) + Math.floor(i / 2) * 0.29,
        ),
      }}
    />
  ))
}

export function BoardCanvas({
  gameState: g,
  validTrackMoves,
  validHexMoves,
  peekedHexId,
  onTrackSquareClick,
  onHexClick,
}: Props) {
  const creatures = getHexesWithCreatures(g)
  return (
    <div className="expeditionBoard">
      <div
        className="boardFrame"
        style={{
          background: 'url(/assets/board/track-background.webp) center/cover',
        }}
      >
        <div className="mapOpening">
          <div className="mapWell">
            <div
              className="plateau"
              style={{
                aspectRatio: String(pw / ph),
                width: 'min(100%,var(--board-limit))',
              }}
            >
              {cells.map(({ hex: h, position, forest }) => {
                const id = h.id
                const peek = peekedHexId === id
                const tile = peek
                  ? g.unexploredTileAssignments[id]
                  : g.revealedHexes[id]
                const back = !tile && g.unexploredTileAssignments[id]
                const art = tile
                  ? 'tiles/' + getTileArtId(tile)
                  : back
                    ? 'tiles/tile-back'
                    : h.landmarkId === 'camp'
                      ? 'board/camp-hex'
                      : null
                const tint = back
                  ? COLORS.unexploredGreen + '33'
                  : tile
                    ? (tile.startsWith('hazard')
                        ? COLORS.hazardRed
                        : COLORS.revealedGold) + '33'
                    : art
                      ? COLORS.campBrown + '66'
                      : (h.isLandmark
                          ? COLORS.revealedGold
                          : COLORS.emptyGreen) + '99'
                const active = validHexMoves.includes(id)
                const label =
                  peek && tile
                    ? getTileById(tile).name
                    : landmarks[h.landmarkId || '']
                const animals = creatures[id] || []
                const players = g.players.filter((p) => p.pawnHexId === id)
                return (
                  <button
                    key={id}
                    className={
                      'boardHex' +
                      (active ? ' reachable' : '') +
                      (peek ? ' peek' : '')
                    }
                    onClick={() => onHexClick(id)}
                    style={{
                      ...position,
                      clipPath: polygon,
                      background: active
                        ? COLORS.goldLight
                        : peek
                          ? COLORS.gold
                          : '#554528',
                    }}
                  >
                    <div
                      className="hexFace"
                      style={{
                        clipPath: polygon,
                        background: art
                          ? 'url(/assets/' + art + '.webp) center/cover'
                          : forest,
                      }}
                    >
                      <div className="hexWash" style={{ background: tint }} />
                    </div>
                    {label && (
                      <span
                        className={
                          'siteName' +
                          (animals.length
                            ? ' occupied'
                            : players.length
                              ? ' visited'
                              : '')
                        }
                      >
                        {label}
                      </span>
                    )}
                    {animals.map((c, i) => (
                      <img
                        key={c}
                        src={'/assets/dinosaurs/' + c + '-icon.webp'}
                        className="boardCreature"
                        style={{
                          left: pct(
                            animals.length === 1
                              ? 0.5
                              : 0.5 + ((i % 2) - 0.5) * 0.32,
                          ),
                          top: pct(
                            (label ? 0.65 : 0.55) + Math.floor(i / 2) * 0.22,
                          ),
                        }}
                      />
                    ))}
                    {markers(players, false)}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
        {MOVEMENT_TRACK.map((s) => {
          const b = getTrackSquareBounds(s, 0, 0, 1, 1)
          const active = validTrackMoves.includes(s.index)
          const exit = getCornerExitDirection(s.index)
          return (
            <button
              key={s.index}
              onClick={() => onTrackSquareClick(s.index)}
              className={
                'trackSquare' +
                (active ? ' reachable' : '') +
                (s.isCorner
                  ? ' corner'
                  : s.side === 'left' || s.side === 'right'
                    ? ' side'
                    : '')
              }
              style={{
                left: pct(b.left),
                top: pct(b.top),
                width: pct(b.width),
                height: pct(b.height),
                background: active ? '#f1d97a' : TRACK_FILL_BY_TYPE[s.type],
              }}
            >
              <div className="trackLabel">
                {getTrackLabelLines(s).map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </div>
              <span className="allowance" style={{ clipPath: polygon }}>
                <span className="allowanceNumber" style={{ clipPath: polygon }}>
                  {s.movementAllowance}
                </span>
              </span>
              {exit && s.vpRequired > 0 && (
                <span className={'exitMarker exit' + s.index}>
                  {arrows[exit]} {s.vpRequired}
                </span>
              )}
              {markers(
                g.players.filter((p) => p.movementTrackPosition === s.index),
                true,
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
