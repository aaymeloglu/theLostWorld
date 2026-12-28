import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createInitialGameState } from '../../engine/gameState'
import { PlayerPanel } from '../PlayerPanel'

describe('PlayerPanel hidden information', () => {
  it('shows the current player card details but only rival card counts', () => {
    const state = createInitialGameState({
      playerCount: 2,
      aiPlayers: [],
      playerNames: ['Alice', 'Bob'],
    })
    state.players[0].experienceCards = ['exp_01']
    state.players[0].eventCards = ['evt_01']
    state.players[1].experienceCards = ['exp_02']
    state.players[1].eventCards = ['evt_06']
    state.players[1].tools = ['camera']

    render(<PlayerPanel players={state.players} currentPlayerIndex={0} />)

    const activeCardButton = screen.getByRole('button', {
      name: 'Exp: 1Evt: 1',
    })
    fireEvent.click(activeCardButton)
    expect(screen.getByText('Jungle Path · Move 1')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Bob/ }))

    expect(screen.getByText('Camera')).toBeInTheDocument()
    expect(screen.queryByText('Camera acquired')).not.toBeInTheDocument()
    expect(screen.queryByText('River Crossing · Move 1')).not.toBeInTheDocument()
    expect(screen.queryByText('Capture Bothriolepis')).not.toBeInTheDocument()
    expect(
      screen.getAllByRole('button', { name: 'Exp: 1Evt: 1' }),
    ).toHaveLength(1)
  })

  it('exposes playable Event Cards for the current player', () => {
    const state = createInitialGameState({ playerCount: 1, aiPlayers: [] })
    state.players[0].eventCards = ['evt_21']
    const onPlayEventCard = vi.fn()

    render(
      <PlayerPanel
        players={state.players}
        currentPlayerIndex={0}
        canPlayEventCard={(cardId) => cardId === 'evt_21'}
        onPlayEventCard={onPlayEventCard}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Exp: 0Evt: 1' }))
    fireEvent.click(screen.getByRole('button', { name: 'Play Vines for Rope Bridge' }))

    expect(onPlayEventCard).toHaveBeenCalledWith('evt_21')
  })
})
