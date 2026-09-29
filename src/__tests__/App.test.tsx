import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../App'

beforeEach(() => {
  const items = new Map<string, string>()
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => { items.set(key, value) },
      removeItem: (key: string) => { items.delete(key) },
    },
  })
})

describe('Tool selection for several humans (V-36)', () => {
  it('gives the second human an empty picker, not the first one\'s picks', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'New Game' }))
    fireEvent.click(screen.getByRole('button', { name: '2' }))
    for (const toggle of screen.queryAllByRole('button', { name: 'AI' })) fireEvent.click(toggle)
    fireEvent.click(screen.getByRole('button', { name: 'Start Expedition' }))

    // First explorer takes two each of the first four Tools.
    for (const two of screen.getAllByRole('button', { name: '2' }).slice(0, 4)) fireEvent.click(two)
    expect(screen.getByText('8 / 8 tools')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))

    expect(screen.getByText('0 / 8 tools')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled()
  })
})
