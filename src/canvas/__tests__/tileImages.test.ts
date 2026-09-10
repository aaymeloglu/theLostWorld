import { describe, expect, it } from 'vitest'
import { getTileArtId } from '../tileImages'

describe('getTileArtId', () => {
  it('keeps unique tile IDs unchanged', () => {
    expect(getTileArtId('landmark-apetown')).toBe('landmark-apetown')
    expect(getTileArtId('hazard-bamboo')).toBe('hazard-bamboo')
  })

  it('cycles eleven Nothing Here tiles through three art variants', () => {
    expect(getTileArtId('nothing-1')).toBe('nothing-here-1')
    expect(getTileArtId('nothing-4')).toBe('nothing-here-1')
    expect(getTileArtId('nothing-11')).toBe('nothing-here-2')
  })
})
