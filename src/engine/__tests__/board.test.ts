import { describe, it, expect } from 'vitest'
import {
  MOVEMENT_TRACK,
  getSquare,
  getNextSquareIndex,
  getTrackLength,
  isCornerSquare,
  type MovementTrackSquare,
  type MovementTrackSquareType,
} from '../board'

describe('Movement Track', () => {
  describe('track structure', () => {
    it('has exactly 48 squares', () => {
      expect(MOVEMENT_TRACK).toHaveLength(48)
    })

    it('has indices 0 through 47', () => {
      for (let i = 0; i < 48; i++) {
        expect(MOVEMENT_TRACK[i].index).toBe(i)
      }
    })

    it('getTrackLength returns 48', () => {
      expect(getTrackLength()).toBe(48)
    })
  })

  describe('Start square', () => {
    it('has exactly 1 Start square', () => {
      const startSquares = MOVEMENT_TRACK.filter((sq) => sq.isStart)
      expect(startSquares).toHaveLength(1)
    })

    it('Start square is at index 0', () => {
      expect(MOVEMENT_TRACK[0].isStart).toBe(true)
      expect(MOVEMENT_TRACK[0].type).toBe('start')
    })
  })

  describe('corner squares', () => {
    it('has exactly 4 corner squares', () => {
      const corners = MOVEMENT_TRACK.filter((sq) => sq.isCorner)
      expect(corners).toHaveLength(4)
    })

    it('corners are at indices 12, 24, 36, 47', () => {
      expect(MOVEMENT_TRACK[12].isCorner).toBe(true)
      expect(MOVEMENT_TRACK[24].isCorner).toBe(true)
      expect(MOVEMENT_TRACK[36].isCorner).toBe(true)
      expect(MOVEMENT_TRACK[47].isCorner).toBe(true)
    })

    it('all corner squares have VP requirements > 0', () => {
      const corners = MOVEMENT_TRACK.filter((sq) => sq.isCorner)
      for (const corner of corners) {
        expect(corner.vpRequired).toBeGreaterThan(0)
      }
    })

    it('VP requirements are ascending', () => {
      const corners = MOVEMENT_TRACK.filter((sq) => sq.isCorner)
      for (let i = 1; i < corners.length; i++) {
        expect(corners[i].vpRequired).toBeGreaterThan(
          corners[i - 1].vpRequired,
        )
      }
    })

    it('corners have VP requirements 3, 7, 12, 18', () => {
      expect(MOVEMENT_TRACK[12].vpRequired).toBe(3)
      expect(MOVEMENT_TRACK[24].vpRequired).toBe(7)
      expect(MOVEMENT_TRACK[36].vpRequired).toBe(12)
      expect(MOVEMENT_TRACK[47].vpRequired).toBe(18)
    })

    it('isCornerSquare helper works correctly', () => {
      expect(isCornerSquare(12)).toBe(true)
      expect(isCornerSquare(24)).toBe(true)
      expect(isCornerSquare(36)).toBe(true)
      expect(isCornerSquare(47)).toBe(true)
      expect(isCornerSquare(0)).toBe(false)
      expect(isCornerSquare(5)).toBe(false)
    })

    it('non-corner squares have vpRequired of 0', () => {
      const nonCorners = MOVEMENT_TRACK.filter((sq) => !sq.isCorner)
      for (const sq of nonCorners) {
        expect(sq.vpRequired).toBe(0)
      }
    })
  })

  describe('action types', () => {
    const allTypes: MovementTrackSquareType[] = [
      'climbTree',
      'findTrail',
      'moveCreature',
      'experience',
      'event',
      'findTool',
      'start',
    ]

    it('all 6 action types plus start are present', () => {
      const presentTypes = new Set(MOVEMENT_TRACK.map((sq) => sq.type))
      for (const type of allTypes) {
        expect(presentTypes.has(type)).toBe(true)
      }
    })

    it('has a reasonable distribution of action types', () => {
      const counts: Record<string, number> = {}
      for (const sq of MOVEMENT_TRACK) {
        counts[sq.type] = (counts[sq.type] || 0) + 1
      }

      // Each non-start, non-corner action type should appear at least 4 times
      expect(counts['experience']).toBeGreaterThanOrEqual(4)
      expect(counts['event']).toBeGreaterThanOrEqual(4)
      expect(counts['findTool']).toBeGreaterThanOrEqual(4)
      expect(counts['climbTree']).toBeGreaterThanOrEqual(4)
      expect(counts['findTrail']).toBeGreaterThanOrEqual(4)
      expect(counts['moveCreature']).toBeGreaterThanOrEqual(4)
    })
  })

  describe('movement allowance', () => {
    it('every square has a valid movement allowance between 1 and 4', () => {
      for (const sq of MOVEMENT_TRACK) {
        expect(sq.movementAllowance).toBeGreaterThanOrEqual(1)
        expect(sq.movementAllowance).toBeLessThanOrEqual(4)
      }
    })

    it('has variety in movement allowances', () => {
      const allowances = new Set(MOVEMENT_TRACK.map((sq) => sq.movementAllowance))
      // Should have at least 3 different values
      expect(allowances.size).toBeGreaterThanOrEqual(3)
    })
  })

  describe('labels', () => {
    it('every square has a non-empty label', () => {
      for (const sq of MOVEMENT_TRACK) {
        expect(sq.label).toBeTruthy()
        expect(sq.label.length).toBeGreaterThan(0)
      }
    })
  })

  describe('getSquare', () => {
    it('returns the correct square by index', () => {
      const sq0 = getSquare(0)
      expect(sq0.index).toBe(0)
      expect(sq0.isStart).toBe(true)

      const sq12 = getSquare(12)
      expect(sq12.index).toBe(12)
      expect(sq12.isCorner).toBe(true)
    })
  })

  describe('getNextSquareIndex', () => {
    it('moves forward by 1', () => {
      expect(getNextSquareIndex(0, true)).toBe(1)
      expect(getNextSquareIndex(10, true)).toBe(11)
    })

    it('wraps forward from 47 to 0', () => {
      expect(getNextSquareIndex(47, true)).toBe(0)
    })

    it('moves backward by 1', () => {
      expect(getNextSquareIndex(5, false)).toBe(4)
      expect(getNextSquareIndex(47, false)).toBe(46)
    })

    it('wraps backward from 0 to 47', () => {
      expect(getNextSquareIndex(0, false)).toBe(47)
    })
  })
})
