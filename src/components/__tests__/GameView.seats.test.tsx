import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { ComponentProps } from 'react'
import { createInitialGameState, type GameState } from '../../engine/gameState'
import { GameView } from '../GameView'

vi.mock('../../canvas/BoardCanvas', () => ({ BoardCanvas: () => <div>Board</div> }))
vi.mock('../DiceDisplay', () => ({ DiceDisplay: () => <div>Dice</div> }))
vi.mock('../GameLog', () => ({ GameLog: () => <div>Log</div> }))

function renderView(gameState: GameState, props: Partial<ComponentProps<typeof GameView>> = {}) {
  return render(
    <GameView
      gameState={gameState}
      validTrackMoves={[]}
      validHexMoves={[]}
      revealEvent={null}
      onRollDice={() => {}}
      onRollAdventureDie={() => {}}
      onRollCombatCreatureDie={() => {}}
      onFightCombat={() => {}}
      onFightExpeditionCombat={() => {}}
      onContinueCombat={() => {}}
      onRollChaseDice={() => {}}
      onAutoResolveChase={() => {}}
      chaseResult={null}
      onDismissChaseResult={() => {}}
      onDispatch={() => {}}
      onBackToMenu={() => {}}
      {...props}
    />,
  )
}

/** Human "Ann" in seat 0, computer "Bot" in seat 1, and it is Bot's turn. */
function botTurn(): GameState {
  const state = createInitialGameState({ playerCount: 2, aiPlayers: [1], playerNames: ['Ann', 'Bot'] })
  state.currentPlayerIndex = 1
  state.players[0].eventCards = ['evt_06']
  state.players[1].eventCards = ['evt_25']
  state.players[1].experienceCards = ['exp_01']
  return state
}

describe('GameView during a computer seat\'s decision (V-11)', () => {
  it('shows the human expedition, not the computer\'s, and offers no card plays', () => {
    renderView(botTurn(), { isAITurn: true })

    expect(screen.getByRole('heading', { level: 3, name: 'Ann' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Exp: 0/ }))
    expect(screen.queryByRole('button', { name: /^Play / })).toBeNull()
    expect(screen.queryByText('Crevices Offer Refuge')).toBeNull()
  })

  it('keeps an all-computer game\'s hands closed', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [0, 1], playerNames: ['Bot A', 'Bot B'] })
    state.players[0].experienceCards = ['exp_01']
    renderView(state, { isAITurn: true })

    expect(screen.getByRole('heading', { level: 3, name: 'Bot A' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Exp: 1/ })).toBeNull()
  })

  it('does not show the computer\'s Event or Adventure choices', () => {
    const withEvent = botTurn()
    withEvent.turnPhase = 'resolveEvent'
    withEvent.pendingEventResumePhase = 'endTurn'
    withEvent.pendingEventResolution = { kind: 'randomLoseVP', cardId: 'evt_33', playerIndex: 1 }
    const { unmount } = renderView(withEvent, { isAITurn: true })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('Bot is playing...')
    unmount()

    const withAdventureChoice = botTurn()
    withAdventureChoice.turnPhase = 'resolveAdventure'
    withAdventureChoice.players[1].currentAdventure = 'G'
    withAdventureChoice.players[1].currentAdventureFrame = 3
    withAdventureChoice.pendingAdventureResolution = {
      kind: 'loseAdventureItem',
      adventureId: 'G',
      frameNumber: 3,
      playerIndex: 1,
      itemTypes: ['tool'],
      resumePhase: 'adventure',
    }
    renderView(withAdventureChoice, { isAITurn: true })
    expect(screen.queryByRole('dialog', { name: 'Choose how to proceed' })).toBeNull()
  })

  it('shows status instead of the computer\'s controls in expedition combat', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [1], playerNames: ['Ann', 'Bot'] })
    state.turnPhase = 'combat'
    state.pendingExpeditionCombat = {
      attackerIndex: 0,
      defenderIndex: 1,
      subPhase: 'defenderWeapons',
      attackerWeapons: [],
      result: null,
    }
    renderView(state, { isAITurn: true })

    expect(screen.getByText('Bot is choosing weapons...')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Roll|Resolve/ })).toBeNull()
  })

  it('does not offer the computer\'s Adventure, and names whose it is', () => {
    const state = botTurn()
    state.players[1].pawnHexId = 'centralLake'
    state.players[1].pawnInCamp = false
    renderView(state, { isAITurn: true })

    expect(screen.getByText("Bot's expedition is poised to enter Central Lake.")).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Have Adventure' })).toBeNull()
  })

  it('shows the computer\'s Adventure frame without its controls', () => {
    const state = botTurn()
    state.turnPhase = 'adventure'
    state.players[1].pawnHexId = 'centralLake'
    state.players[1].pawnInCamp = false
    state.players[1].currentAdventure = 'D'
    state.players[1].currentAdventureFrame = 2
    renderView(state, { isAITurn: true })

    const panel = screen.getByText('Frame 2').closest('section')!
    expect(within(panel).queryByText('Landmark Ready')).toBeNull()
    expect(within(panel).queryByRole('button', { name: /Roll|Have Adventure/ })).toBeNull()
  })
})

