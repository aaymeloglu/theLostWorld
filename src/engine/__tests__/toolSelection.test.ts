import { describe, it, expect } from 'vitest'
import { validateToolSelection, AI_DEFAULT_LOADOUT, SELECTABLE_TOOLS } from '../tools'
import type { ToolId } from '../tools'

describe('validateToolSelection', () => {
  it('accepts a valid 8-tool selection', () => {
    const tools: ToolId[] = ['rifle', 'rifle', 'binoculars', 'camera', 'machete', 'net', 'canoe', 'specimenCage']
    const result = validateToolSelection(tools)
    expect(result.valid).toBe(true)
  })

  it('rejects fewer than 8 picks', () => {
    const tools: ToolId[] = ['rifle', 'binoculars']
    const result = validateToolSelection(tools)
    expect(result.valid).toBe(false)
    expect(result.error).toMatch(/8/)
  })

  it('rejects more than 8 picks', () => {
    const tools: ToolId[] = ['rifle', 'rifle', 'binoculars', 'camera', 'machete', 'net', 'canoe', 'specimenCage', 'shovel']
    const result = validateToolSelection(tools)
    expect(result.valid).toBe(false)
  })

  it('rejects more than 2 of the same tool', () => {
    const tools: ToolId[] = ['rifle', 'rifle', 'rifle', 'binoculars', 'camera', 'machete', 'net', 'canoe']
    const result = validateToolSelection(tools)
    expect(result.valid).toBe(false)
    expect(result.error).toMatch(/2/)
  })

  it('counts a set (hose) as 1 pick but includes both items', () => {
    // hose+protectiveClothing = 1 pick, so 7 more individual picks = 8 total
    const tools: ToolId[] = ['hose', 'rifle', 'rifle', 'binoculars', 'camera', 'machete', 'net', 'canoe']
    const result = validateToolSelection(tools)
    expect(result.valid).toBe(true)
    expect(result.expandedTools).toContain('hose')
    expect(result.expandedTools).toContain('protectiveClothing')
  })

  it('counts foodStores+flashlight set as 1 pick', () => {
    const tools: ToolId[] = ['foodStores', 'rifle', 'rifle', 'binoculars', 'camera', 'machete', 'net', 'canoe']
    const result = validateToolSelection(tools)
    expect(result.valid).toBe(true)
    expect(result.expandedTools).toContain('foodStores')
    expect(result.expandedTools).toContain('flashlight')
  })

  it('rejects escape items (rope, tarpaulin) — these are found, not selected', () => {
    const tools: ToolId[] = ['rope', 'rifle', 'binoculars', 'camera', 'machete', 'net', 'canoe', 'specimenCage']
    const result = validateToolSelection(tools)
    expect(result.valid).toBe(false)
    expect(result.error).toMatch(/escape/i)
  })

  it('rejects selecting one half of a combined marker separately', () => {
    const tools: ToolId[] = ['flashlight', 'rifle', 'binoculars', 'camera', 'machete', 'net', 'canoe', 'specimenCage']
    const result = validateToolSelection(tools)
    expect(result.valid).toBe(false)
    expect(result.error).toMatch(/combined/i)
  })
})

describe('SELECTABLE_TOOLS', () => {
  it('contains exactly the 18 physical markers', () => {
    expect(SELECTABLE_TOOLS).toHaveLength(18)
    expect(SELECTABLE_TOOLS).not.toContain('rope')
    expect(SELECTABLE_TOOLS).not.toContain('tarpaulin')
    expect(SELECTABLE_TOOLS).not.toContain('flashlight')
    expect(SELECTABLE_TOOLS).not.toContain('protectiveClothing')
  })
})

describe('AI_DEFAULT_LOADOUT', () => {
  it('is a valid 8-tool selection', () => {
    const result = validateToolSelection(AI_DEFAULT_LOADOUT)
    expect(result.valid).toBe(true)
  })
})
