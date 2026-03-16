import { describe, expect, it } from 'vitest'

import { extractChartManifest } from '../extract-adventure-panels.mjs'

describe('extractChartManifest', () => {
  it('returns the numbered panels for Adventure A', async () => {
    const manifest = await extractChartManifest('A')

    expect(manifest.chartId).toBe('A')
    expect(manifest.imagePath.endsWith('A Adventure.png')).toBe(true)
    expect(manifest.panels).toHaveLength(15)
    expect(manifest.panels[0]).toEqual({
      number: 1,
      cropPath: '',
      ocrPath: '',
    })
  })
})
