import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../engine/saveLoad', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../engine/saveLoad')>()),
  isUsingMemoryStorage: () => true,
  loadAutoSave: () => null,
}))

const { MainMenu } = await import('../MainMenu')

describe('MainMenu', () => {
  it('warns that saves will not outlast the tab when site storage is blocked', () => {
    render(<MainMenu onNewGame={() => {}} onLoadGame={() => {}} hasExistingSave={false} />)

    expect(screen.getByRole('note')).toHaveTextContent(
      'Your browser is blocking site storage, so saved games will be lost when this tab closes.',
    )
  })
})
