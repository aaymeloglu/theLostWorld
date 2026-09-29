import { describe, it, expect } from 'vitest'
import { createInitialGameState, type GameState } from '../gameState'
import { resolveTrackAction } from '../trackActions'
import { MOVEMENT_TRACK } from '../board'
import { getNeighbors } from '../hexMap'

/**
 * Helper: create a 2-player game state and move player 0 out of camp
 * so track actions take effect.
 */
function makeTestState(overrides?: Partial<GameState>): GameState {
  const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
  // Move player out of camp so actions are not skipped
  state.players[0].pawnInCamp = false
  state.players[0].pawnHexId = 'hex_1_0'
  state.turnPhase = 'resolveTrackAction'
  if (overrides) {
    Object.assign(state, overrides)
  }
  return state
}

/**
 * Helper: find the index of the first square with a given type.
 */
function squareIndexOfType(type: string): number {
  return MOVEMENT_TRACK.findIndex((s) => s.type === type)
}

// === Climb a Tree (section 5.31) ===

describe('Climb a Tree', () => {
  it('advances to moveOnPlateau (peeking is UI-only, no state change)', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('climbTree')

    const next = resolveTrackAction(state, { type: 'climbTree', targetHex: 'hex_2_0' })

    expect(next.turnPhase).toBe('moveOnPlateau')
    // State should be essentially unchanged aside from phase
    expect(next.players[0].experienceCards).toEqual([])
    expect(next.players[0].tools).toEqual([])
  })

  it('is skipped when pawn is in Camp', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('climbTree')
    state.players[0].pawnInCamp = true
    state.players[0].pawnHexId = 'camp'

    const next = resolveTrackAction(state)
    expect(next.turnPhase).toBe('moveOnPlateau')
  })
})

// === Find a Trail (section 5.32) ===

describe('Find a Trail', () => {
  it('sets extraTurn flag', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('findTrail')

    const next = resolveTrackAction(state)

    expect(next.extraTurn).toBe(1)
    expect(next.turnPhase).toBe('moveOnPlateau')
  })

  it('is skipped when pawn is in Camp (extraTurn stays false)', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('findTrail')
    state.players[0].pawnInCamp = true
    state.players[0].pawnHexId = 'camp'

    const next = resolveTrackAction(state)

    expect(next.extraTurn).toBe(0)
    expect(next.turnPhase).toBe('moveOnPlateau')
  })
})

// === Move a Creature (section 5.33) ===

describe('Move a Creature', () => {
  it('moves creature to an adjacent hex', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('moveCreature')
    // Place a creature on a known hex
    state.creaturePositions['pterodactyl'] = 'camp'
    const campNeighbors = getNeighbors('camp')
    expect(campNeighbors.length).toBeGreaterThan(0)
    const targetHex = campNeighbors[0]

    const next = resolveTrackAction(state, {
      type: 'moveCreature',
      creatureId: 'pterodactyl',
      targetHex,
    })

    expect(next.creaturePositions['pterodactyl']).toBe(targetHex)
    expect(next.turnPhase).toBe('moveOnPlateau')
  })

  it('throws if target hex is not adjacent to creature', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('moveCreature')
    state.creaturePositions['pterodactyl'] = 'camp'

    expect(() =>
      resolveTrackAction(state, {
        type: 'moveCreature',
        creatureId: 'pterodactyl',
        targetHex: 'hex_4_0', // far away, not adjacent to camp
      }),
    ).toThrow(/not legal/)
  })

  it('does not allow a creature to enter Camp', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('moveCreature')
    const sourceHex = getNeighbors('camp')[0]
    state.creaturePositions['tyrannosaurus'] = sourceHex

    expect(() =>
      resolveTrackAction(state, {
        type: 'moveCreature',
        creatureId: 'tyrannosaurus',
        targetHex: 'camp',
      }),
    ).toThrow(/not legal/)
  })

  it('does not allow a land creature to enter Central Lake', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('moveCreature')
    state.creaturePositions['tyrannosaurus'] = getNeighbors('centralLake')[0]

    expect(() =>
      resolveTrackAction(state, {
        type: 'moveCreature',
        creatureId: 'tyrannosaurus',
        targetHex: 'centralLake',
      }),
    ).toThrow(/not legal/)
  })

  it('does not allow the Elasmosaurus to leave its lake, lakeshore, and Marsh region', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('moveCreature')
    const lakeshore = getNeighbors('centralLake')[0]
    const inlandHex = getNeighbors(lakeshore).find(
      (hexId) =>
        hexId !== 'centralLake' &&
        hexId !== 'marsh' &&
        !getNeighbors('centralLake').includes(hexId),
    )
    expect(inlandHex).toBeDefined()
    state.creaturePositions['elasmosaurus'] = lakeshore

    expect(() =>
      resolveTrackAction(state, {
        type: 'moveCreature',
        creatureId: 'elasmosaurus',
        targetHex: inlandHex!,
      }),
    ).toThrow(/not legal/)
  })

  it('is skipped when pawn is in Camp', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('moveCreature')
    state.players[0].pawnInCamp = true
    state.players[0].pawnHexId = 'camp'
    state.creaturePositions['pterodactyl'] = 'camp'

    const next = resolveTrackAction(state, {
      type: 'moveCreature',
      creatureId: 'pterodactyl',
      targetHex: 'hex_1_0',
    })

    // Creature should NOT have moved
    expect(next.creaturePositions['pterodactyl']).toBe('camp')
    expect(next.turnPhase).toBe('moveOnPlateau')
  })
})

