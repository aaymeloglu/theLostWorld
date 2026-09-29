import { describe, it, expect } from 'vitest'
import { advanceTurn } from '../turnMachine'
import { createInitialGameState, type GameState } from '../gameState'
import { MOVEMENT_TRACK } from '../board'
import { getNeighbors, getHexesByLandmarkId } from '../hexMap'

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

  it('uses a reroll Experience Card on one Movement die', () => {
    const state = twoPlayerState()
    state.players[0].experienceCards = ['exp_02']

    const next = advanceTurn(state, {
      type: 'rollDice',
      diceRoll: [1, 2],
      experienceSpecial: {
        cardId: 'exp_02',
        rerollDieIndex: 0,
        replacementRoll: 6,
      },
    })

    expect(next.currentDiceRoll).toEqual([6, 2])
    expect(next.players[0].experienceCards).not.toContain('exp_02')
    expect(next.experienceDiscard).toContain('exp_02')
  })

  it('ends a captured expedition turn after a failed escape roll', () => {
    const state = twoPlayerState()
    state.players[0].capturedByApemen = true

    const next = advanceTurn(state, { type: 'rollDice', diceRoll: [1, 2] })

    expect(next.players[0].capturedByApemen).toBe(true)
    expect(next.turnPhase).toBe('endTurn')
  })

  it('releases every captured expedition on a movement roll of 7 or doubles', () => {
    const state = twoPlayerState()
    state.players[0].capturedByApemen = true
    state.players[1].capturedByApemen = true

    const next = advanceTurn(state, { type: 'rollDice', diceRoll: [3, 4] })

    expect(next.players.every((player) => !player.capturedByApemen)).toBe(true)
    expect(next.turnPhase).toBe('moveOnTrack')
  })

  it('does not let a captured expedition take an Adventure instead of rolling', () => {
    const state = twoPlayerState()
    state.players[0].capturedByApemen = true

    expect(() => advanceTurn(state, { type: 'skipToAdventure' })).toThrow(
      'must roll the movement dice',
    )
  })

  it('automatically releases a captured expedition when a creature attacks', () => {
    const state = twoPlayerState()
    state.turnPhase = 'combat'
    state.combatSubPhase = 'creatureRoll'
    state.pendingCreatureAttack = { creatureId: 'tyrannosaurus', playerIndex: 1 }
    state.players[1].capturedByApemen = true

    const next = advanceTurn(state, { type: 'revealCreatureStrength', dieRoll: 3 })

    expect(next.players[1].capturedByApemen).toBe(false)
  })

  it('releases captured expeditions after a qualifying multi-die battle roll', () => {
    const state = twoPlayerState()
    state.turnPhase = 'combat'
    state.combatSubPhase = 'weaponSelect'
    state.combatCreatureDieRoll = 1
    state.pendingCreatureAttack = { creatureId: 'tyrannosaurus', playerIndex: 0 }
    state.players[0].tools = ['rifle']
    state.players[0].rifleAmmo = [5]
    state.players[1].capturedByApemen = true

    const next = advanceTurn(state, {
      type: 'resolveCombat',
      weaponChoices: [{ type: 'rifle', rifleIndex: 0 }],
      expeditionDieRolls: [3, 4],
    })

    expect(next.players[1].capturedByApemen).toBe(false)
  })

  it('does not treat an Add card bonus as part of the rolled dice for capture escape', () => {
    const state = twoPlayerState()
    state.turnPhase = 'combat'
    state.combatSubPhase = 'weaponSelect'
    state.combatCreatureDieRoll = 1
    state.pendingCreatureAttack = { creatureId: 'pterodactyl', playerIndex: 0 }
    state.players[0].tools = ['rifle']
    state.players[0].rifleAmmo = [5]
    state.players[0].experienceCards = ['exp_01']
    state.players[1].capturedByApemen = true

    const next = advanceTurn(state, {
      type: 'resolveCombat',
      weaponChoices: [{ type: 'rifle', rifleIndex: 0 }],
      expeditionDieRolls: [1, 3],
      experienceSpecial: { cardId: 'exp_01' },
    })

    expect(next.lastCombatResult?.expeditionStrength).toBe(7)
    expect(next.players[1].capturedByApemen).toBe(true)
  })

  // --- moveOnTrack ---

  it('moveOnTrack updates player position and advances to resolveTrackAction', () => {
    let state = twoPlayerState()
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [3, 4] })
    const next = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 7 })
    expect(next.players[0].movementTrackPosition).toBe(7)
    expect(next.turnPhase).toBe('resolveTrackAction')
  })

  it('records a VP-gated corner after the player passes through it', () => {
    let state = twoPlayerState()
    state.players[0].movementTrackPosition = 7
    state.players[0].victoryPoints = 6
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [2, 2] })

    const next = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 11 })

    expect(next.players[0].cornersUnlocked).toEqual([9])
    expect(next.players[0].movementTrackDirection).toBe(1)
  })

  it('persists a corner-bounce direction into the next track move', () => {
    let state = twoPlayerState()
    state.players[0].movementTrackPosition = 8
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [1, 1] })
    state = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 8 })
    expect(state.players[0].movementTrackDirection).toBe(-1)

    state.turnPhase = 'rollDice'
    state.currentDiceRoll = null
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [1, 1] })
    state = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 6 })
    expect(state.players[0].movementTrackPosition).toBe(6)
  })

  it('rejects a track destination that does not match the rolled movement', () => {
    let state = twoPlayerState()
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [1, 1] })
    expect(() => advanceTurn(state, { type: 'moveOnTrack', targetSquare: 7 })).toThrow(
      /invalid track destination/i,
    )
  })

  // --- resolveTrackAction ---

  it('resolveTrackAction advances to moveOnPlateau', () => {
    let state = twoPlayerState()
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [3, 4] })
    state = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 7 })
    const next = advanceTurn(state, { type: 'resolveTrackAction' })
    expect(next.turnPhase).toBe('moveOnPlateau')
  })

  it('threads injected randomness through track-action deck reshuffles', () => {
    const state = twoPlayerState()
    state.turnPhase = 'resolveTrackAction'
    state.players[0].pawnInCamp = false
    state.players[0].movementTrackPosition = MOVEMENT_TRACK.findIndex(
      (square) => square.type === 'experience',
    )
    state.experienceDeck = []
    state.experienceDiscard = ['exp_01', 'exp_02', 'exp_03']

    const next = advanceTurn(
      state,
      { type: 'resolveTrackAction' },
      () => 0,
    )

    expect(next.players[0].experienceCards).toEqual(['exp_02'])
    expect(next.experienceDeck).toEqual(['exp_03', 'exp_01'])
  })

  // --- moveOnPlateau ---

  it('moveOnPlateau updates pawn hex and advances to endTurn', () => {
    let state = twoPlayerState()
    state = advanceTurn(state, { type: 'rollDice', diceRoll: [3, 4] })
    state = advanceTurn(state, { type: 'moveOnTrack', targetSquare: 7 })
    state = advanceTurn(state, { type: 'resolveTrackAction' })
    const next = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'pinnacle' })
    expect(next.players[0].pawnHexId).toBe('pinnacle')
    expect(next.turnPhase).toBe('endTurn')
  })

  // Issue #68 (rule 15.1): ending the turn at the Watering Place draws an Event Card.
  it('draws an Event Card when ending the turn at the Watering Place', () => {
    const state = plateauState()
    const wateringPlace = getHexesByLandmarkId('wateringPlace')
    state.eventDeck = ['evt_06']
    const deckBefore = state.eventDeck.length

    const next = advanceTurn(state, { type: 'moveOnPlateau', targetHex: wateringPlace.id })

    expect(next.players[0].pawnHexId).toBe(wateringPlace.id)
    expect(next.eventDeck.length).toBe(deckBefore - 1)
  })

  it('does not draw an Event Card when ending the turn elsewhere', () => {
    const state = plateauState()
    const deckBefore = state.eventDeck.length

    const next = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'camp' })

    expect(next.eventDeck.length).toBe(deckBefore)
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
    state.players[0].pawnHexId = 'hex_1_1'
    state.players[0].lostTurn = false

    const next = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'hex_1_0' })

    expect(next.players[0].pawnHexId).toBe('hex_1_0')
    expect(next.players[0].lostTurn).toBe(true)
    expect(next.turnPhase).toBe('endTurn')
  })

  it('moveOnPlateau clears the evt_24 water requirement after ending in a water hex', () => {
    const state = plateauState()
    state.players[0].mustEndTurnInWater = true
    state.players[0].pawnHexId = getNeighbors('centralLake')[0]
    state.players[0].tools = ['canoe']

    const next = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'centralLake' })

    expect(next.players[0].mustEndTurnInWater).toBe(false)
    expect(next.players[0].pawnHexId).toBe('centralLake')
  })

  it('moveOnPlateau does not add reveal effects on a normal revealed hex', () => {
    const state = plateauState()
    state.revealedHexes = { hex_1_0: 'landmark-apatosaurus-swamp' }
    state.players[0].pawnHexId = 'hex_1_1'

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
    state = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'pinnacle' })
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
    expect(next.extraTurn).toBe(0)
    expect(next.turnPhase).toBe('rollDice')
    expect(next.currentDiceRoll).toBeNull()
  })

  it('preserves stacked extra turns from Find a Trail and a Shortcut', () => {
    let state = twoPlayerState()
    state.players[0].pawnInCamp = false
    state.players[0].movementTrackPosition = MOVEMENT_TRACK.findIndex(
      (square) => square.type === 'findTrail',
    )
    state.turnPhase = 'resolveTrackAction'

    state = advanceTurn(state, {
      type: 'resolveTrackAction',
      choice: { type: 'findTrail' },
    })
    expect(state.extraTurn).toBe(1)

    state.unexploredTileAssignments = { hex_1_0: 'discovery-shortcut' }
    state = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'hex_1_0' })
    expect(state.extraTurn).toBe(2)

    state = advanceTurn(state, { type: 'endTurn' })
    expect(state.currentPlayerIndex).toBe(0)
    expect(state.extraTurn).toBe(1)

    state.turnPhase = 'endTurn'
    state = advanceTurn(state, { type: 'endTurn' })
    expect(state.currentPlayerIndex).toBe(0)
    expect(state.extraTurn).toBe(0)

    state.turnPhase = 'endTurn'
    state = advanceTurn(state, { type: 'endTurn' })
    expect(state.currentPlayerIndex).toBe(1)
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

  // Issue #54: two consecutive flagged players must both be skipped and cleared.
  it('skips consecutive players who both have lostTurn', () => {
    let state = threePlayerState()
    state = structuredClone(state)
    state.players[1].lostTurn = true
    state.players[2].lostTurn = true
    state.currentPlayerIndex = 0
    state.turnPhase = 'endTurn'

    state = advanceTurn(state, { type: 'endTurn' })

    // Both flagged players skipped, both flags cleared, back to player 0.
    expect(state.currentPlayerIndex).toBe(0)
    expect(state.players[1].lostTurn).toBe(false)
    expect(state.players[2].lostTurn).toBe(false)
    expect(state.turnNumber).toBe(2)
  })

  // Issue #54: turnNumber must advance in a solitaire (1-player) game.
  it('increments turnNumber every turn in a solitaire game', () => {
    let state = createInitialGameState({ playerCount: 1, aiPlayers: [], solitaire: true })
    expect(state.turnNumber).toBe(1)
    state.turnPhase = 'endTurn'

    state = advanceTurn(state, { type: 'endTurn' })
    expect(state.currentPlayerIndex).toBe(0)
    expect(state.turnNumber).toBe(2)

    state.turnPhase = 'endTurn'
    state = advanceTurn(state, { type: 'endTurn' })
    expect(state.turnNumber).toBe(3)
  })

  // Issue #55: after a final-frame adventure battle, route to completion / abandon.
  function combatInAdventure(frame: number, outcome: 'win' | 'lose' | 'draw') {
    const state = structuredClone(twoPlayerState())
    state.players[0].currentAdventure = 'B'
    state.players[0].currentAdventureFrame = frame
    state.turnPhase = 'combat'
    state.combatSubPhase = 'result'
    state.combatCreatureDieRoll = 3
    state.lastCombatResult = { outcome, creatureStrength: 5, expeditionStrength: 9 }
    state.pendingCreatureAttack = { creatureId: 'tyrannosaurus', playerIndex: 0 }
    return state
  }

  it('routes a won final-frame adventure battle to adventureEnd (#55)', () => {
    const next = advanceTurn(combatInAdventure(16, 'win'), { type: 'continueCombat' })
    expect(next.turnPhase).toBe('adventureEnd')
    expect(next.players[0].currentAdventure).toBe('B')
  })

  it('sends a lost final-frame battle to the chase without completing the adventure (#55)', () => {
    const next = advanceTurn(combatInAdventure(16, 'lose'), { type: 'continueCombat' })
    expect(next.turnPhase).toBe('chase')
    // The adventure is not completed by a loss; it is exited when the chase ends
    // (rule 14.3, handled in endChase — see combat.test.ts #51).
    expect(next.players[0].completedAdventures).not.toContain('B')
  })

  it('returns to the adventure after winning a non-final battle frame (#55)', () => {
    // B frame 3 is a battle frame that is not a completion frame.
    const next = advanceTurn(combatInAdventure(3, 'win'), { type: 'continueCombat' })
    expect(next.turnPhase).toBe('adventure')
    expect(next.players[0].currentAdventure).toBe('B')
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

  it('rollAdventureDie pauses at adventureEnd when the adventure completes', () => {
    let state = twoPlayerState()
    state = structuredClone(state)
    state.players[0].pawnHexId = 'centralLake'
    state.players[0].pawnInCamp = false

    state = advanceTurn(state, { type: 'skipToAdventure' })
    // Frame 15 is a pure completion frame (no battle), so it pauses at
    // adventureEnd. (Frame 16 is "battle then complete" and starts combat — #55.)
    state.players[0].currentAdventureFrame = 13

    const next = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 2 })

    expect(next.turnPhase).toBe('adventureEnd')
    expect(next.players[0].currentAdventure).toBe('C')

    // Dispatching endAdventure completes it
    const final = advanceTurn(next, { type: 'endAdventure' })
    expect(final.turnPhase).toBe('endTurn')
    expect(final.players[0].currentAdventure).toBeNull()
    expect(final.players[0].completedAdventures).toContain('C')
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
    state = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'pinnacle' })
    expect(state.players[0].pawnInCamp).toBe(false)
    expect(state.players[0].pawnHexId).toBe('pinnacle')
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
