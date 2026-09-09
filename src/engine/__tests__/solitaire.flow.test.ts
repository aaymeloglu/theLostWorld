import { describe, expect, it } from 'vitest'
import { createInitialGameState, type GameState } from '../gameState'
import { advanceTurn } from '../turnMachine'
import { calculateTrackMovement } from '../movement'
import { revealTile } from '../exploration'
import { MOVEMENT_TRACK } from '../board'

function makeSolitaire(): GameState {
  return createInitialGameState({
    playerCount: 1,
    aiPlayers: [],
    playerNames: ['Challenger'],
    solitaire: true,
  }, () => 0.5)
}

function moveAfterRoll(
  state: GameState,
  random: () => number = () => 0,
  solitaireCreatureChoice?: 'indians' | 'apemen',
): GameState {
  const dice = state.currentDiceRoll!
  const movement = calculateTrackMovement(state, state.currentPlayerIndex, dice[0] + dice[1])
  return advanceTurn(state, {
    type: 'moveOnTrack',
    targetSquare: movement.destination,
    solitaireCreatureChoice,
  }, random)
}

function revealAssignedTile(state: GameState, tileId: string): GameState {
  const hexId = Object.entries(state.unexploredTileAssignments)
    .find(([, assignedTileId]) => assignedTileId === tileId)?.[0]
  if (!hexId) throw new Error(`Initial game did not assign ${tileId}`)
  return revealTile(state, hexId)
}

