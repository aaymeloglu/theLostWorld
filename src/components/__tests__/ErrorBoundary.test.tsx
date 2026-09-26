import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ErrorBoundary } from '../ErrorBoundary'

let shouldThrow = true

function Flaky() {
  if (shouldThrow) throw new Error('state exploded')
  return <p>Main menu</p>
}

describe('ErrorBoundary', () => {
  it('replaces a crashed app with recovery options instead of a blank page', () => {
    shouldThrow = true
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const onDiscardAutoSave = vi.fn()
    render(
      <ErrorBoundary onDiscardAutoSave={onDiscardAutoSave}>
        <Flaky />
      </ErrorBoundary>,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('state exploded')

    shouldThrow = false
    fireEvent.click(screen.getByRole('button', { name: 'Discard Auto-Save' }))

    expect(onDiscardAutoSave).toHaveBeenCalledOnce()
    expect(screen.getByText('Main menu')).toBeInTheDocument()
    error.mockRestore()
  })

  it('remounts the app when returning to the menu', () => {
    shouldThrow = true
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <ErrorBoundary onDiscardAutoSave={() => {}}>
        <Flaky />
      </ErrorBoundary>,
    )

    shouldThrow = false
    fireEvent.click(screen.getByRole('button', { name: 'Return to Main Menu' }))

    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByText('Main menu')).toBeInTheDocument()
    error.mockRestore()
  })
})
