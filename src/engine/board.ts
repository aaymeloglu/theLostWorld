/**
 * Movement Track data loaded from the original board transcription.
 */

import outerTrackLayout from './outerTrackLayout.json'

export type MovementTrackSquareType =
  | 'climbTree'
  | 'findTrail'
  | 'moveCreature'
  | 'experience'
  | 'event'
  | 'findTool'
  | 'start'

export type MovementTrackSide = 'top' | 'right' | 'bottom' | 'left'
export type CornerExitDirection = 'left' | 'up' | 'right' | 'down'

export interface MovementTrackSquare {
  index: number
  type: MovementTrackSquareType
  movementAllowance: number
  isStart: boolean
  isCorner: boolean
  vpRequired: number
  label: string
  side: MovementTrackSide
  x: number
  y: number
  width: number
  height: number
}

function validateTrack(track: MovementTrackSquare[]): MovementTrackSquare[] {
  track.forEach((square, index) => {
    if (square.index !== index) {
      throw new Error(`Outer track index mismatch at position ${index}: found ${square.index}`)
    }
  })
  return track
}

export const MOVEMENT_TRACK: MovementTrackSquare[] = validateTrack(
  outerTrackLayout.spaces as MovementTrackSquare[],
)

export function getSquare(index: number): MovementTrackSquare {
  return MOVEMENT_TRACK[index]
}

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

export function getTrackLength(): number {
  return MOVEMENT_TRACK.length
}

export function isCornerSquare(index: number): boolean {
  return MOVEMENT_TRACK[index].isCorner
}

export function getCornerExitDirection(index: number): CornerExitDirection | null {
  switch (index) {
    case 0:
      return 'left'
    case 9:
      return 'up'
    case 18:
      return 'right'
    case 27:
      return 'down'
    default:
      return null
  }
}
