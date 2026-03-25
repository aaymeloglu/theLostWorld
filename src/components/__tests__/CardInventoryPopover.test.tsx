import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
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
    expect(screen.getByText('Add +3 to battle')).toBeTruthy()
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
})
