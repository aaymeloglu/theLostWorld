import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { EventResolutionPanel } from '../EventResolutionPanel'
import { createInitialGameState, type GameState } from '../../engine/gameState'
import styles from '../EventResolutionPanel.module.css'

function withPendingEvent(
  resolution: NonNullable<GameState['pendingEventResolution']>,
): GameState {
  const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
  state.turnPhase = 'resolveEvent'
  state.pendingEventResumePhase = 'endTurn'
  state.pendingEventResolution = resolution
  return state
}

describe('EventResolutionPanel', () => {
  it('docks the Lost! panel beside the board so hexes stay clickable', () => {
    const state = withPendingEvent({ kind: 'forcedExpeditionMovement', cardId: 'evt_30', playerIndex: 0 })
    render(<EventResolutionPanel gameState={state} onResolve={() => {}} />)

    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveClass(styles.boardTargetBackdrop)
    expect(dialog).not.toHaveAttribute('aria-modal', 'true')
    expect(dialog.querySelector('section')).toHaveClass(styles.dockedPanel)
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.getByText(/select the expedition's destination/i)).toBeInTheDocument()
  })

  it('keeps ordinary events as a centred modal with card art', () => {
    const state = withPendingEvent({ kind: 'rescueIndianPrince', cardId: 'evt_22', playerIndex: 0 })
    render(<EventResolutionPanel gameState={state} onResolve={() => {}} />)

    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByRole('img')).toBeInTheDocument()
  })

  it('lets an Apemen ally with no Tool keep the rescue card', () => {
    const state = withPendingEvent({ kind: 'rescueIndianPrince', cardId: 'evt_22', playerIndex: 0 })
    state.players[0].allies = ['apemenAlly']
    state.players[0].tools = []
    const onResolve = vi.fn()
    render(<EventResolutionPanel gameState={state} onResolve={onResolve} />)

    fireEvent.click(screen.getByRole('button', { name: 'Keep the card for later' }))
    expect(onResolve).toHaveBeenCalledWith({ type: 'resolveRescueIndianPrince', outcome: 'lose' })
  })
})