describe('solitaire flow through advanceTurn', () => {
  it('moves the Creature Chart result after Movement Track movement and before its action', () => {
    let state = makeSolitaire()
    const originalHex = state.creaturePositions.dimetrodon

    state = advanceTurn(state, { type: 'rollDice', diceRoll: [1, 2] })
    state = moveAfterRoll(state, () => 0)

    expect(state.creaturePositions.dimetrodon).not.toBe(originalHex)
    expect(state.turnPhase).toBe('resolveTrackAction')
    expect(state.pendingCreatureAttack).toBeNull()
  })

  it('starts staged combat when the selected creature already shares the expedition hex', () => {
    let state = makeSolitaire()
    state.players[0].pawnHexId = 'wateringPlace'
    state.players[0].pawnInCamp = false
    state.creaturePositions.pterodactyl = 'wateringPlace'

    state = advanceTurn(state, { type: 'rollDice', diceRoll: [1, 1] })
    state = moveAfterRoll(state)

    expect(state.turnPhase).toBe('combat')
    expect(state.combatSubPhase).toBe('creatureRoll')
    expect(state.combatResumePhase).toBe('resolveTrackAction')
    expect(state.pendingCreatureAttack).toEqual({
      creatureId: 'pterodactyl',
      playerIndex: 0,
    })
  })

  it('requires the player to choose Indians or Apemen on an unforced roll of 10', () => {
    let state = makeSolitaire()
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [4, 6] })
    const movement = calculateTrackMovement(state, 0, 10)

    expect(() => advanceTurn(state, {
      type: 'moveOnTrack',
      targetSquare: movement.destination,
    })).toThrow(/choose whether the Indians or Apemen move/i)

    state = advanceTurn(state, {
      type: 'moveOnTrack',
      targetSquare: movement.destination,
      solitaireCreatureChoice: 'apemen',
    })
    expect(state.creaturePositions.apemen).toBe('wateringPlace')
  })

  it('uses the opposing group automatically when the expedition has an alliance', () => {
    let state = makeSolitaire()
    state.players[0].allies = ['indianAlly']
    state.players[0].allyUses.indianAlly = 3
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [4, 6] })
    state = moveAfterRoll(state)

    expect(state.creaturePositions.apemen).toBe('wateringPlace')
  })

  it('does not apply the normal Move-a-Creature square action a second time', () => {
    let state = makeSolitaire()
    state.players[0].pawnHexId = 'pinnacle'
    state.players[0].pawnInCamp = false
    state.creaturePositions.pterodactyl = 'wateringPlace'
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [1, 1] })
    state = moveAfterRoll(state, () => 0)

    const afterAutomaticMove = state.creaturePositions.pterodactyl
    expect(MOVEMENT_TRACK[state.players[0].movementTrackPosition].type).toBe('moveCreature')
    state = advanceTurn(state, { type: 'resolveTrackAction' })

    expect(state.creaturePositions.pterodactyl).toBe(afterAutomaticMove)
    expect(state.turnPhase).toBe('moveOnPlateau')
  })

  it('ends the game after the 40th recorded turn but not after a free extra turn', () => {
    let state = makeSolitaire()
    state.turnNumber = 40
    state.turnPhase = 'endTurn'
    state.extraTurn = 1

    state = advanceTurn(state, { type: 'endTurn' })
    expect(state.turnNumber).toBe(40)
    expect(state.gameOver).toBe(false)

    state.turnPhase = 'endTurn'
    state = advanceTurn(state, { type: 'endTurn' })
    expect(state.turnNumber).toBe(41)
    expect(state.gameOver).toBe(true)
    expect(state.gameOutcome).toBe('solitaireTurnLimitDefeat')
  })

  it('records an ordered lost turn against the solitaire clock', () => {
    let state = makeSolitaire()
    state.turnNumber = 39
    state.turnPhase = 'endTurn'
    state.players[0].lostTurn = true

    state = advanceTurn(state, { type: 'endTurn' })

    expect(state.turnNumber).toBe(41)
    expect(state.players[0].lostTurn).toBe(false)
    expect(state.gameOutcome).toBe('solitaireTurnLimitDefeat')
  })

  it('activates the volcano only after the Lava Pit is discovered, then an 11 destroys the plateau', () => {
    let state = revealAssignedTile(makeSolitaire(), 'landmark-lava-pit')
    const eventSquare = MOVEMENT_TRACK.find((square) => square.type === 'event')!
    state.players[0].movementTrackPosition = eventSquare.index
    state.players[0].pawnHexId = Object.entries(state.revealedHexes)
      .find(([, tileId]) => tileId === 'landmark-lava-pit')![0]
    state.players[0].pawnInCamp = false
    state.turnPhase = 'resolveTrackAction'
    state.eventDeck = ['evt_16', ...state.eventDeck.filter((cardId) => cardId !== 'evt_16')]

    state = advanceTurn(state, { type: 'resolveTrackAction' }, () => 0)
    expect(state.volcanoActive).toBe(true)

    state.turnPhase = 'rollDice'
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [5, 6] })
    expect(state.gameOver).toBe(true)
    expect(state.gameOutcome).toBe('solitaireVolcanoDefeat')
    expect(state.winnerId).toBeNull()
  })

  it('discards the Volcano Event without activating it before the Lava Pit is discovered', () => {
    let state = makeSolitaire()
    const eventSquare = MOVEMENT_TRACK.find((square) => square.type === 'event')!
    state.players[0].movementTrackPosition = eventSquare.index
    state.players[0].pawnHexId = 'pinnacle'
    state.players[0].pawnInCamp = false
    state.turnPhase = 'resolveTrackAction'
    state.eventDeck = ['evt_16', ...state.eventDeck.filter((cardId) => cardId !== 'evt_16')]

    state = advanceTurn(state, { type: 'resolveTrackAction' }, () => 0)

    expect(state.volcanoActive).toBe(false)
    expect(state.eventDiscard).toContain('evt_16')
  })

  it('kills a tool-less solitaire expedition when an Event orders a Tool loss', () => {
    let state = makeSolitaire()
    const eventSquare = MOVEMENT_TRACK.find((square) => square.type === 'event')!
    state.players[0].movementTrackPosition = eventSquare.index
    state.players[0].pawnHexId = 'pinnacle'
    state.players[0].pawnInCamp = false
    state.turnPhase = 'resolveTrackAction'
    state.eventDeck = ['evt_15', ...state.eventDeck.filter((cardId) => cardId !== 'evt_15')]

    state = advanceTurn(state, { type: 'resolveTrackAction' }, () => 0)
    expect(state.turnPhase).toBe('resolveEvent')
    state = advanceTurn(state, {
      type: 'resolveEvent',
      action: { type: 'resolveLoseNonWeaponTool', toolId: '' },
    })

    expect(state.gameOver).toBe(true)
    expect(state.gameOutcome).toBe('solitaireExpeditionKilled')
  })

  it('allows an under-25 escape after the volcano warning and records a tie', () => {
    const state = makeSolitaire()
    state.turnPhase = 'adventureEnd'
    state.volcanoActive = true
    state.players[0].pawnHexId = 'pinnacle'
    state.players[0].pawnInCamp = false
    state.players[0].victoryPoints = 24
    state.players[0].escapeItems = ['rope']
    state.players[0].currentAdventure = 'I'
    state.players[0].currentAdventureFrame = 14

    const result = advanceTurn(state, { type: 'endAdventure' })

    expect(result.gameOver).toBe(true)
    expect(result.gameOutcome).toBe('solitaireEscapeTie')
    expect(result.winnerId).toBeNull()
  })
})
