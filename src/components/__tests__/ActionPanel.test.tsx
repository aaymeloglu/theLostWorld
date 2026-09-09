import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ActionPanel } from '../ActionPanel'

const requiredProps = {
  onRollDice: () => {},
  onResolveTrackAction: () => {},
  onEndTurn: () => {},
  diceRoll: null,
}

describe('ActionPanel combat entry actions', () => {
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
