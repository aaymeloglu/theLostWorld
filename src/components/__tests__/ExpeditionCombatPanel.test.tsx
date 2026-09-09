import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createInitialGameState } from '../../engine/gameState'
import { ExpeditionCombatPanel } from '../ExpeditionCombatPanel'

function combatState(subPhase: 'attackerWeapons' | 'defenderWeapons' | 'loot' | 'result') {
  const state = createInitialGameState({
    playerCount: 2,
    aiPlayers: [],
    playerNames: ['Alice', 'Bob'],
  })
  state.turnPhase = 'combat'
  state.pendingExpeditionCombat = {
    attackerIndex: 0,
    defenderIndex: 1,
    subPhase,
    attackerWeapons: [],
    result: subPhase === 'attackerWeapons' || subPhase === 'defenderWeapons'
      ? null
      : {
          outcome: 'attackerWins',
          attackerStrength: 6,
          defenderStrength: 1,
          winnerIndex: 0,
          loserIndex: 1,
        },
  }
  return state
}

const noops = {
  onSelectAttackerWeapons: () => {},
  onResolveCombat: () => {},
  onChooseLoot: () => {},
  onContinue: () => {},
}

describe('ExpeditionCombatPanel', () => {
  it('has the attacker announce legal weapons first and never offers Gas Bombs', () => {
    const state = combatState('attackerWeapons')
    state.players[0].tools = ['rifle', 'gasBomb']
    state.players[0].rifleAmmo = [5]
    const onSelectAttackerWeapons = vi.fn()

    render(
      <ExpeditionCombatPanel
        gameState={state}
        {...noops}
        onSelectAttackerWeapons={onSelectAttackerWeapons}
      />,
    )

    expect(screen.queryByText(/Gas Bomb/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Rifle (5 clips)' }))
    fireEvent.click(screen.getByRole('button', { name: 'Announce Weapons' }))
    expect(onSelectAttackerWeapons).toHaveBeenCalledWith([
      { type: 'rifle', rifleIndex: 0 },
    ])
  })

  it('offers only legal loot from the losing expedition', () => {
    const state = combatState('loot')
    state.players[1].experienceCards = ['exp_01']
    state.players[1].eventCards = ['evt_06']
    state.players[1].tools = ['camera', 'rifle']
    state.players[1].escapeItems = ['evt_21', 'rope']
    const onChooseLoot = vi.fn()

    render(
      <ExpeditionCombatPanel
        gameState={state}
        {...noops}
        onChooseLoot={onChooseLoot}
      />,
    )

    expect(screen.getByRole('button', { name: /Experience: Jungle Path/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tool: Camera' })).toBeInTheDocument()
    expect(screen.queryByText(/Capture Bothriolepis/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Rifle/)).not.toBeInTheDocument()
    expect(screen.queryByText(/^Escape item: Rope$/)).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Escape item: Vines for Rope Bridge/ }))
    expect(onChooseLoot).toHaveBeenCalledWith({
      type: 'escapeEventCard',
      itemId: 'evt_21',
    })
  })

  it('shows both strengths in the result phase', () => {
    const state = combatState('result')
    render(<ExpeditionCombatPanel gameState={state} {...noops} />)

    expect(screen.getByText('Alice wins')).toBeInTheDocument()
    expect(screen.getByText('Alice: 6')).toBeInTheDocument()
    expect(screen.getByText('Bob: 1')).toBeInTheDocument()
  })
})
