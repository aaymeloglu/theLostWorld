import { describe, expect, it } from 'vitest'
import { createInitialGameState } from '../../engine/gameState'
import { HEX_MAP } from '../../engine/hexMap'
import { getVisibleSite } from '../adventureStar'

describe('board adventure stars', () => {
  it('marks the four printed adventures and leaves the Marsh unmarked', () => {
    const state = createInitialGameState({ playerCount: 1, aiPlayers: [] })
    const charts = Object.values(HEX_MAP).flatMap((hex) => {
      const { chart } = getVisibleSite(hex, state)
      return chart ? [[hex.id, chart]] : []
    })
    expect(Object.fromEntries(charts)).toEqual({
      centralLake: 'C',
      indianCaves: 'F',
      pinnacle: 'I',
      rockyTract: 'K',
    })
  })

  it('shows a hidden landmark letter only during its peek or after discovery', () => {
    const state = createInitialGameState({ playerCount: 1, aiPlayers: [] })
    const [id, other] = Object.keys(state.unexploredTileAssignments)
    const hex = HEX_MAP[id]
    state.unexploredTileAssignments[id] = 'landmark-apatosaurus-swamp'
    expect(getVisibleSite(hex, state, other).chart).toBeUndefined()
    expect(getVisibleSite(hex, state, id).chart).toBe('A')
    expect(getVisibleSite(hex, state).chart).toBeUndefined()
    state.revealedHexes[id] = state.unexploredTileAssignments[id]
    delete state.unexploredTileAssignments[id]
    expect(getVisibleSite(hex, state).chart).toBe('A')
  })
})
