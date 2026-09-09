import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CardInventoryPopover } from '../CardInventoryPopover'

describe('CardInventoryPopover', () => {
  it('shows "No cards" when player has no cards', () => {
    render(<CardInventoryPopover experienceCardIds={[]} eventCardIds={[]} />)
    expect(screen.getByText('No cards')).toBeTruthy()
  })

  it('renders experience card names and movement values', () => {
    render(
      <CardInventoryPopover experienceCardIds={['exp_01']} eventCardIds={[]} />,
    )
    expect(screen.getByText('Jungle Path — Move 1')).toBeTruthy()
    expect(screen.getByText('Add +3 to battle or chase')).toBeTruthy()
  })

  it('renders event card names and descriptions', () => {
    render(
      <CardInventoryPopover experienceCardIds={[]} eventCardIds={['evt_01']} />,
    )
    expect(screen.getByText(/Experience Cards/)).toBeTruthy()
    expect(screen.getByText(/Event Cards/)).toBeTruthy()
  })

  it('renders reroll ability text for experience cards', () => {
    render(
      <CardInventoryPopover experienceCardIds={['exp_02']} eventCardIds={[]} />,
    )
    expect(screen.getByText('River Crossing — Move 1')).toBeTruthy()
    expect(screen.getByText('Reroll one die')).toBeTruthy()
  })

  it('plays an optional Event Card when its requirements are met', () => {
    const onPlayEventCard = vi.fn()
    render(
      <CardInventoryPopover
        experienceCardIds={[]}
        eventCardIds={['evt_21']}
        canPlayEventCard={() => true}
        onPlayEventCard={onPlayEventCard}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Play Vines for Rope Bridge' }))

    expect(onPlayEventCard).toHaveBeenCalledWith('evt_21')
  })

  it('disables optional Event Cards whose requirements are not met', () => {
    const onPlayEventCard = vi.fn()
    render(
      <CardInventoryPopover
        experienceCardIds={[]}
        eventCardIds={['evt_21']}
        canPlayEventCard={() => false}
        onPlayEventCard={onPlayEventCard}
      />,
    )

    const playButton = screen.getByRole('button', { name: 'Play Vines for Rope Bridge' })
    expect(playButton).toBeDisabled()
    fireEvent.click(playButton)
    expect(onPlayEventCard).not.toHaveBeenCalled()
  })
})
