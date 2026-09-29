import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ActionPanel } from '../ActionPanel'
import { createInitialGameState } from '../../engine/gameState'

const requiredProps = {
  onRollDice: () => {},
  onResolveTrackAction: () => {},
  onEndTurn: () => {},
  diceRoll: null,
}

describe('ActionPanel combat entry actions', () => {
  it('collects the solitaire Creature Chart choice for a roll of 10', () => {
    const onSolitaireCreatureChoice = vi.fn()
    render(
      <ActionPanel
        {...requiredProps}
        phase="moveOnTrack"
        diceRoll={[4, 6]}
        requiresSolitaireCreatureChoice
        onSolitaireCreatureChoice={onSolitaireCreatureChoice}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Move Apemen' }))
    expect(onSolitaireCreatureChoice).toHaveBeenCalledWith('apemen')
  })

  it('offers the Bamboo Brake Bow and Experience Card specials in creature combat', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    const player = state.players[0]
    player.craftedBattleBonus = { sourceCardId: 'evt_28', remainingUses: 2 }
    player.experienceCards = ['exp_01']
    const onFightCombat = vi.fn()

    render(
      <ActionPanel
        {...requiredProps}
        phase="combat"
        combatSubPhase="weaponSelect"
        combatCreatureDieRoll={3}
        pendingCreatureAttack={{ creatureId: 'pterodactyl', playerIndex: 0 }}
        currentPlayer={player}
        onFightCombat={onFightCombat}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Bamboo Brake Bow/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Roll 2 Dice' }))
    fireEvent.click(screen.getByRole('button', { name: /Jungle Path: add \+3/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Resolve Battle' }))

    expect(onFightCombat).toHaveBeenCalledWith(
      [{ type: 'craftedBow' }],
      { cardId: 'exp_01' },
      expect.any(Array),
    )
  })

  it('locks the declared weapons once the expedition dice are rolled', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    const player = state.players[0]
    player.tools = ['rifle', 'rifle']
    player.rifleAmmo = [5, 5]
    const onFightCombat = vi.fn()

    render(
      <ActionPanel
        {...requiredProps}
        phase="combat"
        combatSubPhase="weaponSelect"
        combatCreatureDieRoll={3}
        pendingCreatureAttack={{ creatureId: 'pterodactyl', playerIndex: 0 }}
        currentPlayer={player}
        onFightCombat={onFightCombat}
      />,
    )

    const rifles = screen.getAllByRole('button', { name: 'Rifle (5 clips)' })
    fireEvent.click(rifles[0])
    fireEvent.click(screen.getByRole('button', { name: 'Roll 2 Dice' }))

    expect(rifles[0]).toBeDisabled()
    expect(rifles[1]).toBeDisabled()
    fireEvent.click(rifles[1])
    fireEvent.click(screen.getByRole('button', { name: 'Resolve Battle' }))

    expect(onFightCombat).toHaveBeenCalledWith(
      [{ type: 'rifle', rifleIndex: 0 }],
      undefined,
      expect.arrayContaining([expect.any(Number), expect.any(Number)]),
    )
    expect(onFightCombat.mock.calls[0][2]).toHaveLength(2)
  })

  it('offers reroll Experience Cards with a choice of Movement die', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.players[0].experienceCards = ['exp_02']
    const onRollDice = vi.fn()

    render(
      <ActionPanel
        {...requiredProps}
        phase="rollDice"
        currentPlayer={state.players[0]}
        onRollDice={onRollDice}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Roll Dice' }))
    fireEvent.click(screen.getByRole('button', { name: /River Crossing: reroll die 2/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Use Roll' }))
    expect(onRollDice).toHaveBeenCalledWith(
      { cardId: 'exp_02', rerollDieIndex: 1 },
      expect.any(Array),
    )
  })

  it('offers expedition attacks alongside ending the turn', () => {
    const onDeclareExpeditionAttack = vi.fn()
    render(
      <ActionPanel
        {...requiredProps}
        phase="endTurn"
        expeditionAttackTargets={[{ playerIndex: 1, name: 'Bob' }]}
        onDeclareExpeditionAttack={onDeclareExpeditionAttack}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Attack Bob' }))
    expect(onDeclareExpeditionAttack).toHaveBeenCalledWith(1)
  })

  it('offers an attack without moving a selected creature', () => {
    const onMoveCreatureAttack = vi.fn()
    render(
      <ActionPanel
        {...requiredProps}
        phase="resolveTrackAction"
        isMoveCreature
        moveCreatureSelection={{ creatureId: 'pterodactyl', fromHex: 'indianCaves' }}
        moveCreatureAttackTargets={[{ playerId: 1, name: 'Bob' }]}
        onMoveCreatureAttack={onMoveCreatureAttack}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Attack Bob Without Moving' }))
    expect(onMoveCreatureAttack).toHaveBeenCalledWith(1, false)
  })

  it('offers a move-and-attack after choosing a creature destination', () => {
    const onMoveCreatureAttack = vi.fn()
    render(
      <ActionPanel
        {...requiredProps}
        phase="resolveTrackAction"
        isMoveCreature
        moveCreatureSelection={{
          creatureId: 'pterodactyl',
          fromHex: 'indianCaves',
          targetHex: 'hex_1_0',
        }}
        moveCreatureAttackTargets={[{ playerId: 1, name: 'Bob' }]}
        onMoveCreatureAttack={onMoveCreatureAttack}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Move & Attack Bob' }))
    expect(onMoveCreatureAttack).toHaveBeenCalledWith(1, true)
  })
})

describe('ActionPanel Climb a Tree', () => {
  it('lets the player decline to peek', () => {
    const onResolveTrackAction = vi.fn()
    render(
      <ActionPanel
        {...requiredProps}
        phase="resolveTrackAction"
        isClimbTree
        onResolveTrackAction={onResolveTrackAction}
      />,
    )

    expect(screen.getByText(/select an unexplored tile/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: "Don't Peek" }))
    expect(onResolveTrackAction).toHaveBeenCalledOnce()
  })

  it('offers a way on once every site has been explored', () => {
    const onResolveTrackAction = vi.fn()
    render(
      <ActionPanel
        {...requiredProps}
        phase="resolveTrackAction"
        isClimbTree
        climbTreeHasTargets={false}
        onResolveTrackAction={onResolveTrackAction}
      />,
    )

    expect(screen.getByText(/every site has been explored/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(onResolveTrackAction).toHaveBeenCalledOnce()
  })
})

describe('ActionPanel Primeval Struggle result', () => {
  it('shows a summoned Creature calling off the attack', () => {
    const onContinueCombat = vi.fn()
    render(
      <ActionPanel
        {...requiredProps}
        phase="combat"
        combatSubPhase="result"
        pendingCreatureAttack={{ creatureId: 'tyrannosaurus', playerIndex: 0 }}
        lastCombatResult={{
          outcome: 'draw',
          creatureStrength: 7,
          expeditionStrength: 0,
          summonedDefender: { creatureId: 'stegosaurus', strength: 11 },
        }}
        onContinueCombat={onContinueCombat}
      />,
    )

    expect(screen.getByText('Attack Called Off!')).toBeInTheDocument()
    expect(screen.getByText('Stegosaurus: 11')).toBeInTheDocument()
    expect(screen.getByText('Tyrannosaurus: 7')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(onContinueCombat).toHaveBeenCalledOnce()
  })
})

describe('ActionPanel Crevices Offer Refuge result', () => {
  it('shows an avoided attack instead of a 0-0 draw', () => {
    render(
      <ActionPanel
        {...requiredProps}
        phase="combat"
        combatSubPhase="result"
        pendingCreatureAttack={{ creatureId: 'tyrannosaurus', playerIndex: 0 }}
        lastCombatResult={{ outcome: 'draw', creatureStrength: 0, expeditionStrength: 0, avoided: true }}
        onContinueCombat={() => {}}
      />,
    )

    expect(screen.getByText('Attack Avoided!')).toBeInTheDocument()
    expect(screen.getByText('The Tyrannosaurus cannot reach you in the crevices.')).toBeInTheDocument()
    expect(screen.queryByText('Stand Your Ground!')).toBeNull()
  })
})

describe('ActionPanel Move a Creature', () => {
  it('can be skipped, since moving a Creature is optional', () => {
    const onResolveTrackAction = vi.fn()
    render(<ActionPanel {...requiredProps} phase="resolveTrackAction" isMoveCreature onResolveTrackAction={onResolveTrackAction} />)

    fireEvent.click(screen.getByRole('button', { name: "Don't Move a Creature" }))
    expect(onResolveTrackAction).toHaveBeenCalledOnce()
  })

  it('asks which Creature to move when several share a hex', () => {
    const onChooseCreature = vi.fn()
    render(
      <ActionPanel
        {...requiredProps}
        phase="resolveTrackAction"
        isMoveCreature
        moveCreatureChoices={['ankylosaurus', 'stegosaurus']}
        onChooseCreature={onChooseCreature}
      />,
    )

    expect(screen.getByText('Which creature?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Stegosaurus' }))
    expect(onChooseCreature).toHaveBeenCalledWith('stegosaurus')
  })
})

describe('ActionPanel Allies in the Central Lake', () => {
  it('does not offer the Apemen Allies there (§16.2)', () => {
    const player = createInitialGameState({ playerCount: 2, aiPlayers: [] }).players[0]
    player.pawnHexId = 'centralLake'
    player.allies = ['apemenAlly', 'indianAlly']
    player.allyUses = { indianAlly: 3, apemenAlly: 3 }
    render(
      <ActionPanel
        {...requiredProps}
        phase="combat"
        combatSubPhase="weaponSelect"
        combatCreatureDieRoll={1}
        pendingCreatureAttack={{ creatureId: 'elasmosaurus', playerIndex: 0 }}
        currentPlayer={player}
        onFightCombat={() => {}}
      />,
    )

    expect(screen.queryByRole('button', { name: /apemenAlly/ })).toBeNull()
    expect(screen.getByRole('button', { name: /indianAlly/ })).toBeInTheDocument()
  })
})
