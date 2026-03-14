import { describe, it, expect } from 'vitest'
import {
  startAdventure,
  advanceAdventure,
  completeAdventure,
} from '../adventures'
import { playEventCard } from '../cards'
import {
  ADVENTURES,
  getAdventure,
  REPEATABLE_ESCAPE_ADVENTURES,
} from '../adventureData'
import { createInitialGameState, type GameState, type PlayerState } from '../gameState'
const ADVENTURE_JSON_MODULES = import.meta.glob('../adventures/*.json', {
  eager: true,
})

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeTestState(overrides?: Partial<GameState>): GameState {
  const state = createInitialGameState({
    playerCount: 2,
    aiPlayers: [],
    playerNames: ['Alice', 'Bob'],
  })
  return { ...state, ...overrides }
}

function equipPlayer(
  state: GameState,
  playerIndex: number,
  equip: Partial<PlayerState>,
): GameState {
  const players = state.players.map((p, i) =>
    i === playerIndex ? { ...p, ...equip } : p,
  )
  return { ...state, players }
}

/**
 * Place a player on a hex that hosts the given adventure and set up
 * the state so startAdventure will succeed.
 */
function placePlayerAtAdventure(
  state: GameState,
  playerIndex: number,
  adventureId: string,
): GameState {
  const adventure = getAdventure(adventureId)
  return equipPlayer(state, playerIndex, {
    pawnHexId: adventure.landmarkId,
    pawnInCamp: false,
  })
}

// ---------------------------------------------------------------------------
// Adventure Data Validation
// ---------------------------------------------------------------------------

