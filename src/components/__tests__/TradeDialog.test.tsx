import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createInitialGameState, type GameState } from '../../engine/gameState'
import { TradeDialog } from '../TradeDialog'
import { TradeResponsePanel } from '../TradeResponsePanel'

function tradeState(): GameState {
  const state = createInitialGameState({
    playerCount: 2,
    aiPlayers: [],
    playerNames: ['Alice', 'Bob'],
  })
  for (const player of state.players) {
    player.pawnHexId = 'marsh'
    player.pawnInCamp = false
  }
  state.turnPhase = 'endTurn'
  state.players[0].tools = ['rifle', 'foodStores', 'flashlight']
  state.players[0].rifleAmmo = [3]
  state.players[0].experienceCards = ['exp_01']
  state.players[1].escapeItems = ['rope']
  state.players[1].experienceCards = ['exp_24', 'exp_05']
  state.players[1].victoryPoints = 2
  return state
}

describe('TradeDialog', () => {
  it('builds an offer from both sides and proposes it', () => {
    const onPropose = vi.fn()
    render(
      <TradeDialog gameState={tradeState()} partnerIndex={1} onPropose={onPropose} onClose={() => {}} />,
    )

    const propose = screen.getByRole('button', { name: 'Propose Trade' })
    expect(propose).toBeDisabled()
    expect(screen.getByText(/at least one item or VP/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Food Stores & Flashlight' }))
    fireEvent.click(screen.getByRole('button', { name: 'Rope' }))
    fireEvent.click(screen.getByRole('button', { name: 'More: Experience Cards from Bob (they choose)' }))
    fireEvent.click(screen.getByRole('button', { name: 'More: VP from Bob' }))

    expect(screen.getByRole('button', { name: 'Rifle (3 ammo)' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Food Stores & Flashlight' })).toHaveAttribute('aria-pressed', 'true')
    expect(propose).toBeEnabled()
    fireEvent.click(propose)

    expect(onPropose).toHaveBeenCalledWith({
      partnerIndex: 1,
      give: { toolIndices: [1], escapeItems: [], victoryPoints: 0, experienceCardIds: [] },
      request: { toolIndices: [], escapeItems: ['rope'], victoryPoints: 1, experienceCardCount: 1 },
    })
  })

  it('never shows the partner’s hidden Experience Cards', () => {
    render(
      <TradeDialog gameState={tradeState()} partnerIndex={1} onPropose={() => {}} onClose={() => {}} />,
    )
    expect(screen.getByRole('button', { name: 'Jungle Path (1)' })).toBeInTheDocument()
    expect(screen.queryByText(/Legendary Discovery|Swamp Traverse/)).not.toBeInTheDocument()
  })

  it('closes on Escape', () => {
    const onClose = vi.fn()
    render(
      <TradeDialog gameState={tradeState()} partnerIndex={1} onPropose={() => {}} onClose={onClose} />,
    )
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalled()
  })
})

describe('TradeResponsePanel', () => {
  function openTrade(): GameState {
    const state = tradeState()
    state.pendingTrade = {
      proposerIndex: 0,
      partnerIndex: 1,
      give: { toolIndices: [1], escapeItems: [], victoryPoints: 0, experienceCardIds: [] },
      request: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardCount: 1 },
    }
    return state
  }

  it('asks the partner to pick exactly the requested cards before accepting', () => {
    const onRespond = vi.fn()
    render(<TradeResponsePanel gameState={openTrade()} onRespond={onRespond} onWithdraw={() => {}} />)

    expect(screen.getByText('Alice gives Food Stores & Flashlight; Bob gives 1 Experience Card'))
      .toBeInTheDocument()
    const accept = screen.getByRole('button', { name: 'Accept Trade' })
    expect(accept).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Swamp Traverse (2)' }))
    expect(accept).toBeEnabled()
    fireEvent.click(accept)
    expect(onRespond).toHaveBeenCalledWith(true, ['exp_05'])
  })

  it('lets the partner decline and the proposer withdraw', () => {
    const onRespond = vi.fn()
    const onWithdraw = vi.fn()
    render(<TradeResponsePanel gameState={openTrade()} onRespond={onRespond} onWithdraw={onWithdraw} />)

    fireEvent.click(screen.getByRole('button', { name: 'Decline' }))
    expect(onRespond).toHaveBeenCalledWith(false)
    fireEvent.click(screen.getByRole('button', { name: 'Alice: Withdraw Offer' }))
    expect(onWithdraw).toHaveBeenCalled()
  })
})
