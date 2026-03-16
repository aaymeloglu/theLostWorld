import { describe, it, expect } from 'vitest'
import {
  MOVEMENT_TRACK,
  getCornerExitDirection,
  getSquare,
  getNextSquareIndex,
  getTrackLength,
  isCornerSquare,
} from '../board'

const EXPECTED_TRACK = [
  { index: 0, type: 'start', movementAllowance: 3, label: 'Start', isStart: true, isCorner: true, vpRequired: 0 },
  { index: 1, type: 'findTool', movementAllowance: 2, label: 'Find a Tool', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 2, type: 'moveCreature', movementAllowance: 1, label: 'Move a Creature', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 3, type: 'event', movementAllowance: 2, label: 'Event', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 4, type: 'moveCreature', movementAllowance: 1, label: 'Move a Creature', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 5, type: 'climbTree', movementAllowance: 0, label: 'Climb a Tree', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 6, type: 'moveCreature', movementAllowance: 1, label: 'Move a Creature', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 7, type: 'event', movementAllowance: 2, label: 'Event', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 8, type: 'moveCreature', movementAllowance: 1, label: 'Move a Creature', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 9, type: 'climbTree', movementAllowance: 3, label: 'Climb a Tree', isStart: false, isCorner: true, vpRequired: 6 },
  { index: 10, type: 'moveCreature', movementAllowance: 2, label: 'Move a Creature', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 11, type: 'event', movementAllowance: 1, label: 'Event', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 12, type: 'findTool', movementAllowance: 2, label: 'Find a Tool', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 13, type: 'moveCreature', movementAllowance: 3, label: 'Move a Creature', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 14, type: 'event', movementAllowance: 0, label: 'Event', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 15, type: 'experience', movementAllowance: 3, label: 'Experience', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 16, type: 'findTool', movementAllowance: 2, label: 'Find a Tool', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 17, type: 'moveCreature', movementAllowance: 3, label: 'Move a Creature', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 18, type: 'experience', movementAllowance: 4, label: 'Experience', isStart: false, isCorner: true, vpRequired: 12 },
  { index: 19, type: 'event', movementAllowance: 1, label: 'Event', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 20, type: 'findTool', movementAllowance: 4, label: 'Find a Tool', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 21, type: 'moveCreature', movementAllowance: 2, label: 'Move a Creature', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 22, type: 'findTrail', movementAllowance: 3, label: 'Find a Path', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 23, type: 'event', movementAllowance: 0, label: 'Event', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 24, type: 'experience', movementAllowance: 3, label: 'Experience', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 25, type: 'moveCreature', movementAllowance: 2, label: 'Move a Creature', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 26, type: 'findTool', movementAllowance: 3, label: 'Find a Tool', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 27, type: 'experience', movementAllowance: 5, label: 'Experience', isStart: false, isCorner: true, vpRequired: 18 },
  { index: 28, type: 'findTrail', movementAllowance: 3, label: 'Find a Path', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 29, type: 'experience', movementAllowance: 5, label: 'Experience', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 30, type: 'moveCreature', movementAllowance: 1, label: 'Move a Creature', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 31, type: 'event', movementAllowance: 4, label: 'Event', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 32, type: 'experience', movementAllowance: 0, label: 'Experience', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 33, type: 'findTool', movementAllowance: 4, label: 'Find a Tool', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 34, type: 'findTrail', movementAllowance: 2, label: 'Find a Path', isStart: false, isCorner: false, vpRequired: 0 },
  { index: 35, type: 'event', movementAllowance: 6, label: 'Event', isStart: false, isCorner: false, vpRequired: 0 },
] as const

