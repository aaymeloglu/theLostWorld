import { describe, it, expect } from 'vitest'
import { createInitialGameState, type GameState } from '../gameState'
import { TOOL_MARKER_IDS } from '../tools'

describe('createInitialGameState', () => {
  it('creates correct number of players for 2-player game', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    expect(state.players).toHaveLength(2)
  })

  it('places all players at start position on movement track', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    for (const p of state.players) {
      expect(p.movementTrackPosition).toBe(0)
    }
  })

  it('places all pawns in camp', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    for (const p of state.players) {
      expect(p.pawnHexId).toBe('camp')
      expect(p.pawnInCamp).toBe(true)
    }
  })

  it('sets correct isAI flags for 4 players with 2 AI', () => {
    const state = createInitialGameState({ playerCount: 4, aiPlayers: [1, 2] })
    expect(state.players).toHaveLength(4)
    expect(state.players[0].isAI).toBe(false)
    expect(state.players[1].isAI).toBe(true)
    expect(state.players[2].isAI).toBe(true)
    expect(state.players[3].isAI).toBe(false)
  })

  it('assigns correct colors in order', () => {
    const state = createInitialGameState({ playerCount: 4, aiPlayers: [] })
    expect(state.players[0].color).toBe('red')
    expect(state.players[1].color).toBe('blue')
    expect(state.players[2].color).toBe('green')
    expect(state.players[3].color).toBe('yellow')
  })

  it('all players start with 0 VP and empty inventories', () => {
    const state = createInitialGameState({ playerCount: 3, aiPlayers: [] })
    for (const p of state.players) {
      expect(p.victoryPoints).toBe(0)
      expect(p.experienceCards).toEqual([])
      expect(p.eventCards).toEqual([])
      expect(p.tools).toEqual([])
      expect(p.rifleAmmo).toEqual([])
      expect(p.allies).toEqual([])
      expect(p.allyUses).toEqual({ indianAlly: 0, apemenAlly: 0 })
      expect(p.escapeItems).toEqual([])
      expect(p.protectedFromAttacksIn).toEqual([])
      expect(p.nextAdventureMoveBonus).toBeNull()
      expect(p.adventureMoveRequirement).toBeNull()
      expect(p.lostTurn).toBe(false)
      expect(p.currentAdventure).toBeNull()
      expect(p.currentAdventureFrame).toBe(0)
      expect(p.completedAdventures).toEqual([])
      expect(p.turnsSinceStart).toBe(0)
      expect(p.movementTrackDirection).toBe(1)
    }
  })

  it('assigns 30 tiles to 30 unexplored hexes', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    const assignedHexIds = Object.keys(state.unexploredTileAssignments)
    expect(assignedHexIds).toHaveLength(30)
    const assignedTileIds = Object.values(state.unexploredTileAssignments)
    expect(assignedTileIds).toHaveLength(30)
    // All tile IDs should be unique
    expect(new Set(assignedTileIds).size).toBe(30)
  })

  it('places 4 initial creatures correctly', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    expect(state.creaturePositions['indians']).toBe('indianCaves')
    expect(state.creaturePositions['elasmosaurus']).toBe('centralLake')
    expect(state.creaturePositions['dimetrodon']).toBe('marsh')
    expect(state.creaturePositions['ankylosaurus']).toBe('rockyTract')
  })

  it('tool pile contains each of the 18 physical markers exactly once', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    expect(new Set(state.toolPile)).toEqual(new Set(TOOL_MARKER_IDS))
    expect(state.toolPile).not.toContain('rope')
    expect(state.toolPile).not.toContain('tarpaulin')
    expect(state.toolPile).not.toContain('flashlight')
    expect(state.toolPile).not.toContain('protectiveClothing')
  })

  it('starts with turnPhase rollDice', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    expect(state.turnPhase).toBe('rollDice')
    expect(state.currentPlayerIndex).toBe(0)
    expect(state.turnNumber).toBe(1)
  })

  it('is fully JSON-serializable', () => {
    const state = createInitialGameState({ playerCount: 4, aiPlayers: [1, 3] })
    const roundtripped = JSON.parse(JSON.stringify(state)) as GameState
    expect(roundtripped).toEqual(state)
  })

  it('solitaire mode sets maxTurns to 40', () => {
    const state = createInitialGameState({ playerCount: 1, aiPlayers: [], solitaire: true })
    expect(state.solitaire).toBe(true)
    expect(state.maxTurns).toBe(40)
  })

  it('normal mode sets maxTurns to Infinity', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    expect(state.solitaire).toBe(false)
    expect(state.maxTurns).toBe(Number.MAX_SAFE_INTEGER)
  })

  it('uses default names "Expedition 1", "Expedition 2", etc.', () => {
    const state = createInitialGameState({ playerCount: 3, aiPlayers: [] })
    expect(state.players[0].name).toBe('Expedition 1')
    expect(state.players[1].name).toBe('Expedition 2')
    expect(state.players[2].name).toBe('Expedition 3')
  })

  it('uses custom names when provided', () => {
    const state = createInitialGameState({
      playerCount: 2,
      aiPlayers: [],
      playerNames: ['Challenger', 'Roxton'],
    })
    expect(state.players[0].name).toBe('Challenger')
    expect(state.players[1].name).toBe('Roxton')
  })

  it('starts with empty revealed hexes', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    expect(state.revealedHexes).toEqual({})
  })

  it('starts with gameOver false and no winner', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    expect(state.gameOver).toBe(false)
    expect(state.winnerId).toBeNull()
    expect(state.gameOutcome).toBeNull()
  })

  it('starts with shuffled card decks', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    expect(state.experienceDeck).toHaveLength(26)
    expect(state.experienceDiscard).toEqual([])
    expect(state.eventDeck).toHaveLength(34)
    expect(state.eventDiscard).toEqual([])
  })

  it('supports deterministic initial shuffles with an injected random source', () => {
    const options = { playerCount: 2, aiPlayers: [] }
    const first = createInitialGameState(options, () => 0.5)
    const second = createInitialGameState(options, () => 0.5)

    expect(first.unexploredTileAssignments).toEqual(second.unexploredTileAssignments)
    expect(first.toolPile).toEqual(second.toolPile)
    expect(first.experienceDeck).toEqual(second.experienceDeck)
    expect(first.eventDeck).toEqual(second.eventDeck)
  })

  it('starts with null dice roll and chase state', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    expect(state.currentDiceRoll).toBeNull()
    expect(state.chaseState).toBeNull()
    expect(state.pendingEventResolution).toBeNull()
    expect(state.pendingAdventureResolution).toBeNull()
  })

  it('starts with empty game log', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    expect(state.gameLog).toEqual([])
  })
})
