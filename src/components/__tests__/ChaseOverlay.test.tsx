import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createInitialGameState } from '../../engine/gameState'
import { ChaseOverlay } from '../ChaseOverlay'

describe('ChaseOverlay', () => {
  it('offers applicable Experience Card specials for the chase roll', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.players[0].experienceCards = ['exp_01', 'exp_02']
    const onRollChaseDice = vi.fn()

    render(
      <ChaseOverlay
        chaseState={{
          fleeingPlayerId: 0,
          pursuingCreatureId: 'iguanodon',
          expeditionPosition: 0,
          creaturePosition: -2,
        }}
        chaseResult={null}
        fleeingPlayer={state.players[0]}
        onRollChaseDice={onRollChaseDice}
        onAutoResolve={() => {}}
        onDismissResult={() => {}}
        onAbandonItem={() => {}}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Roll to Flee' }))
    fireEvent.click(screen.getByRole('button', { name: /River Crossing: reroll die 1/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Resolve Chase Roll' }))
    expect(onRollChaseDice).toHaveBeenCalledWith(
      { cardId: 'exp_02', rerollDieIndex: 0 },
      expect.objectContaining({
        expeditionDieRoll: expect.any(Number),
        creatureDieRoll: expect.any(Number),
      }),
    )
  })

  it('asks a caught expedition what to abandon instead of offering a roll', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.players[0].tools = ['camera', 'rifle', 'rope', 'hose', 'protectiveClothing']
    state.players[0].rifleAmmo = [3]
    state.players[0].experienceCards = ['exp_02']
    const onAbandonItem = vi.fn()

    render(
      <ChaseOverlay
        chaseState={{
          fleeingPlayerId: 0,
          pursuingCreatureId: 'iguanodon',
          expeditionPosition: 4,
          creaturePosition: 4,
          awaitingDrop: true,
        }}
        chaseResult={null}
        fleeingPlayer={state.players[0]}
        onRollChaseDice={() => {}}
        onAutoResolve={() => {}}
        onDismissResult={() => {}}
        onAbandonItem={onAbandonItem}
      />,
    )

    expect(screen.queryByRole('button', { name: 'Roll to Flee' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Auto-Resolve' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Rope/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Experience: River Crossing' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hose & Protective Clothing' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Protective Clothing' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Rifle (3 clips)' }))
    expect(onAbandonItem).toHaveBeenCalledWith({ kind: 'tool', toolIndex: 1 })
  })
})