describe('GameView movement roll (V-13)', () => {
  it('withdraws Have Adventure once the movement dice are showing', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.players[0].pawnHexId = 'centralLake'
    state.players[0].pawnInCamp = false
    state.players[0].experienceCards = ['exp_02']
    const onRollDice = vi.fn()
    renderView(state, { onRollDice })

    expect(screen.getByRole('button', { name: 'Have Adventure' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Roll Dice' }))
    expect(screen.getByText(/^Rolled: \d \+ \d$/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Have Adventure' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Use Roll' }))
    expect(onRollDice).toHaveBeenCalledOnce()
  })
})

describe('Automatic movement', () => {
  it.each([
    { cards: [], blocked: false },
    { cards: ['exp_01'], blocked: false },
    { cards: ['exp_02'], blocked: true },
  ])('uses the dice immediately without a legal reroll (%o)', ({ cards, blocked }) => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.players[0].experienceCards = cards
    state.players[0].cannotPlayTrackExperienceCards = blocked
    const onRollDice = vi.fn()
    renderView(state, { onRollDice })
    fireEvent.click(screen.getByRole('button', { name: 'Roll Dice' }))
    expect(onRollDice).toHaveBeenCalledOnce()
    expect(screen.queryByText('Use Roll')).toBeNull()
    expect(screen.queryByText(/^Phase:/)).toBeNull()
  })

  it.each(['event', 'solitaire', 'computer'])('waits for a %s decision', (choice) => {
    vi.useFakeTimers()
    try {
      const state = createInitialGameState({
        playerCount: choice === 'solitaire' ? 1 : 2,
        solitaire: choice === 'solitaire',
        aiPlayers: [],
      })
      state.turnPhase = 'moveOnTrack'
      state.currentDiceRoll = [4, 6]
      if (choice === 'event') {
        state.players[0].pawnHexId = 'marsh'
        state.players[0].tools = ['hose']
        state.players[0].eventCards = ['evt_12']
      }
      const onDispatch = vi.fn()
      renderView(state, { onDispatch, validTrackMoves: [8], isAITurn: choice === 'computer' })
      vi.advanceTimersByTime(2000)
      expect(onDispatch).not.toHaveBeenCalled()
      if (choice === 'solitaire') {
        fireEvent.click(screen.getByRole('button', { name: 'Move Apemen' }))
        expect(onDispatch).toHaveBeenCalledWith({
          type: 'moveOnTrack', targetSquare: 8, solitaireCreatureChoice: 'apemen',
        })
      }
    } finally {
      vi.useRealTimers()
    }
  })
})
