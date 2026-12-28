import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { EventResolutionPanel } from '../EventResolutionPanel'
import { createInitialGameState, type GameState } from '../../engine/gameState'

function withPendingEvent(
  resolution: NonNullable<GameState['pendingEventResolution']>,
): GameState {
  const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
  state.turnPhase = 'resolveEvent'
  state.pendingEventResumePhase = 'endTurn'
  state.pendingEventResolution = resolution
  return state
}

describe('EventResolutionPanel', () => {
  it('keeps Lost! in the action bar and offers the only legal destination', () => {
    const state = withPendingEvent({
      kind: 'forcedExpeditionMovement', cardId: 'evt_30', playerIndex: 0, distance: 1, chooserIndex: 0, directionDie: 1,
    })
    state.solitaire = true
    const onResolve = vi.fn()
    render(<EventResolutionPanel gameState={state} onResolve={onResolve} />)
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Move to highlighted hex' }))
    expect(onResolve).toHaveBeenCalledWith({ type: 'resolveForcedExpeditionMovement', targetHex: 'pinnacle' })
  })

  it('lets the chooser pick the destination when several are legal', () => {
    const state = withPendingEvent({
      kind: 'forcedExpeditionMovement', cardId: 'evt_30', playerIndex: 0, distance: 3, chooserIndex: 1,
    })
    render(<EventResolutionPanel gameState={state} onResolve={() => {}} />)
    expect(screen.getByText(/Expedition 2, move Expedition 1/)).toBeInTheDocument()
    expect(screen.getByText('Choose a highlighted hex.')).toBeInTheDocument()
  })

  it('keeps ordinary events as a centred modal with card art', () => {
    const state = withPendingEvent({ kind: 'rescueIndianPrince', cardId: 'evt_22', playerIndex: 0 })
    render(<EventResolutionPanel gameState={state} onResolve={() => {}} />)

    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByRole('img')).toBeInTheDocument()
  })

  it('lets an Apemen ally with no Tool keep the rescue card', () => {
    const state = withPendingEvent({ kind: 'rescueIndianPrince', cardId: 'evt_22', playerIndex: 0 })
    state.players[0].allies = ['apemenAlly']
    state.players[0].tools = []
    const onResolve = vi.fn()
    render(<EventResolutionPanel gameState={state} onResolve={onResolve} />)

    fireEvent.click(screen.getByRole('button', { name: 'Keep the card for later' }))
    expect(onResolve).toHaveBeenCalledWith({ type: 'resolveRescueIndianPrince', choice: 'keepCard' })
  })
})