describe('Adventure Data', () => {
  it('loads adventures from individual json files A through O', () => {
    const jsonFiles = Object.keys(ADVENTURE_JSON_MODULES)
      .map((path) => path.split('/').at(-1)!)
      .sort()

    expect(jsonFiles).toEqual(
      'ABCDEFGHIJKLMNO'.split('').map((id) => `${id}.json`),
    )

    for (const id of 'ABCDEFGHIJKLMNO'.split('')) {
      expect(ADVENTURES[id].id).toBe(id)
    }
  })

  it('has exactly 15 adventures (A through O)', () => {
    const ids = Object.keys(ADVENTURES)
    expect(ids).toHaveLength(15)

    const expectedIds = 'ABCDEFGHIJKLMNO'.split('')
    for (const id of expectedIds) {
      expect(ADVENTURES[id]).toBeDefined()
    }
  })

  it('each adventure has 14-16 frames', () => {
    for (const adventure of Object.values(ADVENTURES)) {
      expect(adventure.totalFrames).toBeGreaterThanOrEqual(14)
      expect(adventure.totalFrames).toBeLessThanOrEqual(16)
      expect(adventure.frames).toHaveLength(adventure.totalFrames)
      // Verify frame numbers are 1-indexed and sequential
      adventure.frames.forEach((frame, i) => {
        expect(frame.number).toBe(i + 1)
      })
    }
  })

  it('each adventure has at least one battle', () => {
    for (const adventure of Object.values(ADVENTURES)) {
      const battles = adventure.frames.filter(
        (f) => f.action.type === 'battle',
      )
      expect(battles.length).toBeGreaterThanOrEqual(1)
    }
  })

  it('each adventure has at least one camera opportunity', () => {
    for (const adventure of Object.values(ADVENTURES)) {
      const cameraFrames = adventure.frames.filter((f) => f.hasCamera)
      expect(cameraFrames.length).toBeGreaterThanOrEqual(1)
    }
  })

  it('each adventure has a completion frame as the last frame', () => {
    for (const adventure of Object.values(ADVENTURES)) {
      const lastFrame = adventure.frames[adventure.frames.length - 1]
      expect(lastFrame.isComplete).toBe(true)
    }
  })

  it('getAdventure returns the correct adventure', () => {
    const adventure = getAdventure('C')
    expect(adventure.name).toBe('Central Lake')
    expect(adventure.landmarkId).toBe('centralLake')
  })

  it('getAdventure throws for unknown ID', () => {
    expect(() => getAdventure('Z')).toThrow('Unknown adventure ID: Z')
  })

  it('repeatable escape adventures include F, D, I', () => {
    expect(REPEATABLE_ESCAPE_ADVENTURES.has('F')).toBe(true)
    expect(REPEATABLE_ESCAPE_ADVENTURES.has('D')).toBe(true)
    expect(REPEATABLE_ESCAPE_ADVENTURES.has('I')).toBe(true)
    expect(REPEATABLE_ESCAPE_ADVENTURES.has('A')).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// startAdventure
// ---------------------------------------------------------------------------

describe('startAdventure', () => {
  it('sets player adventure state correctly', () => {
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'C')

    const result = startAdventure(state, 0, 'C')
    const player = result.players[0]

    expect(player.currentAdventure).toBe('C')
    expect(player.currentAdventureFrame).toBe(0)
    expect(result.turnPhase).toBe('adventure')
  })

  it('draws bonus Experience Cards for useful tools', () => {
    let state = makeTestState({
      experienceDeck: ['exp1', 'exp2', 'exp3', 'exp4', 'exp5'],
    })
    // Adventure C uses canoe, fishTank, binoculars — each gives 1 bonus card
    state = placePlayerAtAdventure(state, 0, 'C')
    state = equipPlayer(state, 0, {
      ...state.players[0],
      tools: ['canoe', 'fishTank'],
    })

    const result = startAdventure(state, 0, 'C')
    const player = result.players[0]

    // canoe: 1 bonus card, fishTank: 1 bonus card = 2 total
    expect(player.experienceCards).toHaveLength(2)
    expect(player.experienceCards).toEqual(['exp1', 'exp2'])
    expect(result.experienceDeck).toHaveLength(3)
  })

  it('throws if adventure already completed', () => {
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'C')
    state = equipPlayer(state, 0, {
      ...state.players[0],
      completedAdventures: ['C'],
    })

    expect(() => startAdventure(state, 0, 'C')).toThrow(
      'Adventure C already completed',
    )
  })

  it('allows repeating escape adventures even if completed', () => {
    let state = makeTestState()
    // Adventure F (Indian Caves) is repeatable for escape
    state = placePlayerAtAdventure(state, 0, 'F')
    state = equipPlayer(state, 0, {
      ...state.players[0],
      completedAdventures: ['F'],
    })

    const result = startAdventure(state, 0, 'F')
    expect(result.players[0].currentAdventure).toBe('F')
  })

  it('throws if player is not on the correct landmark', () => {
    const state = makeTestState()
    // Player is at camp, not at Central Lake
    expect(() => startAdventure(state, 0, 'C')).toThrow(
      'Player is not at the correct landmark',
    )
  })

  it('throws for unknown adventure ID', () => {
    const state = makeTestState()
    expect(() => startAdventure(state, 0, 'Z')).toThrow(
      'Unknown adventure: Z',
    )
  })

  it('throws when evt_24 requires the player to end a turn in water first', () => {
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'E')
    state = equipPlayer(state, 0, {
      ...state.players[0],
      mustEndTurnInWater: true,
    })

    expect(() => startAdventure(state, 0, 'E')).toThrow(
      'Player must end a turn in water before starting an adventure',
    )
  })

  it('logs the adventure start', () => {
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'C')

    const result = startAdventure(state, 0, 'C')
    expect(result.gameLog.some((l) => l.includes('begins adventure C'))).toBe(
      true,
    )
  })
})

// ---------------------------------------------------------------------------
// advanceAdventure
// ---------------------------------------------------------------------------

