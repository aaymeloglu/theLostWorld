import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { GameSetup } from '../GameSetup'

describe('GameSetup', () => {
  it('enables the solitaire rules when one expedition is selected', () => {
    const onStart = vi.fn()
    render(<GameSetup onStart={onStart} onBack={() => {}} />)

    fireEvent.click(screen.getByRole('button', { name: '1' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start Expedition' }))

    expect(onStart).toHaveBeenCalledWith(expect.objectContaining({
      playerCount: 1,
      aiPlayers: [],
      solitaire: true,
    }))
  })
})