// === Experience (section 5.34) ===

describe('Experience', () => {
  it('draws a card from the deck and adds to player hand', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('experience')
    state.experienceDeck = ['exp_01', 'exp_02', 'exp_03']

    const next = resolveTrackAction(state)

    expect(next.players[0].experienceCards).toEqual(['exp_01'])
    expect(next.experienceDeck).toEqual(['exp_02', 'exp_03'])
    expect(next.turnPhase).toBe('moveOnPlateau')
  })

  it('is skipped when pawn is in Camp', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('experience')
    state.players[0].pawnInCamp = true
    state.players[0].pawnHexId = 'camp'
    state.experienceDeck = ['exp_01']

    const next = resolveTrackAction(state)

    expect(next.players[0].experienceCards).toEqual([])
    expect(next.experienceDeck).toEqual(['exp_01'])
  })

  it('shuffles discard into deck when deck is empty', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('experience')
    state.experienceDeck = []
    state.experienceDiscard = ['exp_10', 'exp_11', 'exp_12']

    const next = resolveTrackAction(state)

    // Player should have drawn one card
    expect(next.players[0].experienceCards).toHaveLength(1)
    // Discard should be empty (shuffled into deck)
    expect(next.experienceDiscard).toEqual([])
    // Remaining deck should have 2 cards (3 shuffled in, 1 drawn)
    expect(next.experienceDeck).toHaveLength(2)
  })

  it('does nothing if both deck and discard are empty', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('experience')
    state.experienceDeck = []
    state.experienceDiscard = []

    const next = resolveTrackAction(state)

    expect(next.players[0].experienceCards).toEqual([])
    expect(next.turnPhase).toBe('moveOnPlateau')
  })
})

// === Event (section 5.35) ===

