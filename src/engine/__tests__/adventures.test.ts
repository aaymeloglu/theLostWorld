import { describe, it, expect } from 'vitest'
import {
  startAdventure,
  advanceAdventure,
  completeAdventure,
  exitAdventure,
  getAvailableAdventureId,
  resolvePendingAdventure,
} from '../adventures'
import { playEventCard } from '../cards'
import { advanceTurn } from '../turnMachine'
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

describe('getAvailableAdventureId', () => {
  it('does not offer a completed non-repeatable adventure', () => {
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'A')
    state.players[0].completedAdventures = ['A']

    expect(getAvailableAdventureId(state, 0)).toBeNull()
  })

  it('does not offer an adventure while a required water stop is pending', () => {
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'A')
    state.players[0].mustEndTurnInWater = true

    expect(getAvailableAdventureId(state, 0)).toBeNull()
  })

  it('does not offer or start an adventure while captured by Apemen', () => {
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'A')
    state.players[0].capturedByApemen = true

    expect(getAvailableAdventureId(state, 0)).toBeNull()
    expect(() => startAdventure(state, 0, 'A')).toThrow('cannot start an adventure')
  })
})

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

  it('stores every checked-in adventure frame in the source-backed shape', () => {
    for (const rawModule of Object.values(ADVENTURE_JSON_MODULES)) {
      const chart = (rawModule as {
        default: {
          frames: Array<{
            text?: string[]
            effects?: unknown[]
            artDescription?: string
          }>
        }
      }).default
      for (const frame of chart.frames) {
        expect(Array.isArray(frame.text)).toBe(true)
        expect(Array.isArray(frame.effects)).toBe(true)
        expect(typeof frame.artDescription).toBe('string')
        expect(frame.artDescription?.trim().length).toBeGreaterThan(0)
      }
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
        expect(frame.text.length).toBeGreaterThan(0)
        expect(frame.effects.length).toBeGreaterThan(0)
        expect(frame.artDescription.trim().length).toBeGreaterThan(0)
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

  it('source-backed adventures preserve camera opportunities when present', () => {
    expect(
      getAdventure('A').frames.some((frame) => frame.hasCamera),
    ).toBe(true)
    expect(
      getAdventure('C').frames.some((frame) => frame.hasCamera),
    ).toBe(true)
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

  it('matches the verified useful-tool bonuses for every landmark', () => {
    const expected = {
      A: { fishTank: 1, canoe: 1, lariat: 1 },
      B: { shovel: 1, net: 1, machete: 1, lariat: 1 },
      C: { fishTank: 2, binoculars: 1 },
      D: { hose: 3 },
      E: { canoe: 1, fishTank: 1 },
      F: { gifts: 3, flashlight: 1 },
      G: { hose: 1, pick: 2 },
      H: { net: 1, binoculars: 1, rifle: 1 },
      I: { machete: 1, eggCrate: 1, net: 1, lariat: 1 },
      J: { protectiveCage: 3 },
      K: { binoculars: 2, rifle: 2, shovel: 1 },
      L: { shovel: 1, specimenCage: 1 },
      M: { specimenCage: 2, hose: 1 },
      N: { shovel: 1, specimenCage: 1 },
      O: { rifle: 1, machete: 1, eggCrate: 1, hose: 1 },
    }

    for (const [adventureId, bonuses] of Object.entries(expected)) {
      expect(ADVENTURES[adventureId].experienceCardBonus).toEqual(bonuses)
      expect(ADVENTURES[adventureId].usefulTools).toEqual(Object.keys(bonuses))
    }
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
    const state = startedAdventure('A')
    const result = advanceAdventure(state, 0, 2)

    expect(result.state.players[0].currentAdventureFrame).toBe(2)
  })

  it('resolves gainVP frame action', () => {
    const state = startedAdventure('A')
    const stateAtFrame4 = { ...structuredClone(state) }
    stateAtFrame4.players[0].currentAdventureFrame = 4

    const result = advanceAdventure(stateAtFrame4, 0, 1)
    expect(result.state.players[0].victoryPoints).toBe(1)
  })

  it('resolves drawExperienceCard frame action', () => {
    const state = startedAdventure('A', undefined, {
      experienceDeck: ['exp1', 'exp2', 'exp3'],
    })
    const stateAtFrame8 = structuredClone(state)
    stateAtFrame8.players[0].currentAdventureFrame = 8
    const result = advanceAdventure(stateAtFrame8, 0, 1)

    expect(result.state.players[0].experienceCards.length).toBeGreaterThanOrEqual(1)
  })

  it('lets evt_08 choose a one-to-six frame Lava Pit move', () => {
    let state = startedAdventure('G', {
      eventCards: ['evt_08'],
    })

    state = playEventCard(state, 0, 'evt_08')
    const result = advanceTurn(state, {
      type: 'resolveEvent',
      action: { type: 'resolveChooseAdventureMove', frames: 6 },
    })

    expect(result.players[0].currentAdventureFrame).toBe(6)
    expect(result.pendingEventResolution).toBeNull()
    expect(result.turnPhase).toBe('adventure')
  })

  it('rejects an evt_08 choice outside the printed one-to-six range', () => {
    let state = startedAdventure('G', { eventCards: ['evt_08'] })
    state = playEventCard(state, 0, 'evt_08')

    expect(() => advanceTurn(state, {
      type: 'resolveEvent',
      action: { type: 'resolveChooseAdventureMove', frames: 7 },
    })).toThrow('1 to 6')
  })

  it('moves two extra frames from A7 when the expedition has a Canoe', () => {
    const withCanoe = startedAdventure('A', { tools: ['canoe'] })
    withCanoe.players[0].currentAdventureFrame = 6

    const moved = advanceAdventure(withCanoe, 0, 1)

    expect(moved.state.players[0].currentAdventureFrame).toBe(9)
    expect(moved.state.gameLog).toContainEqual(expect.stringContaining('moves ahead 2'))

    const withoutCanoe = startedAdventure('A')
    withoutCanoe.players[0].currentAdventureFrame = 6
    expect(advanceAdventure(withoutCanoe, 0, 1).state.players[0].currentAdventureFrame).toBe(7)
  })

  it('awards the extra filming VP at A10 only when carrying a Camera', () => {
    const withCamera = startedAdventure('A', { tools: ['camera'], victoryPoints: 0 })
    withCamera.players[0].currentAdventureFrame = 9
    expect(advanceAdventure(withCamera, 0, 1).state.players[0].victoryPoints).toBe(2)

    const withoutCamera = startedAdventure('A', { victoryPoints: 0 })
    withoutCamera.players[0].currentAdventureFrame = 9
    expect(advanceAdventure(withoutCamera, 0, 1).state.players[0].victoryPoints).toBe(1)
  })

  it('loses a Tool and a die roll of VP at I11', () => {
    const state = startedAdventure('I', {
      tools: ['camera'],
      victoryPoints: 10,
    })
    state.players[0].currentAdventureFrame = 10

    const pending = advanceAdventure(state, 0, 1, () => 0.5)
    const result = resolvePendingAdventure(pending.state, {
      type: 'resolveAdventureItemLoss',
      itemType: 'tool',
      itemId: 'camera',
    })

    expect(result.players[0].tools).not.toContain('camera')
    expect(result.players[0].victoryPoints).toBe(6)
  })

  it('returns the expedition to Camp after completing I13', () => {
    const state = startedAdventure('I')
    state.players[0].currentAdventureFrame = 12

    const atFinish = advanceAdventure(state, 0, 1).state
    const completed = completeAdventure(atFinish, 0, () => 0)

    expect(completed.players[0].currentAdventure).toBeNull()
    expect(completed.players[0].pawnHexId).toBe('camp')
    expect(completed.players[0].pawnInCamp).toBe(true)
  })

  it('resolves battle frame action — sets combat phase', () => {
    const state = startedAdventure('C')
    const stateAtFrame4 = structuredClone(state)
    stateAtFrame4.players[0].currentAdventureFrame = 4

    const result = advanceAdventure(stateAtFrame4, 0, 1)
    expect(result.startedCombat).toBe(true)
    expect(result.state.turnPhase).toBe('combat')
  })

  it('resolves battle frame action — sets pendingCreatureAttack and combatSubPhase', () => {
    const state = startedAdventure('C')
    // Adventure C frame 5 (0-indexed 4) is a battle with elasmosaurus
    const stateAtFrame4 = structuredClone(state)
    stateAtFrame4.players[0].currentAdventureFrame = 4

    const result = advanceAdventure(stateAtFrame4, 0, 1)
    expect(result.state.pendingCreatureAttack).toEqual({
      creatureId: 'elasmosaurus',
      playerIndex: 0,
    })
    expect(result.state.combatSubPhase).toBe('creatureRoll')
  })

  it('resolves filming frame — awards VP only with camera', () => {
    const stateWithCamera = startedAdventure('C', { tools: ['camera'] })
    const atFrame11 = structuredClone(stateWithCamera)
    atFrame11.players[0].currentAdventureFrame = 11

    const result = advanceAdventure(atFrame11, 0, 1)
    expect(result.state.players[0].victoryPoints).toBe(2)
  })

  it('filming frame awards no VP without camera', () => {
    const stateNoCamera = startedAdventure('C', { tools: [] })
    const atFrame11 = structuredClone(stateNoCamera)
    atFrame11.players[0].currentAdventureFrame = 11

    const result = advanceAdventure(atFrame11, 0, 1)
    expect(result.state.players[0].victoryPoints).toBe(0)
  })

  it('resolves exit frame — pauses at adventureEnd for acknowledgement', () => {
    const state = startedAdventure('E')
    const atStart = structuredClone(state)
    atStart.players[0].currentAdventureFrame = 0

    const result = advanceAdventure(atStart, 0, 1)
    expect(result.exitedAdventure).toBe(false)
    expect(result.state.turnPhase).toBe('adventureEnd')
    expect(result.state.players[0].currentAdventure).toBe('E')
    expect(result.state.players[0].currentAdventureFrame).toBe(1)
  })

  it('exit does not mark adventure as completed (can return)', () => {
    const state = startedAdventure('E')
    const atFrame7 = structuredClone(state)
    atFrame7.players[0].currentAdventureFrame = 7

    const result = advanceAdventure(atFrame7, 0, 1)
    expect(result.state.players[0].completedAdventures).not.toContain('E')
  })

  it('returns every Experience Card when exiting an adventure', () => {
    const state = startedAdventure('E', {
      experienceCards: ['exp_01', 'exp_02'],
    })
    state.experienceDiscard = ['exp_03']

    const result = exitAdventure(state, 0, 'Test exit')

    expect(result.state.players[0].experienceCards).toEqual([])
    expect(result.state.experienceDiscard).toEqual(['exp_03', 'exp_01', 'exp_02'])
    expect(result.state.players[0].currentAdventure).toBeNull()
  })

  it('resolves completion frame — pauses at adventureEnd for acknowledgement', () => {
    // Adventure B, frame 14 (last frame): isComplete
    const state = startedAdventure('B', undefined, {
      experienceDeck: ['exp-completion'],
    })
    const atFrame13 = structuredClone(state)
    atFrame13.players[0].currentAdventureFrame = 13

    const result = advanceAdventure(atFrame13, 0, 1)
    expect(result.exitedAdventure).toBe(false)
    expect(result.state.turnPhase).toBe('adventureEnd')
    expect(result.state.players[0].currentAdventure).toBe('B')
    expect(result.state.players[0].currentAdventureFrame).toBe(14)
  })

  it('throws if player is not in an adventure', () => {
    const state = makeTestState()
    expect(() => advanceAdventure(state, 0, 3)).toThrow(
      'Player is not in an adventure',
    )
  })

  it('only exits a tool-gated frame when the required tool is missing', () => {
    const withoutPick = startedAdventure('K')
    const exitResult = advanceAdventure(withoutPick, 0, 1)

    expect(exitResult.exitedAdventure).toBe(false)
    expect(exitResult.state.turnPhase).toBe('adventureEnd')
    expect(exitResult.state.players[0].currentAdventure).toBe('K')

    const withPick = startedAdventure('K', {
      tools: ['pick'],
    })
    const stayResult = advanceAdventure(withPick, 0, 1)

    expect(stayResult.exitedAdventure).toBe(false)
    expect(stayResult.state.players[0].currentAdventure).toBe('K')
    expect(stayResult.state.players[0].currentAdventureFrame).toBe(1)
  })

  it('resolves ammo-loss effects alongside VP rewards', () => {
    const state = startedAdventure('K', {
      tools: ['rifle'],
      rifleAmmo: [5],
    })
    const atFrame3 = structuredClone(state)
    atFrame3.players[0].currentAdventureFrame = 3

    const result = advanceAdventure(atFrame3, 0, 1)

    expect(result.state.players[0].victoryPoints).toBe(2)
    expect(result.state.players[0].rifleAmmo).toEqual([4])
  })

  it('only awards tool-gated VP when the player has the required tool', () => {
    const withoutPole = startedAdventure('M', undefined, {
      experienceDeck: [],
    })
    const withoutPoleAtFrame6 = structuredClone(withoutPole)
    withoutPoleAtFrame6.players[0].currentAdventureFrame = 6

    const withoutPoleResult = advanceAdventure(withoutPoleAtFrame6, 0, 1)
    expect(withoutPoleResult.state.players[0].victoryPoints).toBe(0)

    const withPole = startedAdventure('M', {
      tools: ['pole'],
    }, {
      experienceDeck: [],
    })
    const withPoleAtFrame6 = structuredClone(withPole)
    withPoleAtFrame6.players[0].currentAdventureFrame = 6

    const withPoleResult = advanceAdventure(withPoleAtFrame6, 0, 1)
    expect(withPoleResult.state.players[0].victoryPoints).toBe(1)
  })

  it('resolves immediate event cards drawn from a frame instead of adding them to hand', () => {
    // Adventure A frame 4 has a drawEventCard effect.
    // evt_20 ("Captured by Apemen") is isImmediate: true and should resolve on draw.
    const state = startedAdventure('A', undefined, {
      eventDeck: ['evt_20'],
    })
    const atFrame3 = structuredClone(state)
    atFrame3.players[0].currentAdventureFrame = 3

    const result = advanceAdventure(atFrame3, 0, 1)

    expect(result.state.players[0].eventCards).not.toContain('evt_20')
    expect(result.state.eventDiscard).toContain('evt_20')
    expect(result.state.players[0].capturedByApemen).toBe(true)
    expect(result.state.cardNotification).toMatchObject({
      cardId: 'evt_20',
      cardType: 'event',
      immediate: true,
    })
  })

  it('only applies conditional experience-card loss when the required tool is missing', () => {
    const withoutMachete = startedAdventure('M', {
      experienceCards: ['exp_01'],
    }, {
      experienceDeck: [],
    })
    const withoutMacheteAtFrame8 = structuredClone(withoutMachete)
    withoutMacheteAtFrame8.players[0].currentAdventureFrame = 8

    const withoutMachetePending = advanceAdventure(withoutMacheteAtFrame8, 0, 1)
    const withoutMacheteResult = resolvePendingAdventure(withoutMachetePending.state, {
      type: 'resolveAdventureItemLoss',
      itemType: 'experienceCard',
      itemId: 'exp_01',
    })
    expect(withoutMacheteResult.players[0].experienceCards).toEqual([])

    const withMachete = startedAdventure('M', {
      tools: ['machete'],
      experienceCards: ['exp_01'],
    }, {
      experienceDeck: [],
    })
    const withMacheteAtFrame8 = structuredClone(withMachete)
    withMacheteAtFrame8.players[0].currentAdventureFrame = 8

    const withMacheteResult = advanceAdventure(withMacheteAtFrame8, 0, 1)
    expect(withMacheteResult.state.players[0].experienceCards).toEqual(['exp_01'])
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
    // Movement clamps at frame 16 (the last frame) rather than overshooting.
    // Frame 16 is "battle then complete", so it starts the battle first (#55);
    // completion happens only after the battle is resolved.
    expect(result.state.players[0].currentAdventureFrame).toBe(16)
    expect(result.state.players[0].currentAdventure).toBe('B')
    expect(result.state.turnPhase).toBe('combat')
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

  it('awards no direct VP during a repeated escape adventure', () => {
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'I')
    state = equipPlayer(state, 0, {
      ...state.players[0],
      victoryPoints: 12,
      completedAdventures: ['I'],
    })
    state = startAdventure(state, 0, 'I')
    state.players[0].currentAdventureFrame = 1

    const result = advanceAdventure(state, 0, 1)

    expect(result.state.players[0].currentAdventureFrame).toBe(2)
    expect(result.state.players[0].victoryPoints).toBe(12)
  })

  it('awards no filming VP during a repeated escape adventure', () => {
    let state = makeTestState()
    state = placePlayerAtAdventure(state, 0, 'F')
    state = equipPlayer(state, 0, {
      ...state.players[0],
      victoryPoints: 12,
      tools: ['camera'],
      completedAdventures: ['F'],
    })
    state = startAdventure(state, 0, 'F')
    state.players[0].currentAdventureFrame = 12

    const result = advanceAdventure(state, 0, 1)

    expect(result.state.players[0].currentAdventureFrame).toBe(13)
    expect(result.state.players[0].victoryPoints).toBe(12)
  })

  it('awards no completion card for a repeated escape adventure', () => {
    let state = makeTestState({ experienceDeck: ['repeat-reward'] })
    state = placePlayerAtAdventure(state, 0, 'I')
    state = equipPlayer(state, 0, {
      ...state.players[0],
      completedAdventures: ['I'],
    })
    state = startAdventure(state, 0, 'I')
    state.players[0].experienceCards = ['exp_01']

    const result = completeAdventure(state, 0)

    expect(result.players[0].experienceCards).toEqual([])
    expect(result.experienceDiscard).toContain('exp_01')
    expect(result.experienceDeck).toEqual(['repeat-reward'])
  })
})

// ---------------------------------------------------------------------------
// Camera VP
// ---------------------------------------------------------------------------

describe('Camera VP', () => {
  it('awards filming VP only when player has camera', () => {
    let stateWith = makeTestState()
    stateWith = placePlayerAtAdventure(stateWith, 0, 'C')
    stateWith = equipPlayer(stateWith, 0, {
      ...stateWith.players[0],
      tools: ['camera'],
    })
    stateWith = startAdventure(stateWith, 0, 'C')

    const atFrame11With = structuredClone(stateWith)
    atFrame11With.players[0].currentAdventureFrame = 11
    const resultWith = advanceAdventure(atFrame11With, 0, 1)
    expect(resultWith.state.players[0].victoryPoints).toBe(2)

    let stateWithout = makeTestState()
    stateWithout = placePlayerAtAdventure(stateWithout, 0, 'C')
    stateWithout = equipPlayer(stateWithout, 0, {
      ...stateWithout.players[0],
      tools: [],
    })
    stateWithout = startAdventure(stateWithout, 0, 'C')

    const atFrame11Without = structuredClone(stateWithout)
    atFrame11Without.players[0].currentAdventureFrame = 11
    const resultWithout = advanceAdventure(atFrame11Without, 0, 1)
    expect(resultWithout.state.players[0].victoryPoints).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// Final-frame battles (issue #55) and mid-adventure event soft-lock (issue #56)
// ---------------------------------------------------------------------------

describe('final-frame battle handling (#55)', () => {
  it('starts the battle on a "battle then complete" final frame instead of skipping to completion', () => {
    // B frame 16 = [battle tyrannosaurus, completeAdventure], isComplete.
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      currentAdventure: 'B',
      currentAdventureFrame: 15,
      pawnHexId: getAdventure('B').landmarkId,
      pawnInCamp: false,
    })

    const result = advanceAdventure(state, 0, 1)

    expect(result.startedCombat).toBe(true)
    expect(result.state.turnPhase).toBe('combat')
    expect(result.state.combatSubPhase).toBe('creatureRoll')
    expect(result.state.pendingCreatureAttack).toEqual({
      creatureId: 'tyrannosaurus',
      playerIndex: 0,
    })
  })
})

describe('adventure-granted allies (#52)', () => {
  it('normalizes the Apemen adventure reward and grants three uses', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      currentAdventure: 'B',
      currentAdventureFrame: 12,
      pawnHexId: getAdventure('B').landmarkId,
      pawnInCamp: false,
    })
    state.turnPhase = 'adventure'

    const result = advanceAdventure(state, 0, 1)

    expect(result.state.players[0].allies).toContain('apemenAlly')
    expect(result.state.players[0].allies).not.toContain('apemen' as never)
    expect(result.state.players[0].allyUses.apemenAlly).toBe(3)
  })

  it('does not reacquire an alliance that was permanently broken', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      currentAdventure: 'B',
      currentAdventureFrame: 12,
      pawnHexId: getAdventure('B').landmarkId,
      pawnInCamp: false,
      blockedAllies: ['apemenAlly'],
    })
    state.turnPhase = 'adventure'

    const result = advanceAdventure(state, 0, 1)

    expect(result.state.players[0].allies).not.toContain('apemenAlly')
    expect(result.state.players[0].allyUses.apemenAlly).toBe(0)
  })
})