describe('Movement Track', () => {
  it('matches the original 36-space perimeter track in start-arrow order', () => {
    expect(
      MOVEMENT_TRACK.map((sq) => ({
        index: sq.index,
        type: sq.type,
        movementAllowance: sq.movementAllowance,
        label: sq.label,
        isStart: sq.isStart,
        isCorner: sq.isCorner,
        vpRequired: sq.vpRequired,
      })),
    ).toEqual(EXPECTED_TRACK)
  })

  it('has exactly 36 spaces with sequential indices', () => {
    expect(MOVEMENT_TRACK).toHaveLength(36)
    expect(getTrackLength()).toBe(36)
    expect(MOVEMENT_TRACK.map((sq) => sq.index)).toEqual(
      EXPECTED_TRACK.map((sq) => sq.index),
    )
  })

  it('marks the four original corner spaces at indices 0, 9, 18, and 27', () => {
    expect(MOVEMENT_TRACK.filter((sq) => sq.isCorner).map((sq) => sq.index)).toEqual([
      0, 9, 18, 27,
    ])
  })

  it('uses the board-printed progression corner numbers as VP requirements', () => {
    expect(MOVEMENT_TRACK.filter((sq) => sq.isCorner && !sq.isStart).map((sq) => sq.vpRequired)).toEqual([
      6, 12, 18,
    ])
  })

  it('has exactly one start square at index 0', () => {
    const startSquares = MOVEMENT_TRACK.filter((sq) => sq.isStart)
    expect(startSquares).toHaveLength(1)
    expect(startSquares[0].index).toBe(0)
    expect(startSquares[0].label).toBe('Start')
  })

  it('preserves all six action families from the original board', () => {
    expect(new Set(MOVEMENT_TRACK.map((sq) => sq.type))).toEqual(new Set([
      'climbTree',
      'findTrail',
      'moveCreature',
      'experience',
      'event',
      'findTool',
      'start',
    ]))
  })

  it('stores normalized layout geometry for every space', () => {
    for (const sq of MOVEMENT_TRACK) {
      expect('x' in sq).toBe(true)
      expect('y' in sq).toBe(true)
      expect('width' in sq).toBe(true)
      expect('height' in sq).toBe(true)

      const geometry = sq as typeof sq & {
        x: number
        y: number
        width: number
        height: number
      }

      expect(geometry.x).toBeGreaterThanOrEqual(0)
      expect(geometry.x).toBeLessThanOrEqual(1)
      expect(geometry.y).toBeGreaterThanOrEqual(0)
      expect(geometry.y).toBeLessThanOrEqual(1)
      expect(geometry.width).toBeGreaterThan(0)
      expect(geometry.width).toBeLessThan(1)
      expect(geometry.height).toBeGreaterThan(0)
      expect(geometry.height).toBeLessThan(1)
    }
  })

  it('getSquare returns the correct imported entries', () => {
    expect(getSquare(0).label).toBe('Start')
    expect(getSquare(0).movementAllowance).toBe(3)
    expect(getSquare(9).label).toBe('Climb a Tree')
    expect(getSquare(27).movementAllowance).toBe(5)
  })

  it('getNextSquareIndex follows the 36-space loop and wraps around start', () => {
    expect(getNextSquareIndex(0, true)).toBe(1)
    expect(getNextSquareIndex(35, true)).toBe(0)
    expect(getNextSquareIndex(0, false)).toBe(35)
    expect(getNextSquareIndex(9, false)).toBe(8)
  })

  it('isCornerSquare matches the original corner positions', () => {
    expect(isCornerSquare(0)).toBe(true)
    expect(isCornerSquare(9)).toBe(true)
    expect(isCornerSquare(18)).toBe(true)
    expect(isCornerSquare(27)).toBe(true)
    expect(isCornerSquare(1)).toBe(false)
    expect(isCornerSquare(35)).toBe(false)
  })

  it('maps each corner to the direction the track continues after that corner', () => {
    expect(getCornerExitDirection(0)).toBe('left')
    expect(getCornerExitDirection(9)).toBe('up')
    expect(getCornerExitDirection(18)).toBe('right')
    expect(getCornerExitDirection(27)).toBe('down')
    expect(getCornerExitDirection(1)).toBeNull()
  })
})