describe('Event', () => {
  it('draws a non-immediate card and adds to player hand', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('event')
    state.eventDeck = ['evt_06', 'evt_07']

    const next = resolveTrackAction(state)

    expect(next.players[0].eventCards).toEqual(['evt_06'])
    expect(next.eventDeck).toEqual(['evt_07'])
    expect(next.turnPhase).toBe('moveOnPlateau')
  })

  it('draws an immediate (red) card, resolves it, and discards', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('event')
    state.players[0].pawnHexId = 'hex_1_0'
    state.players[0].pawnInCamp = false
    state.eventDeck = ['evt_05']

    const next = resolveTrackAction(state)

    // Immediate card should NOT be in hand
    expect(next.players[0].eventCards).toEqual([])
    // Card should be in discard
    expect(next.eventDiscard).toContain('evt_05')
    expect(next.players[0].pawnHexId).toBe('camp')
    expect(next.players[0].lostTurn).toBe(true)
    // "Return immediately to Camp and lose a turn": no plateau move follows.
    expect(next.turnPhase).toBe('endTurn')
  })

  it('ends plateau actions when evt_20 captures the expedition', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('event')
    state.eventDeck = ['evt_20']

    const next = resolveTrackAction(state)

    expect(next.players[0].capturedByApemen).toBe(true)
    expect(next.turnPhase).toBe('endTurn')
  })

  it('creates pending resolution for immediate event cards that require a follow-up choice', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('event')
    state.players[0].tools = ['camera', 'rifle']
    state.eventDeck = ['evt_15']

    const next = resolveTrackAction(state)

    expect(next.eventDiscard).toEqual(['evt_15'])
    expect(next.pendingEventResolution).toEqual({
      kind: 'loseNonWeaponTool',
      cardId: 'evt_15',
      playerIndex: 0,
    })
  })

  it('is skipped when pawn is in Camp', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('event')
    state.players[0].pawnInCamp = true
    state.players[0].pawnHexId = 'camp'
    state.eventDeck = ['evt_16']

    const next = resolveTrackAction(state)

    expect(next.players[0].eventCards).toEqual([])
    expect(next.eventDeck).toEqual(['evt_16'])
  })

  it('shuffles discard into deck when deck is empty', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('event')
    state.eventDeck = []
    // Use valid non-immediate card IDs
    state.eventDiscard = ['evt_06', 'evt_07']

    const next = resolveTrackAction(state)

    expect(next.players[0].eventCards).toHaveLength(1)
    expect(next.eventDiscard).toEqual([])
    expect(next.eventDeck).toHaveLength(1)
  })

  it('sets cardNotification with drawn card info', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('event')
    state.eventDeck = ['evt_05']
    state.players[0].pawnHexId = 'hex_1_0'
    state.players[0].pawnInCamp = false

    const next = resolveTrackAction(state)

    expect(next.cardNotification).not.toBeNull()
    expect(next.cardNotification!.cardType).toBe('event')
    expect(next.cardNotification!.cardId).toBe('evt_05')
    expect(next.cardNotification!.immediate).toBe(true)
    expect(next.cardNotification!.description).toContain('Return immediately to Camp')
  })
})

// === Find a Tool (section 5.36) ===

describe('Find a Tool', () => {
  it('draws from tool pile and adds to player tools', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('findTool')
    state.toolPile = ['binoculars', 'rope', 'canoe']

    const next = resolveTrackAction(state)

    expect(next.players[0].tools).toEqual(['binoculars'])
    expect(next.toolPile).toEqual(['rope', 'canoe'])
    expect(next.turnPhase).toBe('moveOnPlateau')
  })

  it('adds rifle ammo when drawing a Rifle', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('findTool')
    state.toolPile = ['rifle', 'binoculars']

    const next = resolveTrackAction(state)

    expect(next.players[0].tools).toEqual(['rifle'])
    expect(next.players[0].rifleAmmo).toEqual([5])
  })

  it('adds both logical tools when drawing a combined marker', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('findTool')
    state.toolPile = ['foodStores']

    const next = resolveTrackAction(state)

    expect(next.players[0].tools).toEqual(['foodStores', 'flashlight'])
    expect(next.cardNotification?.name).toBe('Food Stores & Flashlight')
  })

  it('is skipped when pawn is in Camp', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('findTool')
    state.players[0].pawnInCamp = true
    state.players[0].pawnHexId = 'camp'
    state.toolPile = ['binoculars']

    const next = resolveTrackAction(state)

    expect(next.players[0].tools).toEqual([])
    expect(next.toolPile).toEqual(['binoculars'])
  })

  it('has no effect when tool pile is empty', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('findTool')
    state.toolPile = []

    const next = resolveTrackAction(state)

    expect(next.players[0].tools).toEqual([])
    expect(next.turnPhase).toBe('moveOnPlateau')
  })

  it('tracks multiple rifles with separate ammo entries', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('findTool')
    state.players[0].tools = ['rifle']
    state.players[0].rifleAmmo = [5]
    state.toolPile = ['rifle']

    const next = resolveTrackAction(state)

    expect(next.players[0].tools).toEqual(['rifle', 'rifle'])
    expect(next.players[0].rifleAmmo).toEqual([5, 5])
  })
})

// === Max 5 Experience Cards rule (section 14.4) ===

describe('Max Experience Cards', () => {
  it('enforces the 5-card hand limit on the experience track square (#65)', () => {
    const state = makeTestState()
    state.players[0].movementTrackPosition = squareIndexOfType('experience')
    state.players[0].experienceCards = ['exp_01', 'exp_02', 'exp_03', 'exp_04', 'exp_05']
    state.experienceDeck = ['exp_06']

    const next = resolveTrackAction(state)

    expect(next.players[0].experienceCards).toHaveLength(5)
    // One card is returned to the discard to stay within the limit.
    expect(next.experienceDiscard.length).toBeGreaterThanOrEqual(1)
  })
})