describe('mid-adventure event soft-lock (#56)', () => {
  it('does not leave a dangling adventure phase when a drawn event card ejects the player', () => {
    // E frame 2 draws an Event Card; evt_05 (not allied) sends the player to Camp,
    // which nulls the adventure. The turn must not stay stuck in the adventure phase.
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      currentAdventure: 'E',
      currentAdventureFrame: 1,
      pawnHexId: getAdventure('E').landmarkId,
      pawnInCamp: false,
      allies: [],
    })
    state.turnPhase = 'adventure'
    state.eventDeck = ['evt_05', ...state.eventDeck.filter((c) => c !== 'evt_05')]

    const result = advanceAdventure(state, 0, 1)

    expect(result.state.players[0].currentAdventure).toBeNull()
    expect(result.state.turnPhase).toBe('endTurn')
    expect(result.exitedAdventure).toBe(true)
  })
})

describe('adventure loss-path fallbacks (#63/#64)', () => {
  it('loseItem tool costs a VP when the player has no tools (#63)', () => {
    // C frame 3 is a loseItem-tool frame.
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      currentAdventure: 'C',
      currentAdventureFrame: 2,
      tools: [],
      victoryPoints: 3,
    })
    state.turnPhase = 'adventure'

    const result = advanceAdventure(state, 0, 1)

    expect(result.state.players[0].victoryPoints).toBe(2)
  })

  it('loseItem tool keeps rifleAmmo in sync when a rifle is lost (#64)', () => {
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      currentAdventure: 'C',
      currentAdventureFrame: 2,
      tools: ['rifle', 'canoe'],
      rifleAmmo: [5],
    })
    state.turnPhase = 'adventure'

    const pending = advanceAdventure(state, 0, 1)
    const result = resolvePendingAdventure(pending.state, {
      type: 'resolveAdventureItemLoss',
      itemType: 'tool',
      itemId: 'rifle',
    })

    expect(result.players[0].tools).toEqual(['canoe'])
    expect(result.players[0].rifleAmmo).toEqual([])
  })

  it('caps the hand at 5 on an adventure frame draw (#65)', () => {
    // B frame 2 is a drawExperienceCard frame.
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      currentAdventure: 'B',
      currentAdventureFrame: 1,
      experienceCards: ['exp_01', 'exp_02', 'exp_03', 'exp_04', 'exp_05'],
    })
    state.turnPhase = 'adventure'
    state.experienceDeck = ['exp_06', 'exp_07']

    const result = advanceAdventure(state, 0, 1)

    expect(result.state.players[0].experienceCards).toHaveLength(5)
    expect(result.state.experienceDiscard.length).toBeGreaterThanOrEqual(1)
  })

  it('loseAmmo costs a VP per round when the player has no ammo (#63)', () => {
    // N frame 3 is a loseAmmo(1)-only frame.
    let state = makeTestState()
    state = equipPlayer(state, 0, {
      currentAdventure: 'N',
      currentAdventureFrame: 2,
      rifleAmmo: [],
      tools: [],
      victoryPoints: 3,
    })
    state.turnPhase = 'adventure'

    const result = advanceAdventure(state, 0, 1)

    expect(result.state.players[0].victoryPoints).toBe(2)
  })
})
