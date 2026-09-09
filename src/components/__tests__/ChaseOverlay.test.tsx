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
})