describe('advanceAdventure', () => {
  function startedAdventure(
    adventureId: string,
    playerOverrides?: Partial<PlayerState>,
    stateOverrides?: Partial<GameState>,
  ): GameState {
    let state = makeTestState(stateOverrides)
    state = placePlayerAtAdventure(state, 0, adventureId)
    if (playerOverrides) {
      state = equipPlayer(state, 0, {
        ...state.players[0],
        ...playerOverrides,
      })
    }
    return startAdventure(state, 0, adventureId)
  }

  it('moves forward the correct number of frames', () => {
    const state = startedAdventure('C')
    const result = advanceAdventure(state, 0, 3)

    expect(result.state.players[0].currentAdventureFrame).toBe(3)
  })

  it('resolves gainVP frame action', () => {
    // Adventure C, frame 8: gainVP 2
    const state = startedAdventure('C')
    // Advance to frame 8 directly
    const stateAtFrame7 = { ...structuredClone(state) }
    stateAtFrame7.players[0].currentAdventureFrame = 7

    const result = advanceAdventure(stateAtFrame7, 0, 1)
    // Frame 8 of adventure C gives 2 VP
    expect(result.state.players[0].victoryPoints).toBe(2)
  })

  it('resolves drawExperienceCard frame action', () => {
    const state = startedAdventure('C', undefined, {
      experienceDeck: ['exp1', 'exp2', 'exp3'],
    })
    // Frame 2: drawExperienceCard count:1
    const result = advanceAdventure(state, 0, 2)

    expect(result.state.players[0].experienceCards.length).toBeGreaterThanOrEqual(1)
  })

  it('consumes the evt_08 move bonus on the next Lava Pit move', () => {
    let state = startedAdventure('O', {
      eventCards: ['evt_08'],
    })

    state = playEventCard(state, 0, 'evt_08')
    const result = advanceAdventure(state, 0, 6)

    expect(result.state.players[0].currentAdventureFrame).toBe(6)
    expect(result.state.players[0].nextAdventureMoveBonus).toBeNull()
  })

  it('resolves battle frame action — sets combat phase', () => {
    // Adventure C, frame 7: battle with elasmosaurus
    const state = startedAdventure('C')
    const stateAtFrame6 = structuredClone(state)
    stateAtFrame6.players[0].currentAdventureFrame = 6

    const result = advanceAdventure(stateAtFrame6, 0, 1)
    expect(result.startedCombat).toBe(true)
    expect(result.state.turnPhase).toBe('combat')
  })

  it('resolves filming frame — awards VP only with camera', () => {
    // Adventure C, frame 6: filming vpAmount:3
    const stateWithCamera = startedAdventure('C', { tools: ['camera'] })
    const atFrame5 = structuredClone(stateWithCamera)
    atFrame5.players[0].currentAdventureFrame = 5

    const result = advanceAdventure(atFrame5, 0, 1)
    // Frame 6 is filming 3 VP — player should get 3 VP
    expect(result.state.players[0].victoryPoints).toBe(3)
  })

  it('filming frame awards no VP without camera', () => {
    const stateNoCamera = startedAdventure('C', { tools: [] })
    const atFrame5 = structuredClone(stateNoCamera)
    atFrame5.players[0].currentAdventureFrame = 5

    const result = advanceAdventure(atFrame5, 0, 1)
    // No VP from filming without camera
    expect(result.state.players[0].victoryPoints).toBe(0)
  })

  it('resolves exit frame — exits adventure', () => {
    // Adventure E, frame 8: isExit
    const state = startedAdventure('E')
    const atFrame7 = structuredClone(state)
    atFrame7.players[0].currentAdventureFrame = 7

    const result = advanceAdventure(atFrame7, 0, 1)
    expect(result.exitedAdventure).toBe(true)
    expect(result.state.players[0].currentAdventure).toBeNull()
    expect(result.state.players[0].currentAdventureFrame).toBe(0)
  })

  it('exit does not mark adventure as completed (can return)', () => {
    const state = startedAdventure('E')
    const atFrame7 = structuredClone(state)
    atFrame7.players[0].currentAdventureFrame = 7

    const result = advanceAdventure(atFrame7, 0, 1)
    expect(result.state.players[0].completedAdventures).not.toContain('E')
  })

  it('resolves completion frame — completes adventure', () => {
    // Adventure B, frame 14 (last frame): isComplete
    const state = startedAdventure('B', undefined, {
      experienceDeck: ['exp-completion'],
    })
    const atFrame13 = structuredClone(state)
    atFrame13.players[0].currentAdventureFrame = 13

    const result = advanceAdventure(atFrame13, 0, 1)
    expect(result.exitedAdventure).toBe(true)
    expect(result.state.players[0].completedAdventures).toContain('B')
    expect(result.state.players[0].currentAdventure).toBeNull()
  })

  it('throws if player is not in an adventure', () => {
    const state = makeTestState()
    expect(() => advanceAdventure(state, 0, 3)).toThrow(
      'Player is not in an adventure',
    )
  })
})

