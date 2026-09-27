import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ToolLossPanel } from '../ToolLossPanel'
import { createInitialGameState } from '../../engine/gameState'

describe('ToolLossPanel', () => {
  it('offers each Tool once, a combined marker whole, and Rifles with their clips', () => {
    const player = createInitialGameState({ playerCount: 1, aiPlayers: [] }).players[0]
    player.tools = ['rifle', 'foodStores', 'flashlight', 'rifle']
    player.rifleAmmo = [1, 4]
    const onChoose = vi.fn()
    render(<ToolLossPanel player={player} source="Pit Trap" onChoose={onChoose} />)

    expect(screen.getByText('The Pit Trap: choose a Tool to lose.')).toBeInTheDocument()
    expect(screen.getAllByRole('button').map((button) => button.textContent))
      .toEqual(['Rifle (1 clip)', 'Food Stores & Flashlight', 'Rifle (4 clips)'])
    fireEvent.click(screen.getByRole('button', { name: 'Rifle (4 clips)' }))
    expect(onChoose).toHaveBeenCalledWith(3)
  })
})
