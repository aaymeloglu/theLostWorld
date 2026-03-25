import { describe, it, expect } from 'vitest'
import { advanceTurn } from '../turnMachine'
import { createInitialGameState, type GameState } from '../gameState'
import { MOVEMENT_TRACK } from '../board'
import { getNeighbors } from '../hexMap'

/** Helper: create a minimal 2-player game state starting at rollDice. */
function twoPlayerState(): GameState {
  return createInitialGameState({ playerCount: 2, aiPlayers: [] })
}

/** Helper: create a 3-player game state. */
function threePlayerState(): GameState {
  return createInitialGameState({ playerCount: 3, aiPlayers: [] })
}

/** Helper: create a state ready to execute moveOnPlateau directly. */
function plateauState(): GameState {
  const state = twoPlayerState()
  state.turnPhase = 'moveOnPlateau'
  state.players[0].pawnInCamp = false
  state.players[0].pawnHexId = 'camp'
  return state
}

describe('advanceTurn', () => {
  // --- rollDice ---

  it('rollDice stores dice roll and advances to moveOnTrack', () => {
    const state = twoPlayerState()
    const next = advanceTurn(state, { type: 'rollDice', diceRoll: [3, 4] })
    expect(next.currentDiceRoll).toEqual([3, 4])
    expect(next.turnPhase).toBe('moveOnTrack')
  })

  // --- moveOnTrack ---

  it('moveOnTrack updates player position and advances to resolveTrackAction', () => {
    let state = twoPlayerState()
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [3, 4] })
    const next = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 7 })
    expect(next.players[0].movementTrackPosition).toBe(7)
    expect(next.turnPhase).toBe('resolveTrackAction')
  })

  // --- resolveTrackAction ---

  it('resolveTrackAction advances to moveOnPlateau', () => {
    let state = twoPlayerState()
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [3, 4] })
    state = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 7 })
    const next = advanceTurn(state, { type: 'resolveTrackAction' })
    expect(next.turnPhase).toBe('moveOnPlateau')
  })

  // --- moveOnPlateau ---

  it('moveOnPlateau updates pawn hex and advances to endTurn', () => {
    let state = twoPlayerState()
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [3, 4] })
    state = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 7 })
    state = advanceTurn(state, { type: 'resolveTrackAction' })
    const next = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'centralLake' })
    expect(next.players[0].pawnHexId).toBe('centralLake')
    expect(next.turnPhase).toBe('endTurn')
  })

  it('moveOnPlateau reveals and resolves an unexplored tile on entry', () => {
    const state = plateauState()
    state.unexploredTileAssignments = { hex_1_0: 'discovery-map' }
    state.revealedHexes = {}

    const next = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'hex_1_0' })

    expect(next.players[0].pawnHexId).toBe('hex_1_0')
    expect(next.players[0].escapeItems).toContain('lostMap')
    expect(next.unexploredTileAssignments.hex_1_0).toBeUndefined()
    expect(next.turnPhase).toBe('endTurn')
  })

  it('moveOnPlateau reapplies hazard effects when entering a revealed hazard', () => {
    const state = plateauState()
    state.revealedHexes = { hex_1_0: 'hazard-bamboo' }
    state.players[0].lostTurn = false

    const next = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'hex_1_0' })

    expect(next.players[0].pawnHexId).toBe('hex_1_0')
    expect(next.players[0].lostTurn).toBe(true)
    expect(next.turnPhase).toBe('endTurn')
  })

  it('moveOnPlateau clears the evt_24 water requirement after ending in a water hex', () => {
    const state = plateauState()
    state.players[0].mustEndTurnInWater = true

    const next = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'centralLake' })

    expect(next.players[0].mustEndTurnInWater).toBe(false)
    expect(next.players[0].pawnHexId).toBe('centralLake')
  })

  it('moveOnPlateau does not add reveal effects on a normal revealed hex', () => {
    const state = plateauState()
    state.revealedHexes = { hex_1_0: 'landmark-apatosaurus-swamp' }

    const next = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'hex_1_0' })

    expect(next.players[0].pawnHexId).toBe('hex_1_0')
    expect(next.players[0].victoryPoints).toBe(0)
    expect(next.gameLog).toEqual([])
    expect(next.turnPhase).toBe('endTurn')
  })

  // --- endTurn ---

  it('endTurn advances to next player and resets to rollDice', () => {
    let state = twoPlayerState()
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [3, 4] })
    state = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 7 })
    state = advanceTurn(state, { type: 'resolveTrackAction' })
    state = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'centralLake' })
    const next = advanceTurn(state, { type: 'endTurn' })
    expect(next.currentPlayerIndex).toBe(1)
    expect(next.turnPhase).toBe('rollDice')
    expect(next.currentDiceRoll).toBeNull()
  })

  it('endTurn keeps the same player when a shortcut granted an extra turn', () => {
    let state = plateauState()
    state.unexploredTileAssignments = { hex_1_0: 'discovery-shortcut' }

    state = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'hex_1_0' })
    const next = advanceTurn(state, { type: 'endTurn' })

    expect(next.currentPlayerIndex).toBe(0)
    expect(next.extraTurn).toBe(false)
    expect(next.turnPhase).toBe('rollDice')
    expect(next.currentDiceRoll).toBeNull()
  })

  // --- Full turn cycle ---

  it('full turn cycle: player 0 plays full turn, then player 1 rollDice', () => {
    let state = twoPlayerState()
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [2, 3] })
    state = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 5 })
    state = advanceTurn(state, { type: 'resolveTrackAction' })
    state = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'camp' })
    state = advanceTurn(state, { type: 'endTurn' })

    expect(state.currentPlayerIndex).toBe(1)
    expect(state.turnPhase).toBe('rollDice')
    expect(state.turnNumber).toBe(1) // still turn 1 until wrapping

    // Player 1 plays full turn
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [1, 2] })
    state = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 3 })
    state = advanceTurn(state, { type: 'resolveTrackAction' })
    state = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'camp' })
    state = advanceTurn(state, { type: 'endTurn' })

    expect(state.currentPlayerIndex).toBe(0)
    expect(state.turnPhase).toBe('rollDice')
    expect(state.turnNumber).toBe(2) // wrapped, now turn 2
  })

  // --- Player skip (lostTurn) ---

  it('skips player with lostTurn=true and clears the flag', () => {
    let state = threePlayerState()
    // Manually set player 1 to lostTurn
    state = structuredClone(state)
    state.players[1].lostTurn = true

    // Player 0 plays full turn
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [2, 3] })
    state = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 5 })
    state = advanceTurn(state, { type: 'resolveTrackAction' })
    state = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'camp' })
    state = advanceTurn(state, { type: 'endTurn' })

    // Should skip player 1 (lostTurn) and go to player 2
    expect(state.currentPlayerIndex).toBe(2)
    expect(state.turnPhase).toBe('rollDice')
    // Player 1's lostTurn should be cleared
    expect(state.players[1].lostTurn).toBe(false)
  })

  it('with 2 players, if player 1 has lostTurn, after player 0 ends → back to player 0', () => {
    let state = twoPlayerState()
    state = structuredClone(state)
    state.players[1].lostTurn = true

    // Player 0 plays full turn
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [2, 3] })
    state = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 5 })
    state = advanceTurn(state, { type: 'resolveTrackAction' })
    state = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'camp' })
    state = advanceTurn(state, { type: 'endTurn' })

    // Should skip player 1 and wrap back to player 0
    expect(state.currentPlayerIndex).toBe(0)
    expect(state.players[1].lostTurn).toBe(false)
    // Turn number should increment because we wrapped
    expect(state.turnNumber).toBe(2)
  })

  // --- Turn number increments when wrapping ---

  it('turn number increments when wrapping past all players', () => {
    let state = twoPlayerState()
    expect(state.turnNumber).toBe(1)

    // Player 0 full turn
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [1, 1] })
    state = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 2 })
    state = advanceTurn(state, { type: 'resolveTrackAction' })
    state = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'camp' })
    state = advanceTurn(state, { type: 'endTurn' })
    expect(state.turnNumber).toBe(1) // player 1 still needs to go

    // Player 1 full turn
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [1, 1] })
    state = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 2 })
    state = advanceTurn(state, { type: 'resolveTrackAction' })
    state = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'camp' })
    state = advanceTurn(state, { type: 'endTurn' })
    expect(state.turnNumber).toBe(2) // wrapped back to player 0
  })

  // --- Invalid action throws ---

  it('throws on invalid action for current phase', () => {
    const state = twoPlayerState() // phase is rollDice
    expect(() => advanceTurn(state, { type: 'moveOnTrack', targetSquare: 5 })).toThrow()
    expect(() => advanceTurn(state, { type: 'resolveTrackAction' })).toThrow()
    expect(() => advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'camp' })).toThrow()
    expect(() => advanceTurn(state, { type: 'endTurn' })).toThrow()
  })

  it('throws when rollDice is used outside rollDice phase', () => {
    let state = twoPlayerState()
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [3, 4] })
    // Now in moveOnTrack phase
    expect(() => advanceTurn(state, { type: 'rollDice', diceRoll: [1, 2] })).toThrow()
  })

  // --- State immutability ---

  it('never mutates the original state', () => {
    const state = twoPlayerState()
    const original = JSON.parse(JSON.stringify(state)) as GameState
    advanceTurn(state, { type: 'rollDice', diceRoll: [3, 4] })
    expect(state).toEqual(original)
  })

  it('original state unchanged after moveOnTrack', () => {
    let state = twoPlayerState()
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [3, 4] })
    const snapshot = JSON.parse(JSON.stringify(state)) as GameState
    advanceTurn(state, { type: 'moveOnTrack', targetSquare: 7 })
    expect(state).toEqual(snapshot)
  })

  // --- skipToAdventure ---

  it('skipToAdventure transitions to adventure phase when pawn is on landmark hex with adventure', () => {
    let state = twoPlayerState()
    // Place player on a landmark with an adventure star
    state = structuredClone(state)
    state.players[0].pawnHexId = 'centralLake'
    state.players[0].pawnInCamp = false

    const next = advanceTurn(state, { type: 'skipToAdventure' })
    expect(next.turnPhase).toBe('adventure')
    expect(next.players[0].currentAdventure).toBe('C')
    expect(next.players[0].currentAdventureFrame).toBe(0)
  })

  it('skipToAdventure throws when pawn is not on a landmark with adventure', () => {
    const state = twoPlayerState() // pawn is on 'camp', which has no adventure
    expect(() => advanceTurn(state, { type: 'skipToAdventure' })).toThrow()
  })

  it('rollAdventureDie advances the active adventure frame', () => {
    let state = twoPlayerState()
    state = structuredClone(state)
    state.players[0].pawnHexId = 'centralLake'
    state.players[0].pawnInCamp = false

    state = advanceTurn(state, { type: 'skipToAdventure' })
    const next = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 2 })

    expect(next.turnPhase).toBe('adventure')
    expect(next.players[0].currentAdventure).toBe('C')
    expect(next.players[0].currentAdventureFrame).toBe(2)
  })

  it('rollAdventureDie pauses at adventureComplete, then completeAdventure finalizes', () => {
    let state = twoPlayerState()
    state = structuredClone(state)
    state.players[0].pawnHexId = 'centralLake'
    state.players[0].pawnInCamp = false

    state = advanceTurn(state, { type: 'skipToAdventure' })
    state.players[0].currentAdventureFrame = 15

    const paused = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 2 })

    expect(paused.turnPhase).toBe('adventureComplete')
    expect(paused.players[0].currentAdventure).toBe('C')

    const next = advanceTurn(paused, { type: 'completeAdventure' })

    expect(next.turnPhase).toBe('endTurn')
    expect(next.players[0].currentAdventure).toBeNull()
    expect(next.players[0].currentAdventureFrame).toBe(0)
    expect(next.players[0].completedAdventures).toContain('C')
  })

  it('useAdventureExperienceCard advances by the card movement value and discards the card', () => {
    let state = twoPlayerState()
    state = structuredClone(state)
    state.players[0].pawnHexId = 'centralLake'
    state.players[0].pawnInCamp = false
    state.players[0].experienceCards = ['exp_05']

    state = advanceTurn(state, { type: 'skipToAdventure' })
    const next = advanceTurn(state, {
      type: 'useAdventureExperienceCard',
      cardId: 'exp_05',
    })

    expect(next.turnPhase).toBe('adventure')
    expect(next.players[0].currentAdventureFrame).toBe(2)
    expect(next.players[0].experienceCards).toEqual([])
    expect(next.experienceDiscard).toContain('exp_05')
  })

  // --- Pawn leaves camp ---

  it('pawnInCamp becomes false when pawn moves to a non-camp hex', () => {
    let state = twoPlayerState()
    expect(state.players[0].pawnInCamp).toBe(true)

    state = advanceTurn(state, { type: 'rollDice', diceRoll: [3, 4] })
    state = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 7 })
    state = advanceTurn(state, { type: 'resolveTrackAction' })
    state = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'centralLake' })
    expect(state.players[0].pawnInCamp).toBe(false)
    expect(state.players[0].pawnHexId).toBe('centralLake')
  })

  it('pawnInCamp stays true when pawn moves to camp', () => {
    let state = twoPlayerState()
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [3, 4] })
    state = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 7 })
    state = advanceTurn(state, { type: 'resolveTrackAction' })
    state = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'camp' })
    expect(state.players[0].pawnInCamp).toBe(true)
  })

  // --- resolveTrackAction with moveCreature choice ---

  it('resolveTrackAction forwards moveCreature choice and moves the creature', () => {
    const moveCreatureIndex = MOVEMENT_TRACK.findIndex((s) => s.type === 'moveCreature')
    let state = twoPlayerState()
    state = structuredClone(state)
    state.players[0].pawnInCamp = false
    state.players[0].pawnHexId = 'hex_1_0'
    state.turnPhase = 'resolveTrackAction'
    state.players[0].movementTrackPosition = moveCreatureIndex

    // elasmosaurus starts at centralLake
    const fromHex = state.creaturePositions['elasmosaurus']
    expect(fromHex).toBe('centralLake')
    const neighbors = getNeighbors(fromHex)
    const targetHex = neighbors[0]

    const next = advanceTurn(state, {
      type: 'resolveTrackAction',
      choice: {
        type: 'moveCreature',
        creatureId: 'elasmosaurus',
        targetHex,
      },
    })

    expect(next.creaturePositions['elasmosaurus']).toBe(targetHex)
    expect(next.turnPhase).toBe('moveOnPlateau')
  })

  it('resolveTrackAction without choice on moveCreature square does not move any creature', () => {
    const moveCreatureIndex = MOVEMENT_TRACK.findIndex((s) => s.type === 'moveCreature')
    let state = twoPlayerState()
    state = structuredClone(state)
    state.players[0].pawnInCamp = false
    state.players[0].pawnHexId = 'hex_1_0'
    state.turnPhase = 'resolveTrackAction'
    state.players[0].movementTrackPosition = moveCreatureIndex

    const originalPositions = { ...state.creaturePositions }

    const next = advanceTurn(state, { type: 'resolveTrackAction' })

    expect(next.creaturePositions).toEqual(originalPositions)
    expect(next.turnPhase).toBe('moveOnPlateau')
  })
})