describe('EventResolutionPanel never asks the player for a roll or an outcome', () => {
  function assertNoRollPickers() {
    expect(screen.queryByText(/recorded battle outcome/i)).toBeNull()
    expect(screen.queryByRole('combobox', { name: /die roll/i })).toBeNull()
    for (const face of ['1', '2', '3', '4', '5', '6']) {
      expect(screen.queryByRole('button', { name: face })).toBeNull()
    }
  }

  it('rolls evt_33 in the engine', () => {
    const onResolve = vi.fn()
    render(<EventResolutionPanel
      gameState={withPendingEvent({ kind: 'randomLoseVP', cardId: 'evt_33', playerIndex: 0 })}
      onResolve={onResolve}
    />)
    assertNoRollPickers()
    fireEvent.click(screen.getByRole('button', { name: 'Roll the die' }))
    expect(onResolve).toHaveBeenCalledWith({ type: 'resolveRandomLoseVP' })
  })

  it('offers evt_10 as camp or a Creature Chart roll, then Indians or Apemen on a 10', () => {
    const onResolve = vi.fn()
    const state = withPendingEvent({ kind: 'choiceReturnToCampOrBattleCreature', cardId: 'evt_10', playerIndex: 0 })
    const { rerender } = render(<EventResolutionPanel gameState={state} onResolve={onResolve} />)
    assertNoRollPickers()
    expect(screen.queryByRole('button', { name: /battle pterodactyl/i })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Roll on the Creature Chart and fight' }))
    expect(onResolve).toHaveBeenLastCalledWith({ type: 'resolveChoiceReturnToCampOrBattleCreature', choice: 'battleCreature' })

    rerender(<EventResolutionPanel
      gameState={withPendingEvent({
        kind: 'choiceReturnToCampOrBattleCreature', cardId: 'evt_10', playerIndex: 0, awaitingIndiansOrApemen: true,
      })}
      onResolve={onResolve}
    />)
    fireEvent.click(screen.getByRole('button', { name: 'Battle the Apemen' }))
    expect(onResolve).toHaveBeenLastCalledWith({
      type: 'resolveChoiceReturnToCampOrBattleCreature', choice: 'chooseIndiansOrApemen', creatureId: 'apemen',
    })
  })

  it('lets evt_17 pick a side, a Rifle clip, and the Tool at risk', () => {
    const state = withPendingEvent({ kind: 'interveneInAllyBattle', cardId: 'evt_17', playerIndex: 0 })
    state.players[0].tools = ['camera', 'rifle']
    state.players[0].rifleAmmo = [3]
    const onResolve = vi.fn()
    render(<EventResolutionPanel gameState={state} onResolve={onResolve} />)
    assertNoRollPickers()

    fireEvent.change(screen.getByRole('combobox', { name: /tool lost/i }), { target: { value: 'rifle' } })
    fireEvent.click(screen.getByRole('button', { name: 'Fire a Rifle for the Apemen' }))
    expect(onResolve).toHaveBeenCalledWith({
      type: 'resolveInterveneInAllyBattle', side: 'apemen', rifleIndex: 0, lostToolId: 'rifle',
    })
    fireEvent.click(screen.getByRole('button', { name: 'Stay out of the battle' }))
    expect(onResolve).toHaveBeenLastCalledWith({ type: 'resolveInterveneInAllyBattle', side: 'none' })
  })

  it('names the rolled evt_26 attacker and offers the ways to help', () => {
    const state = withPendingEvent({
      kind: 'aidIndiansUnderAttack', cardId: 'evt_26', playerIndex: 0, attackerCreatureId: 'stegosaurus',
    })
    state.players[0].tools = ['rifle', 'gasBomb']
    state.players[0].rifleAmmo = [5]
    const onResolve = vi.fn()
    render(<EventResolutionPanel gameState={state} onResolve={onResolve} />)

    expect(screen.getByText('The Stegosaurus is attacking the Indians.')).toBeInTheDocument()
    assertNoRollPickers()
    fireEvent.click(screen.getByRole('button', { name: 'Use a Gas Bomb (automatic victory)' }))
    expect(onResolve).toHaveBeenCalledWith({ type: 'resolveAidIndiansUnderAttack', aid: 'gasBomb' })
  })

  it('offers evt_22 as a real Apemen battle without an Apemen alliance', () => {
    const onResolve = vi.fn()
    render(<EventResolutionPanel
      gameState={withPendingEvent({ kind: 'rescueIndianPrince', cardId: 'evt_22', playerIndex: 0 })}
      onResolve={onResolve}
    />)
    assertNoRollPickers()
    fireEvent.click(screen.getByRole('button', { name: 'Attack the Apemen' }))
    expect(onResolve).toHaveBeenCalledWith({ type: 'resolveRescueIndianPrince', choice: 'battleApemen' })
  })
})

describe('EventResolutionPanel combined markers', () => {
  it('offers a combined marker as one Tool', () => {
    const state = withPendingEvent({ kind: 'loseNonWeaponTool', cardId: 'evt_15', playerIndex: 0 })
    state.players[0].tools = ['hose', 'camera', 'protectiveClothing', 'rifle']
    const onResolve = vi.fn()
    render(<EventResolutionPanel gameState={state} onResolve={onResolve} />)

    expect(screen.getAllByRole('button', { name: /^Lose / }).map((button) => button.textContent))
      .toEqual(['Lose Hose & Protective Clothing', 'Lose Camera'])
    fireEvent.click(screen.getByRole('button', { name: 'Lose Hose & Protective Clothing' }))
    expect(onResolve).toHaveBeenCalledWith({ type: 'resolveLoseNonWeaponTool', toolId: 'hose' })
  })
})

describe('Tallest Tree (evt_31)', () => {
  it('shows only the chosen sites, and only once the choice is locked in', () => {
    const state = withPendingEvent({ kind: 'peekUnexploredSites', cardId: 'evt_31', playerIndex: 0 })
    const [first, second] = Object.keys(state.unexploredTileAssignments)
    state.unexploredTileAssignments[first] = 'landmark-apetown'
    state.unexploredTileAssignments[second] = 'hazard-pit'
    const onResolve = vi.fn()
    render(<EventResolutionPanel gameState={state} onResolve={onResolve} />)

    expect(screen.queryByText(/hex_/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Site 2' }))
    fireEvent.click(screen.getByRole('button', { name: 'Site 2' }))
    fireEvent.click(screen.getByRole('button', { name: 'Site 1' }))
    expect(screen.queryByText(/Apetown|Pit Trap/)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Look at 1 site' }))
    expect(screen.getByText('Site 1 · Apetown')).toBeInTheDocument()
    expect(screen.queryByText(/Pit Trap/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Site 1' })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(onResolve).toHaveBeenCalledWith({ type: 'resolvePeekUnexploredSites', hexIds: [first] })
  })
})
