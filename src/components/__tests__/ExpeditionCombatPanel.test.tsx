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

  it('lets an expedition declare its Bow', () => {
    const state = combatState('attackerWeapons')
    state.players[0].craftedBattleBonus = { sourceCardId: 'evt_28', remainingUses: 1 }
    const onSelectAttackerWeapons = vi.fn()

    render(
      <ExpeditionCombatPanel
        gameState={state}
        {...noops}
        onSelectAttackerWeapons={onSelectAttackerWeapons}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Bamboo Brake Bow/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Announce Weapons' }))

    expect(onSelectAttackerWeapons).toHaveBeenCalledWith([{ type: 'craftedBow' }])
  })

  it('lets both expeditions choose an Experience Card after seeing their rolls', () => {
    const state = combatState('defenderWeapons')
    state.players[0].experienceCards = ['exp_02']
    state.players[1].experienceCards = ['exp_01']
    const onResolveCombat = vi.fn()

    render(
      <ExpeditionCombatPanel
        gameState={state}
        {...noops}
        onResolveCombat={onResolveCombat}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Roll Battle Dice' }))
    fireEvent.click(screen.getByRole('button', { name: /River Crossing: reroll die 1/ }))
    fireEvent.click(screen.getByRole('button', { name: /Jungle Path: add \+3/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Resolve Battle' }))

    expect(onResolveCombat).toHaveBeenCalledWith(
      [],
      { cardId: 'exp_02', rerollDieIndex: 0 },
      { cardId: 'exp_01' },
      expect.objectContaining({
        attackerDice: expect.any(Array),
        defenderDice: expect.any(Array),
      }),
    )
  })

  it('locks the defender weapon declaration once battle dice are rolled', () => {
    const state = combatState('defenderWeapons')
    state.players[1].tools = ['rifle', 'rifle']
    state.players[1].rifleAmmo = [5, 5]
    const onResolveCombat = vi.fn()

    render(
      <ExpeditionCombatPanel
        gameState={state}
        {...noops}
        onResolveCombat={onResolveCombat}
      />,
    )

    const rifles = screen.getAllByRole('button', { name: 'Rifle (5 clips)' })
    fireEvent.click(rifles[0])
    fireEvent.click(screen.getByRole('button', { name: 'Roll Battle Dice' }))

    expect(rifles[0]).toBeDisabled()
    expect(rifles[1]).toBeDisabled()
    fireEvent.click(rifles[1])
    fireEvent.click(screen.getByRole('button', { name: 'Resolve Battle' }))

    expect(onResolveCombat).toHaveBeenCalledWith(
      [{ type: 'rifle', rifleIndex: 0 }],
      undefined,
      undefined,
      expect.objectContaining({ defenderDice: expect.any(Array) }),
    )
    expect(onResolveCombat.mock.calls[0][3].defenderDice).toHaveLength(2)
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

    // The loser's hand is hidden: one unseen draw, never the card's name.
    expect(screen.getByRole('button', { name: 'An Experience Card, unseen (1 held)' })).toBeInTheDocument()
    expect(screen.queryByText(/Jungle Path/)).not.toBeInTheDocument()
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

  it('reports an attack avoided with Crevices Offer Refuge instead of a 0-0 draw', () => {
    const state = combatState('result')
    state.pendingExpeditionCombat!.result = {
      outcome: 'draw',
      attackerStrength: 0,
      defenderStrength: 0,
      winnerIndex: null,
      loserIndex: null,
      avoided: true,
    }

    render(<ExpeditionCombatPanel gameState={state} {...noops} />)

    expect(screen.getByText('Bob takes refuge in the crevices')).toBeInTheDocument()
    expect(screen.queryByText('The battle is a draw')).toBeNull()
    expect(screen.queryByText('Alice: 0')).toBeNull()
  })
})
