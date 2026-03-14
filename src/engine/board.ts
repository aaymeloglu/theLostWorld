/**
 * Movement Track data structure representing the loop of squares
 * around the board perimeter.
 *
 * Players roll 2d6 and move their Expedition figure around this track.
 * The square they land on determines what action they take and how many
 * hexes they can move on the inner Lost World map.
 */

export type MovementTrackSquareType =
  | 'climbTree'
  | 'findTrail'
  | 'moveCreature'
  | 'experience'
  | 'event'
  | 'findTool'
  | 'start'

export interface MovementTrackSquare {
  index: number
  type: MovementTrackSquareType
  movementAllowance: number
  isStart: boolean
  isCorner: boolean
  vpRequired: number
  label: string
}

/**
 * Helper to create a square with sensible defaults for non-special squares.
 */
function square(
  index: number,
  type: MovementTrackSquareType,
  movementAllowance: number,
  label: string,
  overrides?: Partial<MovementTrackSquare>,
): MovementTrackSquare {
  return {
    index,
    type,
    movementAllowance,
    isStart: false,
    isCorner: false,
    vpRequired: 0,
    label,
    ...overrides,
  }
}

/**
 * The full 48-square Movement Track.
 *
 * Layout:
 * - Square 0: Start
 * - Side 1: squares 1-12 (corner at 12, VP 3)
 * - Side 2: squares 13-24 (corner at 24, VP 7)
 * - Side 3: squares 25-36 (corner at 36, VP 12)
 * - Side 4: squares 37-47 (corner at 47, VP 18)
 *
 * Action types are distributed around the track with variety.
 */
export const MOVEMENT_TRACK: MovementTrackSquare[] = [
  // Square 0 — Start
  square(0, 'start', 2, 'Start', { isStart: true }),

  // Side 1: squares 1–12
  square(1, 'findTool', 2, 'Find a Tool'),
  square(2, 'experience', 3, 'Experience'),
  square(3, 'climbTree', 1, 'Climb a Tree'),
  square(4, 'event', 2, 'Event'),
  square(5, 'moveCreature', 3, 'Move a Creature'),
  square(6, 'findTrail', 2, 'Find a Trail'),
  square(7, 'experience', 4, 'Experience'),
  square(8, 'findTool', 1, 'Find a Tool'),
  square(9, 'climbTree', 3, 'Climb a Tree'),
  square(10, 'event', 2, 'Event'),
  square(11, 'moveCreature', 1, 'Move a Creature'),
  square(12, 'experience', 2, 'Corner — 3 VP Gate', {
    isCorner: true,
    vpRequired: 3,
  }),

  // Side 2: squares 13–24
  square(13, 'findTrail', 3, 'Find a Trail'),
  square(14, 'findTool', 2, 'Find a Tool'),
  square(15, 'event', 1, 'Event'),
  square(16, 'climbTree', 4, 'Climb a Tree'),
  square(17, 'experience', 2, 'Experience'),
  square(18, 'moveCreature', 3, 'Move a Creature'),
  square(19, 'findTool', 1, 'Find a Tool'),
  square(20, 'findTrail', 2, 'Find a Trail'),
  square(21, 'event', 3, 'Event'),
  square(22, 'climbTree', 2, 'Climb a Tree'),
  square(23, 'experience', 1, 'Experience'),
  square(24, 'experience', 3, 'Corner — 7 VP Gate', {
    isCorner: true,
    vpRequired: 7,
  }),

  // Side 3: squares 25–36
  square(25, 'findTool', 2, 'Find a Tool'),
  square(26, 'moveCreature', 4, 'Move a Creature'),
  square(27, 'event', 1, 'Event'),
  square(28, 'findTrail', 3, 'Find a Trail'),
  square(29, 'climbTree', 2, 'Climb a Tree'),
  square(30, 'experience', 1, 'Experience'),
  square(31, 'findTool', 3, 'Find a Tool'),
  square(32, 'event', 2, 'Event'),
  square(33, 'moveCreature', 4, 'Move a Creature'),
  square(34, 'climbTree', 1, 'Climb a Tree'),
  square(35, 'findTrail', 3, 'Find a Trail'),
  square(36, 'experience', 2, 'Corner — 12 VP Gate', {
    isCorner: true,
    vpRequired: 12,
  }),

  // Side 4: squares 37–47
  square(37, 'findTool', 3, 'Find a Tool'),
  square(38, 'event', 2, 'Event'),
  square(39, 'climbTree', 4, 'Climb a Tree'),
  square(40, 'moveCreature', 1, 'Move a Creature'),
  square(41, 'experience', 3, 'Experience'),
  square(42, 'findTrail', 2, 'Find a Trail'),
  square(43, 'findTool', 1, 'Find a Tool'),
  square(44, 'event', 3, 'Event'),
  square(45, 'climbTree', 2, 'Climb a Tree'),
  square(46, 'experience', 4, 'Experience'),
  square(47, 'experience', 2, 'Corner — 18 VP Gate', {
    isCorner: true,
    vpRequired: 18,
  }),
]

/**
 * Get a square by its index on the track.
 */
export function getSquare(index: number): MovementTrackSquare {
  return MOVEMENT_TRACK[index]
}

/**
 * Get the next square index, wrapping around the loop.
 * forward=true moves clockwise (increasing index),
 * forward=false moves counter-clockwise (decreasing index).
 */
export function getNextSquareIndex(
  current: number,
  forward: boolean,
): number {
  const length = MOVEMENT_TRACK.length
  if (forward) {
    return (current + 1) % length
  }
  return (current - 1 + length) % length
}

/**
 * Get the total number of squares on the Movement Track.
 */
export function getTrackLength(): number {
  return MOVEMENT_TRACK.length
}

/**
 * Check whether a given index is a corner square.
 */
export function isCornerSquare(index: number): boolean {
  return MOVEMENT_TRACK[index].isCorner
}