// ---------------------------------------------------------------------------
// Beyond Final Frame (Task 6.3)
// ---------------------------------------------------------------------------

describe('Beyond Final Frame', () => {
  it('stops at the last frame instead of going past', () => {
    let state = makeTestState({
      experienceDeck: ['exp-completion'],
    })
    state = placePlayerAtAdventure(state, 0, 'B') // 14 frames
    state = startAdventure(state, 0, 'B')

    // Set to frame 12, then advance 5 (would be frame 17, past 14)
    const atFrame12 = structuredClone(state)
    atFrame12.players[0].currentAdventureFrame = 12

    const result = advanceAdventure(atFrame12, 0, 5)
    // Should stop at frame 14 (last frame) — which is also the completion frame
    // so the adventure should complete
    expect(result.exitedAdventure).toBe(true)
    expect(result.state.players[0].completedAdventures).toContain('B')
  })
})

// ---------------------------------------------------------------------------
// Beyond First Frame (Task 6.4)
// ---------------------------------------------------------------------------

describe('Beyond First Frame', () => {
  it('exits adventure when moving backward past frame 1', () => {
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'C')
    state = startAdventure(state, 0, 'C')

    // Set to frame 2, then move backward 3 (would be frame -1)
    const atFrame2 = structuredClone(state)
    atFrame2.players[0].currentAdventureFrame = 2

    const result = advanceAdventure(atFrame2, 0, -3)
    expect(result.exitedAdventure).toBe(true)
    expect(result.state.players[0].currentAdventure).toBeNull()
    expect(result.state.players[0].currentAdventureFrame).toBe(0)
  })

  it('does not mark adventure as completed when exiting backward', () => {
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'C')
    state = startAdventure(state, 0, 'C')

    const atFrame1 = structuredClone(state)
    atFrame1.players[0].currentAdventureFrame = 1

    const result = advanceAdventure(atFrame1, 0, -2)
    expect(result.state.players[0].completedAdventures).not.toContain('C')
  })
})

// ---------------------------------------------------------------------------
// completeAdventure
// ---------------------------------------------------------------------------

describe('completeAdventure', () => {
  it('returns all Experience Cards to discard and draws one new one', () => {
    let state = makeTestState({
      experienceDeck: ['new-exp-card'],
    })
    state = placePlayerAtAdventure(state, 0, 'C')
    state = startAdventure(state, 0, 'C')
    // Give the player some experience cards
    state.players[0].experienceCards = ['exp1', 'exp2', 'exp3']

    const result = completeAdventure(state, 0)
    const player = result.players[0]

    // Old cards discarded
    expect(result.experienceDiscard).toContain('exp1')
    expect(result.experienceDiscard).toContain('exp2')
    expect(result.experienceDiscard).toContain('exp3')

    // Drew one new card
    expect(player.experienceCards).toEqual(['new-exp-card'])
  })

  it('records the adventure as completed', () => {
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'C')
    state = startAdventure(state, 0, 'C')

    const result = completeAdventure(state, 0)
    expect(result.players[0].completedAdventures).toContain('C')
  })

  it('clears adventure state', () => {
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'C')
    state = startAdventure(state, 0, 'C')
    state.players[0].currentAdventureFrame = 5

    const result = completeAdventure(state, 0)
    expect(result.players[0].currentAdventure).toBeNull()
    expect(result.players[0].currentAdventureFrame).toBe(0)
  })

  it('sets turn phase to endTurn', () => {
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'C')
    state = startAdventure(state, 0, 'C')

    const result = completeAdventure(state, 0)
    expect(result.turnPhase).toBe('endTurn')
  })

  it('throws if player is not in an adventure', () => {
    const state = makeTestState()
    expect(() => completeAdventure(state, 0)).toThrow(
      'Player is not in an adventure',
    )
  })
})

