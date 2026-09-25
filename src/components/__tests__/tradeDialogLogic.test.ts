import { describe, expect, it } from 'vitest'
import { createInitialGameState } from '../../engine/gameState'
import {
  createEmptyOffer,
  getTradeToolOptions,
  stepAmount,
  toggleItem,
} from '../tradeDialogLogic'

describe('tradeDialogLogic', () => {
  it('starts with an empty offer to the chosen partner', () => {
    expect(createEmptyOffer(2)).toEqual({
      partnerIndex: 2,
      give: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardIds: [] },
      request: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardCount: 0 },
    })
  })

  it('toggles items in and out of a selection', () => {
    expect(toggleItem([1, 3], 2)).toEqual([1, 3, 2])
    expect(toggleItem([1, 3], 3)).toEqual([1])
  })

  it('keeps stepper values between zero and the maximum', () => {
    expect(stepAmount(0, -1, 4)).toBe(0)
    expect(stepAmount(3, 1, 4)).toBe(4)
    expect(stepAmount(4, 1, 4)).toBe(4)
    expect(stepAmount(0, 1, 0)).toBe(0)
  })

  it('lists combined markers once and shows each rifle’s ammunition', () => {
    const [player] = createInitialGameState({ playerCount: 1, aiPlayers: [] }).players
    player.tools = ['rifle', 'hose', 'rifle', 'protectiveClothing']
    player.rifleAmmo = [4, 1]
    expect(getTradeToolOptions(player)).toEqual([
      { anchorIndex: 0, label: 'Rifle (4 ammo)' },
      { anchorIndex: 1, label: 'Hose & Protective Clothing' },
      { anchorIndex: 2, label: 'Rifle (1 ammo)' },
    ])
  })
})
