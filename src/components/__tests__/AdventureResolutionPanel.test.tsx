import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AdventureResolutionPanel } from '../AdventureResolutionPanel'
import { createInitialGameState, type GameState } from '../../engine/gameState'

function pending(resolution: NonNullable<GameState['pendingAdventureResolution']>): GameState {
  const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
  state.turnPhase = 'resolveAdventure'
  state.players[0].currentAdventure = resolution.adventureId
  state.players[0].currentAdventureFrame = resolution.frameNumber
  state.pendingAdventureResolution = resolution
  return state
}

describe('AdventureResolutionPanel', () => {
  it('offers "lose a round of ammo" per Rifle, or exiting', () => {
    const state = pending({ kind: 'loseAmmoOrExit', adventureId: 'C', frameNumber: 6, playerIndex: 0 })
    state.players[0].tools = ['rifle', 'rifle']
    state.players[0].rifleAmmo = [1, 4]
    const onResolve = vi.fn()
    render(<AdventureResolutionPanel gameState={state} onResolve={onResolve} />)

    fireEvent.click(screen.getByRole('button', { name: 'Lose 1 round from Rifle 2 (4 clips)' }))
    expect(onResolve).toHaveBeenLastCalledWith({ type: 'resolveAmmoOrExit', choice: 'loseAmmo', rifleIndex: 1 })
    fireEvent.click(screen.getByRole('button', { name: 'Exit Adventure' }))
    expect(onResolve).toHaveBeenLastCalledWith({ type: 'resolveAmmoOrExit', choice: 'exit' })
  })

  it('says a VP is lost instead when there is no ammunition', () => {
    const state = pending({ kind: 'loseAmmoOrExit', adventureId: 'C', frameNumber: 6, playerIndex: 0 })
    const onResolve = vi.fn()
    render(<AdventureResolutionPanel gameState={state} onResolve={onResolve} />)

    fireEvent.click(screen.getByRole('button', { name: 'No ammunition: lose 1 VP instead' }))
    expect(onResolve).toHaveBeenCalledWith({ type: 'resolveAmmoOrExit', choice: 'loseAmmo' })
  })

  it('offers each forward move', () => {
    const state = pending({ kind: 'chooseForwardMove', adventureId: 'B', frameNumber: 9, playerIndex: 0, options: [1, 2] })
    const onResolve = vi.fn()
    render(<AdventureResolutionPanel gameState={state} onResolve={onResolve} />)

    fireEvent.click(screen.getByRole('button', { name: 'Move forward 2 Frames' }))
    expect(onResolve).toHaveBeenCalledWith({ type: 'resolveForwardMove', frames: 2 })
    expect(screen.getByRole('button', { name: 'Move forward 1 Frame' })).toBeInTheDocument()
  })

  it('offers ammunition alongside Experience Cards at A6', () => {
    const state = pending({
      kind: 'loseAdventureItem', adventureId: 'A', frameNumber: 6, playerIndex: 0,
      itemTypes: ['ammo', 'experienceCard'], resumePhase: 'adventure',
    })
    state.players[0].tools = ['rifle']
    state.players[0].rifleAmmo = [3]
    state.players[0].experienceCards = ['exp_01']
    const onResolve = vi.fn()
    render(<AdventureResolutionPanel gameState={state} onResolve={onResolve} />)

    fireEvent.click(screen.getByRole('button', { name: 'Lose 1 round from your Rifle (3 clips)' }))
    expect(onResolve).toHaveBeenCalledWith({ type: 'resolveAdventureItemLoss', itemType: 'ammo', itemIndex: 0 })
    expect(screen.getByRole('button', { name: 'Lose Jungle Path' })).toBeInTheDocument()
  })
})