// ---------------------------------------------------------------------------
// Repetition Rules (section 7.7)
// ---------------------------------------------------------------------------

describe('Repetition Rules', () => {
  it('cannot repeat a completed non-escape adventure', () => {
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'B')
    state = equipPlayer(state, 0, {
      ...state.players[0],
      completedAdventures: ['B'],
    })

    expect(() => startAdventure(state, 0, 'B')).toThrow(
      'Adventure B already completed',
    )
  })

  it('can return to an abandoned adventure', () => {
    // Start and exit adventure E (via the exit frame)
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'E')
    state = startAdventure(state, 0, 'E')

    // Simulate exiting (frame 8 is exit)
    const atFrame7 = structuredClone(state)
    atFrame7.players[0].currentAdventureFrame = 7
    const exitResult = advanceAdventure(atFrame7, 0, 1)

    // Verify not in completedAdventures
    expect(exitResult.state.players[0].completedAdventures).not.toContain('E')

    // Now try to start it again
    let stateAfterExit = exitResult.state
    stateAfterExit = placePlayerAtAdventure(stateAfterExit, 0, 'E')

    const restartResult = startAdventure(stateAfterExit, 0, 'E')
    expect(restartResult.players[0].currentAdventure).toBe('E')
  })

  it('can repeat Indian Caves (F) for escape even if completed', () => {
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'F')
    state = equipPlayer(state, 0, {
      ...state.players[0],
      completedAdventures: ['F'],
    })

    const result = startAdventure(state, 0, 'F')
    expect(result.players[0].currentAdventure).toBe('F')
  })

  it('can repeat Geyser (D) for escape even if completed', () => {
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'D')
    state = equipPlayer(state, 0, {
      ...state.players[0],
      completedAdventures: ['D'],
    })

    const result = startAdventure(state, 0, 'D')
    expect(result.players[0].currentAdventure).toBe('D')
  })

  it('can repeat Pinnacle (I) for escape even if completed', () => {
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'I')
    state = equipPlayer(state, 0, {
      ...state.players[0],
      completedAdventures: ['I'],
    })

    const result = startAdventure(state, 0, 'I')
    expect(result.players[0].currentAdventure).toBe('I')
  })
})

// ---------------------------------------------------------------------------
// Camera VP
// ---------------------------------------------------------------------------

describe('Camera VP', () => {
  it('awards filming VP only when player has camera', () => {
    // Adventure C, frame 6 is filming with 3 VP
    let stateWith = makeTestState()
    stateWith = placePlayerAtAdventure(stateWith, 0, 'C')
    stateWith = equipPlayer(stateWith, 0, {
      ...stateWith.players[0],
      tools: ['camera'],
    })
    stateWith = startAdventure(stateWith, 0, 'C')

    const atFrame5With = structuredClone(stateWith)
    atFrame5With.players[0].currentAdventureFrame = 5
    const resultWith = advanceAdventure(atFrame5With, 0, 1)
    expect(resultWith.state.players[0].victoryPoints).toBe(3)

    let stateWithout = makeTestState()
    stateWithout = placePlayerAtAdventure(stateWithout, 0, 'C')
    stateWithout = equipPlayer(stateWithout, 0, {
      ...stateWithout.players[0],
      tools: [],
    })
    stateWithout = startAdventure(stateWithout, 0, 'C')

    const atFrame5Without = structuredClone(stateWithout)
    atFrame5Without.players[0].currentAdventureFrame = 5
    const resultWithout = advanceAdventure(atFrame5Without, 0, 1)
    expect(resultWithout.state.players[0].victoryPoints).toBe(0)
  })
})
