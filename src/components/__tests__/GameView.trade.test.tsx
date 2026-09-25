import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createInitialGameState, type GameState } from '../../engine/gameState'
import { GameView } from '../GameView'

vi.mock('../../canvas/BoardCanvas', () => ({
  BoardCanvas: () => <div>Board</div>,
}))

vi.mock('../PlayerPanel', () => ({
  PlayerPanel: () => <div>Players</div>,
}))

vi.mock('../GameLog', () => ({
  GameLog: () => <div>Log</div>,
}))

const viewNoops = {
  validTrackMoves: [],
  validHexMoves: [],
  revealEvent: null,
  onRollDice: () => {},
  onRollAdventureDie: () => {},
  onRollCombatCreatureDie: () => {},
  onFightCombat: () => {},
  onFightExpeditionCombat: () => {},
  onContinueCombat: () => {},
  onRollChaseDice: () => {},
  onAutoResolveChase: () => {},
  chaseResult: null,
  onDismissChaseResult: () => {},
  onBackToMenu: () => {},
}

function endOfTurnWithRival(aiPlayers: number[] = []): GameState {
  const state = createInitialGameState({
    playerCount: 2,
    aiPlayers,
    playerNames: ['Alice', 'Bob'],
  })
  for (const player of state.players) {
    player.pawnHexId = 'marsh'
    player.pawnInCamp = false
  }
  state.players[0].victoryPoints = 2
  state.turnPhase = 'endTurn'
  return state
}

describe('GameView trading', () => {
  it('opens the trade dialog from the end-of-turn controls and dispatches the offer', () => {
    const onDispatch = vi.fn()
    render(<GameView gameState={endOfTurnWithRival()} onDispatch={onDispatch} {...viewNoops} />)

    fireEvent.click(screen.getByRole('button', { name: 'Trade with Bob' }))
    expect(screen.getByRole('dialog', { name: 'Trade with Bob' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'More: VP from Alice' }))
    fireEvent.click(screen.getByRole('button', { name: 'Propose Trade' }))

    expect(onDispatch).toHaveBeenCalledWith({
      type: 'proposeTrade',
      offer: {
        partnerIndex: 1,
        give: { toolIndices: [], escapeItems: [], victoryPoints: 1, experienceCardIds: [] },
        request: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardCount: 0 },
      },
    })
    expect(screen.queryByRole('dialog', { name: 'Trade with Bob' })).not.toBeInTheDocument()
  })

  it('shows the response panel to a human partner and dispatches the answer', () => {
    const state = endOfTurnWithRival()
    state.pendingTrade = {
      proposerIndex: 0,
      partnerIndex: 1,
      give: { toolIndices: [], escapeItems: [], victoryPoints: 1, experienceCardIds: [] },
      request: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardCount: 0 },
    }
    const onDispatch = vi.fn()
    render(<GameView gameState={state} onDispatch={onDispatch} {...viewNoops} />)

    expect(screen.queryByRole('button', { name: 'End Turn' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Accept Trade' }))
    expect(onDispatch).toHaveBeenCalledWith({ type: 'respondToTrade', accept: true, experienceCardIds: [] })
  })

  it('names the AI partner while it considers the offer', () => {
    const state = endOfTurnWithRival([1])
    state.pendingTrade = {
      proposerIndex: 0,
      partnerIndex: 1,
      give: { toolIndices: [], escapeItems: [], victoryPoints: 1, experienceCardIds: [] },
      request: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardCount: 0 },
    }
    render(<GameView gameState={state} onDispatch={() => {}} isAITurn aiThinking {...viewNoops} />)

    expect(screen.getByRole('status')).toHaveTextContent('Bob is thinking...')
    expect(screen.queryByRole('button', { name: 'Accept Trade' })).not.toBeInTheDocument()
  })
})
