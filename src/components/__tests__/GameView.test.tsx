import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createInitialGameState } from '../../engine/gameState'
import { GameView } from '../GameView'

vi.mock('../../canvas/BoardCanvas', () => ({
  BoardCanvas: () => <div>Board</div>,
}))

vi.mock('../PlayerPanel', () => ({
  PlayerPanel: () => <div>Players</div>,
}))

vi.mock('../DiceDisplay', () => ({
  DiceDisplay: () => <div>Dice</div>,
}))

vi.mock('../GameLog', () => ({
  GameLog: () => <div>Log</div>,
}))

vi.mock('../ActionPanel', () => ({
  ActionPanel: () => <div>Actions</div>,
}))

vi.mock('../SaveLoadDialog', () => ({
  SaveLoadDialog: ({ mode }: { mode: string }) => <div>Save dialog: {mode}</div>,
}))

const combatNoops = {
  onRollCombatCreatureDie: () => {},
  onFightCombat: () => {},
  onFightExpeditionCombat: () => {},
  onContinueCombat: () => {},
  onRollChaseDice: () => {},
  onAutoResolveChase: () => {},
  chaseResult: null,
  onDismissChaseResult: () => {},
  onBackToMenu: () => {},
}

describe('GameView reveal banner', () => {
  const gameState = createInitialGameState({ playerCount: 2, aiPlayers: [] })

  it('renders a reveal banner when a reveal event is present', () => {
    render(
      <GameView
        gameState={gameState}
        validTrackMoves={[]}
        validHexMoves={[]}
        revealEvent={{
          id: 1,
          title: 'T-Rex Lair',
          description: 'Expedition discovers T-Rex Lair! Tyrannosaurus appears.',
        }}
        onRollDice={() => {}}
        onRollAdventureDie={() => {}}
        onDispatch={() => {}}
        {...combatNoops}
      />,
    )

    expect(screen.getByText('T-Rex Lair')).toBeInTheDocument()
    expect(
      screen.getByText('Expedition discovers T-Rex Lair! Tyrannosaurus appears.'),
    ).toBeInTheDocument()
  })

  it('does not render a reveal banner without a reveal event', () => {
    render(
      <GameView
        gameState={gameState}
        validTrackMoves={[]}
        validHexMoves={[]}
        revealEvent={null}
        onRollDice={() => {}}
        onRollAdventureDie={() => {}}
        onDispatch={() => {}}
        {...combatNoops}
      />,
    )

    expect(screen.queryByText('T-Rex Lair')).not.toBeInTheDocument()
  })

  it('opens both save and load dialogs from the in-game top bar', () => {
    render(
      <GameView
        gameState={gameState}
        validTrackMoves={[]}
        validHexMoves={[]}
        revealEvent={null}
        onRollDice={() => {}}
        onRollAdventureDie={() => {}}
        onDispatch={() => {}}
        {...combatNoops}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Load Game' }))
    expect(screen.getByText('Save dialog: load')).toBeInTheDocument()
  })

  it('shows an adventure entry panel when the current player can start one', () => {
    const adventureState = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    adventureState.players[0].pawnHexId = 'centralLake'
    adventureState.players[0].pawnInCamp = false

    render(
      <GameView
        gameState={adventureState}
        validTrackMoves={[]}
        validHexMoves={[]}
        revealEvent={null}
        onRollDice={() => {}}
        onRollAdventureDie={() => {}}
        onDispatch={() => {}}
        {...combatNoops}
      />,
    )

    expect(screen.getByText('Central Lake')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Have Adventure' })).toBeInTheDocument()
  })

  it('renders the active adventure panel with frame controls', () => {
    const adventureState = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    adventureState.turnPhase = 'adventure'
    adventureState.players[0].pawnHexId = 'centralLake'
    adventureState.players[0].pawnInCamp = false
    adventureState.players[0].currentAdventure = 'C'
    adventureState.players[0].currentAdventureFrame = 3
    adventureState.players[0].experienceCards = ['exp_21']

    render(
      <GameView
        gameState={adventureState}
        validTrackMoves={[]}
        validHexMoves={[]}
        revealEvent={null}
        onRollDice={() => {}}
        onRollAdventureDie={() => {}}
        onDispatch={() => {}}
        {...combatNoops}
      />,
    )

    expect(screen.getByText('Adventure C')).toBeInTheDocument()
    expect(screen.getByText('Frame 3')).toBeInTheDocument()
    expect(
      screen.getByText('Overturned by a Tylosaurus! Lose Canoe; exit Adventure.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Roll Adventure Die' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Canyon Crossing (5)' }),
    ).toBeInTheDocument()
  })

  it('keeps the current adventure frame visible during in-adventure combat', () => {
    const adventureState = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    adventureState.turnPhase = 'combat'
    adventureState.players[0].pawnHexId = 'centralLake'
    adventureState.players[0].pawnInCamp = false
    adventureState.players[0].currentAdventure = 'C'
    adventureState.players[0].currentAdventureFrame = 3

    render(
      <GameView
        gameState={adventureState}
        validTrackMoves={[]}
        validHexMoves={[]}
        revealEvent={null}
        onRollDice={() => {}}
        onRollAdventureDie={() => {}}
        onDispatch={() => {}}
        {...combatNoops}
      />,
    )

    expect(screen.getByText('Adventure C')).toBeInTheDocument()
    expect(screen.getByText('Frame 3')).toBeInTheDocument()
    expect(
      screen.getByText('Overturned by a Tylosaurus! Lose Canoe; exit Adventure.'),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Roll Adventure Die' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Have Adventure' }),
    ).not.toBeInTheDocument()
  })

  it('requires an Experience Card in the Adventure controls when the frame orders it', () => {
    const adventureState = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    adventureState.turnPhase = 'adventure'
    adventureState.players[0].pawnHexId = 'landmark-apatosaurus-swamp'
    adventureState.players[0].pawnInCamp = false
    adventureState.players[0].currentAdventure = 'A'
    adventureState.players[0].currentAdventureFrame = 3
    adventureState.players[0].adventureMoveRequirement = 'experienceCard'
    adventureState.players[0].experienceCards = ['exp_05']

    render(
      <GameView
        gameState={adventureState}
        validTrackMoves={[]}
        validHexMoves={[]}
        revealEvent={null}
        onRollDice={() => {}}
        onRollAdventureDie={() => {}}
        onDispatch={() => {}}
        {...combatNoops}
      />,
    )

    expect(screen.getByRole('status')).toHaveTextContent(
      'You must play an Experience Card for your next move.',
    )
    expect(screen.queryByRole('button', { name: 'Roll Adventure Die' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Swamp Traverse (2)' })).toBeInTheDocument()
  })

  it('surfaces an Adventure item choice and dispatches the selected loss', () => {
    const onDispatch = vi.fn()
    const adventureState = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    adventureState.turnPhase = 'resolveAdventure'
    adventureState.players[0].pawnHexId = 'landmark-lava-pit'
    adventureState.players[0].pawnInCamp = false
    adventureState.players[0].currentAdventure = 'G'
    adventureState.players[0].currentAdventureFrame = 3
    adventureState.players[0].tools = ['camera']
    adventureState.pendingAdventureResolution = {
      kind: 'loseAdventureItem',
      adventureId: 'G',
      frameNumber: 3,
      playerIndex: 0,
      itemTypes: ['tool', 'experienceCard'],
      resumePhase: 'adventure',
    }

    render(
      <GameView
        gameState={adventureState}
        validTrackMoves={[]}
        validHexMoves={[]}
        revealEvent={null}
        onRollDice={() => {}}
        onRollAdventureDie={() => {}}
        onDispatch={onDispatch}
        {...combatNoops}
      />,
    )

    expect(screen.getByRole('dialog', { name: 'Choose how to proceed' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Lose Camera' }))
    expect(onDispatch).toHaveBeenCalledWith({
      type: 'resolveAdventureChoice',
      action: {
        type: 'resolveAdventureItemLoss',
        itemType: 'tool',
        itemId: 'camera',
        itemIndex: 0,
      },
    })
  })

  it('renders only the final scores and menu control after the game is won', () => {
    const onBackToMenu = vi.fn()
    const finishedState = createInitialGameState({
      playerCount: 2,
      aiPlayers: [],
      playerNames: ['Alice', 'Bob'],
    })
    finishedState.players[0].victoryPoints = 27
    finishedState.players[1].victoryPoints = 18
    finishedState.gameOver = true
    finishedState.winnerId = 0

    render(
      <GameView
        gameState={finishedState}
        validTrackMoves={[]}
        validHexMoves={[]}
        revealEvent={null}
        onRollDice={() => {}}
        onRollAdventureDie={() => {}}
        onDispatch={() => {}}
        {...combatNoops}
        onBackToMenu={onBackToMenu}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Alice escaped the Lost World!' })).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Final scores' })).toBeInTheDocument()
    expect(screen.getByText('27')).toBeInTheDocument()
    expect(screen.queryByText('Board')).not.toBeInTheDocument()
    expect(screen.queryByText('Actions')).not.toBeInTheDocument()

    screen.getByRole('button', { name: 'Back to Main Menu' }).click()
    expect(onBackToMenu).toHaveBeenCalledOnce()
  })

  it.each([
    ['solitaireEscapeTie', 'Alice escaped with their life!', /ends in a tie/i],
    ['solitaireVolcanoDefeat', 'The Lost World has been destroyed!', /volcano erupts/i],
    ['solitaireExpeditionKilled', "Alice's expedition has been killed.", /no Tool available/i],
    ['solitaireTurnLimitDefeat', 'The 40-turn limit has elapsed.', /time ran out/i],
  ] as const)('renders the %s solitaire result', (gameOutcome, heading, summary) => {
    const finishedState = createInitialGameState({
      playerCount: 1,
      aiPlayers: [],
      playerNames: ['Alice'],
      solitaire: true,
    })
    finishedState.gameOver = true
    finishedState.gameOutcome = gameOutcome

    render(
      <GameView
        gameState={finishedState}
        validTrackMoves={[]}
        validHexMoves={[]}
        revealEvent={null}
        onRollDice={() => {}}
        onRollAdventureDie={() => {}}
        onDispatch={() => {}}
        {...combatNoops}
      />,
    )

    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument()
    expect(screen.getByText(summary)).toBeInTheDocument()
  })

  it('surfaces a pending Event Card and dispatches its chosen resolution', () => {
    const onDispatch = vi.fn()
    const pendingState = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    pendingState.turnPhase = 'resolveEvent'
    pendingState.pendingEventResumePhase = 'moveOnPlateau'
    pendingState.pendingEventResolution = {
      kind: 'choiceLoseExperienceOrReturnToCamp',
      cardId: 'evt_04',
      playerIndex: 0,
    }
    pendingState.eventDiscard.push('evt_04')

    render(
      <GameView
        gameState={pendingState}
        validTrackMoves={[]}
        validHexMoves={[]}
        revealEvent={null}
        onRollDice={() => {}}
        onRollAdventureDie={() => {}}
        onDispatch={onDispatch}
        {...combatNoops}
      />,
    )

    expect(screen.getByRole('dialog', { name: 'Malaria' })).toBeInTheDocument()
    expect(screen.getByText(/Suffer a bout of malaria/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Return to Camp and lose a turn' }))
    expect(onDispatch).toHaveBeenCalledWith({
      type: 'resolveEvent',
      action: {
        type: 'resolveChoiceLoseExperienceOrReturnToCamp',
        choice: 'returnToCamp',
      },
    })
  })
})
