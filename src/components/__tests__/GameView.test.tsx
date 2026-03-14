import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createInitialGameState } from '../../engine/gameState'
import { GameView } from '../GameView'

vi.mock('../../canvas/BoardCanvas', () => ({
  BoardCanvas: () => <div>Board</div>,
}))

vi.mock('../PlayerPanel', () => ({
  PlayerPanel: () => <div>Players</div>,
}))

vi.mock('../DiceDisplay', () => ({
  DiceDisplay: () => <div>Dice</div>,
}))

vi.mock('../GameLog', () => ({
  GameLog: () => <div>Log</div>,
}))

vi.mock('../ActionPanel', () => ({
  ActionPanel: () => <div>Actions</div>,
}))

vi.mock('../SaveLoadDialog', () => ({
  SaveLoadDialog: () => null,
}))

describe('GameView reveal banner', () => {
  const gameState = createInitialGameState({ playerCount: 2, aiPlayers: [] })

  it('renders a reveal banner when a reveal event is present', () => {
    render(
      <GameView
        gameState={gameState}
        validTrackMoves={[]}
        validHexMoves={[]}
        revealEvent={{
          id: 1,
          title: 'T-Rex Lair',
          description: 'Expedition discovers T-Rex Lair! Tyrannosaurus appears.',
        }}
        onRollDice={() => {}}
        onDispatch={() => {}}
      />,
    )

    expect(screen.getByText('T-Rex Lair')).toBeInTheDocument()
    expect(
      screen.getByText('Expedition discovers T-Rex Lair! Tyrannosaurus appears.'),
    ).toBeInTheDocument()
  })

  it('does not render a reveal banner without a reveal event', () => {
    render(
      <GameView
        gameState={gameState}
        validTrackMoves={[]}
        validHexMoves={[]}
        revealEvent={null}
        onRollDice={() => {}}
        onDispatch={() => {}}
      />,
    )

    expect(screen.queryByText('T-Rex Lair')).not.toBeInTheDocument()
  })
})
