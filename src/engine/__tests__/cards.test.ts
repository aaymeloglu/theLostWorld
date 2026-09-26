import { describe, it, expect } from 'vitest'
import {
  EXPERIENCE_CARDS,
  EVENT_CARDS,
  createExperienceDeck,
  createEventDeck,
  drawExperienceCard,
  drawExperienceCardInPlace,
  drawEventCard,
  canPlayEventCard,
  playExperienceCard,
  playEventCard,
  resolvePendingEvent,
  applyExperienceCardSpecialInPlace,
} from '../cards'
import { createInitialGameState, type GameState, type PlayerState } from '../gameState'
import { getHex, getHexesByLandmarkId, getNeighbors } from '../hexMap'
import { revealTile } from '../exploration'

/**
 * Helper: create a test game state with real card decks.
 */
function makeTestState(): GameState {
  return createInitialGameState({
    playerCount: 2,
    aiPlayers: [],
    playerNames: ['Alice', 'Bob'],
  })
}

/**
 * Helper: give a player specific cards for testing.
 */
function withPlayerCards(
  state: GameState,
  playerIndex: number,
  overrides: Partial<PlayerState>,
): GameState {
  const players = state.players.map((p, i) =>
    i === playerIndex ? { ...p, ...overrides } : p,
  )
  return { ...state, players }
}

function revealTileAt(state: GameState, hexId: string, tileId: string): GameState {
  const prepared = structuredClone(state)
  delete prepared.revealedHexes[hexId]
  prepared.unexploredTileAssignments[hexId] = tileId
  return revealTile(prepared, hexId)
}

// ---------------------------------------------------------------------------
// Experience Cards Data
// ---------------------------------------------------------------------------

describe('Experience Cards data', () => {
  it('has 26 experience cards', () => {
    expect(EXPERIENCE_CARDS).toHaveLength(26)
  })

  it('all cards have unique IDs', () => {
    const ids = EXPERIENCE_CARDS.map((c) => c.id)
    expect(new Set(ids).size).toBe(26)
  })

  it('all cards have a movementValue between 1 and 6', () => {
    for (const card of EXPERIENCE_CARDS) {
      expect(card.movementValue).toBeGreaterThanOrEqual(1)
      expect(card.movementValue).toBeLessThanOrEqual(6)
    }
  })

  it('some cards have battle/chase add abilities', () => {
    const addCards = EXPERIENCE_CARDS.filter((c) => c.canAddToBattle)
    expect(addCards.length).toBeGreaterThan(0)
    for (const card of addCards) {
      expect(card.addValue).toBeGreaterThanOrEqual(1)
    }
  })

  it('some cards have re-roll ability', () => {
    const rerollCards = EXPERIENCE_CARDS.filter((c) => c.specialAbility === 'reroll')
    expect(rerollCards.length).toBeGreaterThan(0)
  })
})

describe('createExperienceDeck', () => {
  it('returns 26 card IDs', () => {
    const deck = createExperienceDeck()
    expect(deck).toHaveLength(26)
  })

  it('returns shuffled order (not always same as data order)', () => {
    // Run multiple times — at least one should differ from source order
    const sourceOrder = EXPERIENCE_CARDS.map((c) => c.id)
    let foundDifferent = false
    for (let i = 0; i < 10; i++) {
      const deck = createExperienceDeck()
      if (JSON.stringify(deck) !== JSON.stringify(sourceOrder)) {
        foundDifferent = true
        break
      }
    }
    expect(foundDifferent).toBe(true)
  })

  it('supports deterministic shuffling with an injected random source', () => {
    expect(createExperienceDeck(() => 0)).toEqual(
      createExperienceDeck(() => 0),
    )
  })
})

// ---------------------------------------------------------------------------
// Event Cards Data
// ---------------------------------------------------------------------------

describe('Event Cards data', () => {
  it('has 34 event cards', () => {
    expect(EVENT_CARDS).toHaveLength(34)
  })

  it('all cards have unique IDs', () => {
    const ids = EVENT_CARDS.map((c) => c.id)
    expect(new Set(ids).size).toBe(34)
  })

  it('cards 21, 22, 23 are escape items', () => {
    const escapeCards = EVENT_CARDS.filter((c) => c.isEscapeItem)
    expect(escapeCards.length).toBe(3)
    const escapeIds = escapeCards.map((c) => c.id)
    expect(escapeIds).toContain('evt_21')
    expect(escapeIds).toContain('evt_22')
    expect(escapeIds).toContain('evt_23')
  })

  it('has immediate (red) cards', () => {
    const immediateCards = EVENT_CARDS.filter((c) => c.isImmediate)
    expect(immediateCards.length).toBeGreaterThanOrEqual(10)
  })

  it('has non-immediate (black) cards', () => {
    const blackCards = EVENT_CARDS.filter((c) => !c.isImmediate)
    expect(blackCards.length).toBeGreaterThanOrEqual(10)
  })

  it('has a Volcano Erupts card', () => {
    const volcanoCards = EVENT_CARDS.filter(
      (c) => c.effect.type === 'volcanoAreaEvacuation',
    )
    expect(volcanoCards.length).toBe(1)
  })

  it('uses tile and adventure IDs that real exploration can produce', () => {
    const effectFor = (cardId: string) => EVENT_CARDS.find((card) => card.id === cardId)?.effect

    expect(effectFor('evt_01')).toMatchObject({ requiredHex: 'landmark-triceratops-hatchery' })
    expect(effectFor('evt_02')).toMatchObject({ requiredHex: 'landmark-stegosaurus-meadow' })
    expect(effectFor('evt_03')).toMatchObject({ requiredHex: 'landmark-iguanodon-glade' })
    expect(effectFor('evt_08')).toMatchObject({ adventureId: 'G' })
    expect(effectFor('evt_13')).toMatchObject({ requiredAdventureIds: ['A', 'K'] })
    expect(effectFor('evt_16')).toMatchObject({ ignoredUnlessDiscovered: 'landmark-lava-pit' })
    expect(effectFor('evt_22')).toMatchObject({ requiredHex: 'landmark-apetown' })
  })

  it('stores real rules text and typed effects for pictured cards', () => {
    const picturedCards = [
      ['evt_08', 'Lava Pit', 'adventureMoveBonus'],
      ['evt_11', 'Experience Card', 'choiceLoseExperienceOrReturnToCamp'],
      ['evt_13', 'Lakeshore hex', 'conditionalGainVP'],
      ['evt_15', 'non-weapon Tool', 'loseNonWeaponTool'],
      ['evt_21', 'Carnivorous Plant Patch', 'activateEscapeItem'],
      ['evt_25', 'Rocky Tract', 'avoidAttackWhileInRegion'],
      ['evt_27', 'same hex', 'stealFromExpedition'],
      ['evt_28', 'Bamboo Brake', 'craftBattleBonus'],
      ['evt_30', 'player on your right', 'forcedExpeditionMovement'],
    ] as const

    for (const [id, textSnippet, effectType] of picturedCards) {
      const card = EVENT_CARDS.find((entry) => entry.id === id)
      expect(card).toBeDefined()
      expect(card?.rulesText).toContain(textSnippet)
      expect(card?.effect.type).toBe(effectType)
    }

    expect(EVENT_CARDS.find((card) => card.id === 'evt_21')?.name).not.toBe('Lost Map')
    expect(EVENT_CARDS.find((card) => card.id === 'evt_25')?.name).not.toBe('Dinosaur Egg')
    expect(EVENT_CARDS.find((card) => card.id === 'evt_30')?.name).not.toBe('Survival Skills')
  })

  it('matches the printed full event deck', () => {
    const fullDeckExpectations = [
      ['evt_01', 'Triceratops Hatchery', 'summonDefenderCreature', false],
      ['evt_02', 'Stegosaurus Meadow', 'summonDefenderCreature', false],
      ['evt_03', 'Iguanodon Glade', 'summonDefenderCreature', false],
      ['evt_04', 'malaria', 'choiceLoseExperienceOrReturnToCamp', true],
      ['evt_05', 'Apemen steal your provisions', 'conditionalReturnToCampAndLoseTurn', true],
      ['evt_06', 'Capture Bothriolepis', 'conditionalGainVPWithTool', false],
      ['evt_07', 'Faithful guide Zambo', 'gainChosenToolAtHex', false],
      ['evt_08', 'Lava Pit', 'adventureMoveBonus', false],
      ['evt_09', 'lose your compass', 'persistentPlateauMovementPenalty', true],
      ['evt_10', 'Something is tracking you', 'choiceReturnToCampOrBattleCreature', true],
      ['evt_11', 'rumored jewels', 'choiceLoseExperienceOrReturnToCamp', true],
      ['evt_12', 'poisonous gas', 'craftGasBombs', false],
      ['evt_13', 'Lakeshore hex', 'conditionalGainVP', false],
      ['evt_14', 'Capture Mesosaurus', 'conditionalGainVPWithTool', false],
      ['evt_15', 'stampedes toward you', 'loseNonWeaponTool', true],
      ['evt_16', 'volcano erupts', 'volcanoAreaEvacuation', true],
      ['evt_17', 'Indians and Apemen war', 'interveneInAllyBattle', true],
      ['evt_18', 'poisonous moth attacks', 'conditionalToolAvoidsPenalty', true],
      ['evt_19', 'sacred burial grounds', 'forcedCreatureBattleLoseFutureAlliance', true],
      ['evt_20', 'captured by Apemen', 'capturedByApemen', true],
      ['evt_21', 'Carnivorous Plant Patch', 'activateEscapeItem', false],
      ['evt_22', 'Indian prince', 'activateEscapeItem', false],
      ['evt_23', 'balloon', 'activateEscapeItem', false],
      ['evt_24', 'Out of water', 'persistentWaterRequirement', true],
      ['evt_25', 'Crevices offer refuge', 'avoidAttackWhileInRegion', false],
      ['evt_26', 'Indians are being attacked', 'aidIndiansUnderAttack', true],
      ['evt_27', 'Sneak up on any other Expedition', 'stealFromExpedition', false],
      ['evt_28', 'Bamboo Brake', 'craftBattleBonus', false],
      ['evt_29', 'You are not alone', 'choiceReturnToCampOrRollEncounter', true],
      ['evt_30', 'Lost!', 'forcedExpeditionMovement', true],
      ['evt_31', 'tallest tree', 'peekUnexploredSites', true],
      ['evt_32', 'miraculous healing powers', 'conditionalGainVPAtHexWithAlly', false],
      ['evt_33', 'Pterodactyl swoops down', 'randomLoseVP', true],
      ['evt_34', 'Movement Track for the remainder', 'persistentNoTrackExperienceCards', true],
    ] as const

    for (const [id, textSnippet, effectType, isImmediate] of fullDeckExpectations) {
      const card = EVENT_CARDS.find((entry) => entry.id === id)
      expect(card).toBeDefined()
      expect(card?.rulesText).toContain(textSnippet)
      expect(card?.effect.type).toBe(effectType)
      expect(card?.isImmediate).toBe(isImmediate)
    }
  })
})

describe('createEventDeck', () => {
  it('returns 34 card IDs', () => {
    const deck = createEventDeck()
    expect(deck).toHaveLength(34)
  })

  it('supports deterministic shuffling with an injected random source', () => {
    expect(createEventDeck(() => 0.5)).toEqual(
      createEventDeck(() => 0.5),
    )
  })
})

// ---------------------------------------------------------------------------
// Draw Experience Card
// ---------------------------------------------------------------------------

describe('drawExperienceCard', () => {
  it('adds a card to the player hand and removes from deck', () => {
    let state = makeTestState()
    // Set a known deck
    state = { ...state, experienceDeck: ['exp_01', 'exp_02', 'exp_03'] }

    const result = drawExperienceCard(state, 0)
    expect(result.players[0].experienceCards).toContain('exp_01')
    expect(result.experienceDeck).not.toContain('exp_01')
    expect(result.experienceDeck).toHaveLength(2)
  })

  it('reshuffles discard pile when deck is empty', () => {
    let state = makeTestState()
    state = {
      ...state,
      experienceDeck: [],
      experienceDiscard: ['exp_05', 'exp_06', 'exp_07'],
    }

    const result = drawExperienceCard(state, 0)
    // Player should have drawn one card
    expect(result.players[0].experienceCards).toHaveLength(1)
    // Deck should have remaining cards from the reshuffled discard
    expect(result.experienceDeck.length + result.experienceDiscard.length).toBe(2)
  })

  it('enforces max hand size of 5 by auto-discarding lowest movement value', () => {
    let state = makeTestState()
    // Give player 5 cards already
    state = withPlayerCards(state, 0, {
      experienceCards: ['exp_01', 'exp_02', 'exp_03', 'exp_04', 'exp_05'],
    })
    state = { ...state, experienceDeck: ['exp_06', 'exp_07'] }

    const result = drawExperienceCard(state, 0)
    // Player should still have exactly 5 cards
    expect(result.players[0].experienceCards).toHaveLength(5)
    // One card should have been discarded
    expect(result.experienceDiscard.length).toBeGreaterThanOrEqual(1)
  })
})

describe('drawExperienceCardInPlace (#65)', () => {
  it('draws in place and returns the drawn card id', () => {
    const state = makeTestState()
    state.experienceDeck = ['exp_01', 'exp_02']

    const drawn = drawExperienceCardInPlace(state, 0)

    expect(drawn).toBe('exp_01')
    expect(state.players[0].experienceCards).toEqual(['exp_01'])
    expect(state.experienceDeck).toEqual(['exp_02'])
  })

  it('enforces the 5-card limit in place', () => {
    const state = withPlayerCards(makeTestState(), 0, {
      experienceCards: ['exp_01', 'exp_02', 'exp_03', 'exp_04', 'exp_05'],
    })
    state.experienceDeck = ['exp_06']

    drawExperienceCardInPlace(state, 0)

    expect(state.players[0].experienceCards).toHaveLength(5)
    expect(state.experienceDiscard.length).toBeGreaterThanOrEqual(1)
  })

  it('reshuffles the discard and returns null only when both are empty', () => {
    const state = makeTestState()
    state.experienceDeck = []
    state.experienceDiscard = ['exp_05', 'exp_06']

    const drawn = drawExperienceCardInPlace(state, 0)
    expect(drawn).not.toBeNull()

    state.experienceDeck = []
    state.experienceDiscard = []
    expect(drawExperienceCardInPlace(state, 0)).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// Draw Event Card
// ---------------------------------------------------------------------------

describe('drawEventCard', () => {
  it('adds a non-immediate (black) card to player hand', () => {
    let state = makeTestState()
    // Find a non-immediate card
    const blackCard = EVENT_CARDS.find((c) => !c.isImmediate)!
    state = { ...state, eventDeck: [blackCard.id, 'evt_02'] }

    const result = drawEventCard(state, 0)
    expect(result.players[0].eventCards).toContain(blackCard.id)
    expect(result.eventDeck).not.toContain(blackCard.id)
  })

  it('resolves an immediate (red) card on draw instead of adding to hand', () => {
    let state = makeTestState()
    // Find an immediate card that loses VP
    const immediateCard = EVENT_CARDS.find(
      (c) => c.isImmediate && c.effect.type === 'loseVP',
    )
    if (immediateCard) {
      state = { ...state, eventDeck: [immediateCard.id] }
      state = withPlayerCards(state, 0, { victoryPoints: 10 })

      const result = drawEventCard(state, 0)
      // Card should NOT be in player's hand
      expect(result.players[0].eventCards).not.toContain(immediateCard.id)
      // Card should be in discard pile
      expect(result.eventDiscard).toContain(immediateCard.id)
      // VP should have decreased
      expect(result.players[0].victoryPoints).toBeLessThan(10)
    }
  })

  it('creates a pending resolution for immediate cards that need more input', () => {
    let state = makeTestState()
    state = { ...state, eventDeck: ['evt_30'] }

    const result = drawEventCard(state, 0)

    expect(result.players[0].eventCards).not.toContain('evt_30')
    expect(result.eventDiscard).toContain('evt_30')
    expect(result.pendingEventResolution).toEqual({
      kind: 'forcedExpeditionMovement',
      cardId: 'evt_30',
      playerIndex: 0,
    })
  })

  it('creates a pending tool-loss resolution for evt_15', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, { tools: ['camera', 'rifle'] })
    state = { ...state, eventDeck: ['evt_15'] }

    const result = drawEventCard(state, 0)

    expect(result.eventDiscard).toContain('evt_15')
    expect(result.pendingEventResolution).toEqual({
      kind: 'loseNonWeaponTool',
      cardId: 'evt_15',
      playerIndex: 0,
    })
  })

  it('creates a pending resolution for evt_04 just like evt_11', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      experienceCards: ['exp_01', 'exp_02'],
    })
    state = { ...state, eventDeck: ['evt_04'] }

    const result = drawEventCard(state, 0)

    expect(result.pendingEventResolution).toEqual({
      kind: 'choiceLoseExperienceOrReturnToCamp',
      cardId: 'evt_04',
      playerIndex: 0,
    })
    expect(result.eventDiscard).toContain('evt_04')
  })

  it('resolves evt_05 immediately unless allied with the Apemen', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
    })
    state = { ...state, eventDeck: ['evt_05'] }

    const result = drawEventCard(state, 0)

    expect(result.players[0].pawnHexId).toBe('camp')
    expect(result.players[0].pawnInCamp).toBe(true)
    expect(result.players[0].lostTurn).toBe(true)
    expect(result.eventDiscard).toContain('evt_05')
  })

  it('ignores evt_05 when the player already has Apemen allies', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
      allies: ['apemenAlly'],
    })
    state = { ...state, eventDeck: ['evt_05'] }

    const result = drawEventCard(state, 0)

    expect(result.players[0].pawnHexId).toBe('hex_1_0')
    expect(result.players[0].lostTurn).toBe(false)
    expect(result.eventDiscard).toContain('evt_05')
  })

  it('applies the evt_09 plateau movement penalty immediately', () => {
    let state = makeTestState()
    state = { ...state, eventDeck: ['evt_09'] }

    const result = drawEventCard(state, 0)

    expect(result.players[0].plateauMovementPenalty).toBe(1)
    expect(result.eventDiscard).toContain('evt_09')
  })

  it('creates a pending choice for evt_10', () => {
    let state = makeTestState()
    state = { ...state, eventDeck: ['evt_10'] }

    const result = drawEventCard(state, 0)

    expect(result.pendingEventResolution).toEqual({
      kind: 'choiceReturnToCampOrBattleCreature',
      cardId: 'evt_10',
      playerIndex: 0,
    })
  })

  it('evacuates nearby expeditions when evt_16 is drawn after the Lava Pit is discovered', () => {
    let state = makeTestState()
    state = revealTileAt(state, 'hex_3_-1', 'landmark-lava-pit')
    state = withPlayerCards(state, 0, {
      pawnHexId: 'hex_3_-2',
      pawnInCamp: false,
    })
    state = withPlayerCards(state, 1, {
      pawnHexId: 'hex_4_-2',
      pawnInCamp: false,
    })
    state = {
      ...state,
      eventDeck: ['evt_16'],
    }

    const result = drawEventCard(state, 0)

    expect(result.players[0].pawnHexId).toBe('camp')
    expect(result.players[0].lostTurn).toBe(true)
    expect(result.players[1].pawnHexId).toBe('camp')
    expect(result.players[1].lostTurn).toBe(true)
  })

  it('creates a pending resolution for evt_17', () => {
    let state = makeTestState()
    state = { ...state, eventDeck: ['evt_17'] }

    const result = drawEventCard(state, 0)

    expect(result.pendingEventResolution).toEqual({
      kind: 'interveneInAllyBattle',
      cardId: 'evt_17',
      playerIndex: 0,
    })
  })

  it('returns the player to camp on evt_18 without a Pole', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
      tools: ['camera'],
    })
    state = { ...state, eventDeck: ['evt_18'] }

    const result = drawEventCard(state, 0)

    expect(result.players[0].pawnHexId).toBe('camp')
    expect(result.players[0].lostTurn).toBe(true)
  })

  it('captures the player on evt_20 unless they have Apemen allies', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
    })
    state = { ...state, eventDeck: ['evt_20'] }

    const result = drawEventCard(state, 0)

    expect(result.players[0].capturedByApemen).toBe(true)
    expect(result.eventDiscard).toContain('evt_20')
  })

  it('moves an evt_20 captive to discovered Apetown and exits their Adventure', () => {
    let state = makeTestState()
    state = revealTileAt(state, 'hex_2_0', 'landmark-apetown')
    state = withPlayerCards(state, 0, {
      pawnHexId: 'landmark-lava-pit',
      pawnInCamp: false,
      currentAdventure: 'G',
      currentAdventureFrame: 4,
      experienceCards: ['exp_01'],
    })
    state = { ...state, eventDeck: ['evt_20'] }

    const result = drawEventCard(state, 0)

    expect(result.players[0].pawnHexId).toBe('hex_2_0')
    expect(result.players[0].currentAdventure).toBeNull()
    expect(result.experienceDiscard).toContain('exp_01')
  })

  it('sets the evt_24 water requirement and exits the current adventure', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      pawnHexId: 'landmark-e',
      pawnInCamp: false,
      currentAdventure: 'E',
      currentAdventureFrame: 3,
    })
    state = { ...state, eventDeck: ['evt_24'] }

    const result = drawEventCard(state, 0)

    expect(result.players[0].mustEndTurnInWater).toBe(true)
    expect(result.players[0].currentAdventure).toBeNull()
    expect(result.players[0].currentAdventureFrame).toBe(0)
  })

  it('creates a pending resolution for evt_26', () => {
    let state = makeTestState()
    state = { ...state, eventDeck: ['evt_26'] }

    const result = drawEventCard(state, 0)

    expect(result.pendingEventResolution).toEqual({
      kind: 'aidIndiansUnderAttack',
      cardId: 'evt_26',
      playerIndex: 0,
    })
  })

  it('creates a pending resolution for evt_29', () => {
    let state = makeTestState()
    state = { ...state, eventDeck: ['evt_29'] }

    const result = drawEventCard(state, 0)

    expect(result.pendingEventResolution).toEqual({
      kind: 'choiceReturnToCampOrRollEncounter',
      cardId: 'evt_29',
      playerIndex: 0,
    })
  })

  it('creates a pending resolution for evt_31', () => {
    let state = makeTestState()
    state = { ...state, eventDeck: ['evt_31'] }

    const result = drawEventCard(state, 0)

    expect(result.pendingEventResolution).toEqual({
      kind: 'peekUnexploredSites',
      cardId: 'evt_31',
      playerIndex: 0,
    })
  })

  it('creates a pending resolution for evt_33', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, { victoryPoints: 6 })
    state = { ...state, eventDeck: ['evt_33'] }

    const result = drawEventCard(state, 0)

    expect(result.pendingEventResolution).toEqual({
      kind: 'randomLoseVP',
      cardId: 'evt_33',
      playerIndex: 0,
    })
  })

  it('blocks future movement-track Experience Card play after evt_34', () => {
    let state = makeTestState()
    state = { ...state, eventDeck: ['evt_34'] }

    const result = drawEventCard(state, 0)

    expect(result.players[0].cannotPlayTrackExperienceCards).toBe(true)
    expect(result.eventDiscard).toContain('evt_34')
  })
})

// ---------------------------------------------------------------------------
// Play Experience Card
// ---------------------------------------------------------------------------

describe('playExperienceCard', () => {
  it('removes card from hand and returns it to deck bottom', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      experienceCards: ['exp_01', 'exp_02'],
    })
    state = { ...state, experienceDeck: ['exp_10'] }

    const result = playExperienceCard(state, 0, 'exp_01', 'movement')
    expect(result.players[0].experienceCards).not.toContain('exp_01')
    expect(result.players[0].experienceCards).toContain('exp_02')
    // Card goes to discard, not back to deck
    expect(result.experienceDiscard).toContain('exp_01')
  })

  it('throws if card is not in player hand', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, { experienceCards: ['exp_02'] })

    expect(() => playExperienceCard(state, 0, 'exp_99', 'movement')).toThrow()
  })

  it('does not allow the generic special path to burn a card without modifying a roll', () => {
    const state = withPlayerCards(makeTestState(), 0, { experienceCards: ['exp_01'] })

    expect(() => playExperienceCard(state, 0, 'exp_01', 'special')).toThrow(
      'must modify a Movement, Battle, or Chase roll',
    )
    expect(state.players[0].experienceCards).toContain('exp_01')
  })

  it('consumes an Add card and modifies a Battle roll', () => {
    const state = withPlayerCards(makeTestState(), 0, { experienceCards: ['exp_01'] })

    const result = applyExperienceCardSpecialInPlace(
      state,
      0,
      { cardId: 'exp_01' },
      'battle',
      [2],
    )

    expect(result).toEqual({ rolls: [2], bonus: 3 })
    expect(state.players[0].experienceCards).not.toContain('exp_01')
    expect(state.experienceDiscard).toContain('exp_01')
  })

  it('consumes a reroll card and replaces the selected die', () => {
    const state = withPlayerCards(makeTestState(), 0, { experienceCards: ['exp_02'] })

    const result = applyExperienceCardSpecialInPlace(
      state,
      0,
      { cardId: 'exp_02', rerollDieIndex: 1, replacementRoll: 6 },
      'movement',
      [1, 2],
    )

    expect(result).toEqual({ rolls: [1, 6], bonus: 0 })
    expect(state.experienceDiscard).toContain('exp_02')
  })

  it('rejects Add cards on Movement rolls and all cards blocked by evt_34', () => {
    const addState = withPlayerCards(makeTestState(), 0, { experienceCards: ['exp_01'] })
    expect(() => applyExperienceCardSpecialInPlace(
      addState,
      0,
      { cardId: 'exp_01' },
      'movement',
      [2, 3],
    )).toThrow('Battle or Chase')

    const blockedState = withPlayerCards(makeTestState(), 0, {
      experienceCards: ['exp_02'],
      cannotPlayTrackExperienceCards: true,
    })
    expect(() => applyExperienceCardSpecialInPlace(
      blockedState,
      0,
      { cardId: 'exp_02', rerollDieIndex: 0, replacementRoll: 4 },
      'movement',
      [1, 2],
    )).toThrow('cannot play Experience Cards')
  })
})

// ---------------------------------------------------------------------------
// Play Event Card
// ---------------------------------------------------------------------------

describe('playEventCard', () => {
  it('resolves effect and discards the card', () => {
    let state = makeTestState()
    // Find a gainVP event card
    const vpCard = EVENT_CARDS.find(
      (c) => !c.isImmediate && c.effect.type === 'gainVP',
    )
    if (vpCard) {
      state = withPlayerCards(state, 0, {
        eventCards: [vpCard.id],
        victoryPoints: 5,
      })

      const result = playEventCard(state, 0, vpCard.id)
      expect(result.players[0].eventCards).not.toContain(vpCard.id)
      expect(result.players[0].victoryPoints).toBeGreaterThan(5)
      expect(result.eventDiscard).toContain(vpCard.id)
    }
  })

  it('escape item cards go face-up (not to discard)', () => {
    let state = makeTestState()
    // evt_21 is an escape item
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_21'],
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
    })
    state = {
      ...state,
      revealedHexes: {
        ...state.revealedHexes,
        hex_1_0: 'hazard-plant',
      },
    }

    const result = playEventCard(state, 0, 'evt_21')
    expect(result.players[0].eventCards).not.toContain('evt_21')
    // Escape item cards are kept by the player as escape items
    expect(result.players[0].escapeItems).toContain('evt_21')
    // Should NOT be in event discard
    expect(result.eventDiscard).not.toContain('evt_21')
  })

  it('only allows evt_21 in the Carnivorous Plant Patch', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_21'],
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
    })

    expect(() => playEventCard(state, 0, 'evt_21')).toThrow(
      'Card can only be played in Carnivorous Plant Patch',
    )
  })

  it('activates evt_21 as an escape item in the Carnivorous Plant Patch', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_21'],
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
    })
    state = {
      ...state,
      revealedHexes: {
        ...state.revealedHexes,
        hex_1_0: 'hazard-plant',
      },
    }

    const result = playEventCard(state, 0, 'evt_21')

    expect(result.players[0].eventCards).not.toContain('evt_21')
    expect(result.players[0].escapeItems).toContain('evt_21')
    expect(result.eventDiscard).not.toContain('evt_21')
  })

  it('only allows evt_25 while in Rocky Tract', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_25'],
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
    })

    expect(() => playEventCard(state, 0, 'evt_25')).toThrow(
      'Card can only be played in Rocky Tract',
    )
  })

  it('applies Rocky Tract attack protection when evt_25 is played there', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_25'],
      pawnHexId: 'rockyTract',
      pawnInCamp: false,
    })

    const result = playEventCard(state, 0, 'evt_25')

    expect(result.players[0].eventCards).not.toContain('evt_25')
    expect(result.players[0].protectedFromAttacksIn).toContain('rockyTract')
    expect(result.eventDiscard).toContain('evt_25')
  })

  it('only allows evt_08 while in the Lava Pit adventure', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_08'],
      currentAdventure: 'C',
      currentAdventureFrame: 2,
      pawnHexId: 'centralLake',
      pawnInCamp: false,
    })

    expect(() => playEventCard(state, 0, 'evt_08')).toThrow(
      'Card can only be played in the Lava Pit adventure',
    )
  })

  it('prompts for a one-to-six frame Lava Pit movement when evt_08 is played', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_08'],
      currentAdventure: 'G',
      currentAdventureFrame: 3,
      pawnHexId: 'landmark-lava-pit',
      pawnInCamp: false,
    })
    state.turnPhase = 'adventure'

    const result = playEventCard(state, 0, 'evt_08')

    expect(result.players[0].eventCards).not.toContain('evt_08')
    expect(result.pendingEventResolution).toEqual({
      kind: 'chooseAdventureMove',
      cardId: 'evt_08',
      playerIndex: 0,
      maxFrames: 6,
    })
    expect(result.turnPhase).toBe('resolveEvent')
    expect(result.eventDiscard).toContain('evt_08')
  })

  it('does not allow evt_08 to interrupt a Lava Pit battle', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_08'],
      currentAdventure: 'G',
      currentAdventureFrame: 4,
      pawnHexId: 'landmark-lava-pit',
      pawnInCamp: false,
    })
    state.turnPhase = 'combat'

    expect(() => playEventCard(state, 0, 'evt_08')).toThrow(
      'Card can only be played in the Lava Pit adventure',
    )
  })

  it('does not let evt_08 bypass a required Adventure Experience Card move', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_08'],
      experienceCards: ['exp_01'],
      currentAdventure: 'G',
      currentAdventureFrame: 3,
      adventureMoveRequirement: 'experienceCard',
      pawnHexId: 'landmark-lava-pit',
      pawnInCamp: false,
    })
    state.turnPhase = 'adventure'

    expect(canPlayEventCard(state, 0, 'evt_08')).toBe(false)
    expect(() => playEventCard(state, 0, 'evt_08')).toThrow(
      'An Experience Card must be played',
    )
  })

  it('only allows evt_13 after both required adventures and in a Lakeshore hex', () => {
    const centralLake = getHexesByLandmarkId('centralLake')
    const lakeshoreHex = getNeighbors(centralLake.id)
      .map((hexId) => getHex(hexId))
      .find((hex) => hex?.isLakeshore)?.id

    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_13'],
      completedAdventures: ['A'],
      pawnHexId: lakeshoreHex ?? 'hex_1_0',
      pawnInCamp: false,
    })

    expect(() => playEventCard(state, 0, 'evt_13')).toThrow(
      'Card requires completed adventures A and K in a Lakeshore hex',
    )
  })

  it('awards 4 VP when evt_13 is played after the required adventures in a Lakeshore hex', () => {
    const centralLake = getHexesByLandmarkId('centralLake')
    const lakeshoreHex = getNeighbors(centralLake.id)
      .map((hexId) => getHex(hexId))
      .find((hex) => hex?.isLakeshore)?.id

    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_13'],
      completedAdventures: ['A', 'K'],
      victoryPoints: 5,
      pawnHexId: lakeshoreHex ?? 'hex_1_0',
      pawnInCamp: false,
    })

    const result = playEventCard(state, 0, 'evt_13')

    expect(result.players[0].victoryPoints).toBe(9)
    expect(result.players[0].eventCards).not.toContain('evt_13')
    expect(result.eventDiscard).toContain('evt_13')
  })

  it('only allows evt_27 when sharing a non-camp hex and out of rifle ammunition', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_27'],
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
      rifleAmmo: [1],
      tools: ['rifle'],
    })
    state = withPlayerCards(state, 1, {
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
    })

    expect(() => playEventCard(state, 0, 'evt_27')).toThrow(
      'Card requires another expedition in the same non-camp hex and no rifle ammunition',
    )
  })

  it('creates a pending theft resolution for evt_27', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_27'],
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
      rifleAmmo: [],
    })
    state = withPlayerCards(state, 1, {
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
      escapeItems: ['evt_21'],
      victoryPoints: 6,
    })

    const result = playEventCard(state, 0, 'evt_27')

    expect(result.players[0].eventCards).not.toContain('evt_27')
    expect(result.pendingEventResolution).toEqual({
      kind: 'stealFromExpedition',
      cardId: 'evt_27',
      playerIndex: 0,
    })
    expect(result.eventDiscard).toContain('evt_27')
  })

  it('awards 2 VP for evt_06 with a Fish Tank at Central Lake', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_06'],
      tools: ['fishTank'],
      pawnHexId: 'centralLake',
      pawnInCamp: false,
      victoryPoints: 1,
    })

    const result = playEventCard(state, 0, 'evt_06')

    expect(result.players[0].victoryPoints).toBe(3)
    expect(result.eventDiscard).toContain('evt_06')
  })

  it('creates a pending tool choice when evt_07 is played at the Pinnacle', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_07'],
      pawnHexId: 'pinnacle',
      pawnInCamp: false,
    })

    const result = playEventCard(state, 0, 'evt_07')

    expect(result.pendingEventResolution).toEqual({
      kind: 'gainChosenToolAtHex',
      cardId: 'evt_07',
      playerIndex: 0,
    })
    expect(result.eventDiscard).toContain('evt_07')
  })

  it('creates a pending defender resolution when evt_01 is played at its landmark', () => {
    let state = makeTestState()
    state = revealTileAt(state, 'hex_2_0', 'landmark-triceratops-hatchery')
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_01'],
      pawnHexId: 'hex_2_0',
      pawnInCamp: false,
    })
    const result = playEventCard(state, 0, 'evt_01')

    expect(result.pendingEventResolution).toEqual({
      kind: 'summonDefenderCreature',
      cardId: 'evt_01',
      playerIndex: 0,
    })
  })

  it('crafts two Gas Bombs when evt_12 is played in the Marsh with a Hose', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_12'],
      pawnHexId: 'marsh',
      pawnInCamp: false,
      tools: ['hose'],
    })

    const result = playEventCard(state, 0, 'evt_12')

    expect(result.players[0].tools.filter((toolId) => toolId === 'gasBomb')).toHaveLength(2)
    expect(result.eventDiscard).toContain('evt_12')
  })

  it('adds Indian allies when evt_22 is played successfully in Apetown', () => {
    let state = makeTestState()
    state = revealTileAt(state, 'hex_2_0', 'landmark-apetown')
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_22'],
      pawnHexId: 'hex_2_0',
      pawnInCamp: false,
      tools: ['shovel'],
      allies: ['apemenAlly'],
      allyUses: { indianAlly: 0, apemenAlly: 3 },
    })

    const pending = playEventCard(state, 0, 'evt_22')
    expect(pending.pendingEventResolution?.kind).toBe('rescueIndianPrince')

    const result = resolvePendingEvent(pending, {
      type: 'resolveRescueIndianPrince',
      outcome: 'win',
      tradedToolId: 'shovel',
    })

    expect(result.players[0].tools).not.toContain('shovel')
    expect(result.players[0].allies).toContain('indianAlly')
    expect(result.players[0].allyUses.indianAlly).toBe(3)
    expect(result.players[0].escapeItems).toContain('evt_22')
  })

  it('keeps evt_22 unplayed when the Apemen battle is not won', () => {
    let state = makeTestState()
    state = revealTileAt(state, 'hex_2_0', 'landmark-apetown')
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_22'],
      pawnHexId: 'hex_2_0',
      pawnInCamp: false,
    })

    const pending = playEventCard(state, 0, 'evt_22')
    const result = resolvePendingEvent(pending, {
      type: 'resolveRescueIndianPrince',
      outcome: 'tie',
    })

    expect(result.players[0].eventCards).toContain('evt_22')
    expect(result.players[0].escapeItems).not.toContain('evt_22')
    expect(result.eventDiscard).not.toContain('evt_22')
  })

  it('requires an actual Tool for the evt_22 Apemen-allied trade', () => {
    let state = makeTestState()
    state = revealTileAt(state, 'hex_2_0', 'landmark-apetown')
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_22'],
      pawnHexId: 'hex_2_0',
      pawnInCamp: false,
      allies: ['apemenAlly'],
      allyUses: { indianAlly: 0, apemenAlly: 3 },
      tools: ['shovel'],
    })

    const pending = playEventCard(state, 0, 'evt_22')
    expect(() => resolvePendingEvent(pending, {
      type: 'resolveRescueIndianPrince',
      outcome: 'win',
      tradedToolId: 'camera',
    })).toThrow('A Tool must be traded')
  })

  it('cannot play evt_22 as an Apemen ally with no Tool to trade', () => {
    let state = makeTestState()
    state = revealTileAt(state, 'hex_2_0', 'landmark-apetown')
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_22'],
      pawnHexId: 'hex_2_0',
      pawnInCamp: false,
      allies: ['apemenAlly'],
      allyUses: { indianAlly: 0, apemenAlly: 3 },
      tools: [],
    })

    expect(canPlayEventCard(state, 0, 'evt_22')).toBe(false)
  })

  it('lets an Apemen ally abandon an unaffordable evt_22 rescue and keep the card', () => {
    // Saves made before the play check can already hold this pending rescue.
    let state = makeTestState()
    state = revealTileAt(state, 'hex_2_0', 'landmark-apetown')
    state = withPlayerCards(state, 0, {
      eventCards: [],
      pawnHexId: 'hex_2_0',
      pawnInCamp: false,
      allies: ['apemenAlly'],
      allyUses: { indianAlly: 0, apemenAlly: 3 },
      tools: [],
    })
    state = {
      ...state,
      turnPhase: 'resolveEvent',
      pendingEventResumePhase: 'endTurn',
      pendingEventResolution: { kind: 'rescueIndianPrince', cardId: 'evt_22', playerIndex: 0 },
    }

    const result = resolvePendingEvent(state, { type: 'resolveRescueIndianPrince', outcome: 'lose' })

    expect(result.pendingEventResolution).toBeNull()
    expect(result.turnPhase).toBe('endTurn')
    expect(result.players[0].eventCards).toEqual(['evt_22'])
    expect(result.players[0].allies).not.toContain('indianAlly')
  })

  it('stores two Bamboo Brake bow uses when evt_28 is played in the Bamboo Brake with no rifle ammunition', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_28'],
      pawnHexId: 'hex_2_-1',
      pawnInCamp: false,
      tools: [],
      rifleAmmo: [],
    })
    state = {
      ...state,
      revealedHexes: {
        ...state.revealedHexes,
        'hex_2_-1': 'hazard-bamboo',
      },
    }

    const result = playEventCard(state, 0, 'evt_28')

    expect(result.players[0].craftedBattleBonus).toEqual({
      sourceCardId: 'evt_28',
      remainingUses: 2,
    })
    expect(result.eventDiscard).toContain('evt_28')
  })

  it('awards 3 VP for evt_32 only in Indian Caves with Indian allies', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_32'],
      pawnHexId: 'indianCaves',
      pawnInCamp: false,
      allies: ['indianAlly'],
      victoryPoints: 2,
    })

    const result = playEventCard(state, 0, 'evt_32')

    expect(result.players[0].victoryPoints).toBe(5)
    expect(result.eventDiscard).toContain('evt_32')
  })
})

describe('resolvePendingEvent', () => {
  it('resolves evt_11 by discarding the chosen Experience Card', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      experienceCards: ['exp_01', 'exp_02'],
    })
    state = { ...state, eventDeck: ['evt_11'] }

    const pending = drawEventCard(state, 0)
    const result = resolvePendingEvent(pending, {
      type: 'resolveChoiceLoseExperienceOrReturnToCamp',
      choice: 'loseExperienceCard',
      experienceCardId: 'exp_01',
    })

    expect(result.players[0].experienceCards).toEqual(['exp_02'])
    expect(result.experienceDiscard).toContain('exp_01')
    expect(result.pendingEventResolution).toBeNull()
    expect(result.eventDiscard).toContain('evt_11')
  })

  it('resolves evt_15 by discarding the selected non-weapon tool', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      tools: ['camera', 'rifle'],
    })
    state = { ...state, eventDeck: ['evt_15'] }

    const pending = drawEventCard(state, 0)
    const result = resolvePendingEvent(pending, {
      type: 'resolveLoseNonWeaponTool',
      toolId: 'camera',
    })

    expect(result.players[0].tools).toEqual(['rifle'])
    expect(result.pendingEventResolution).toBeNull()
    expect(result.eventDiscard).toContain('evt_15')
  })

  it('resolves evt_15 with the standard VP fallback when no non-weapon tool exists', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      tools: ['rifle'],
      rifleAmmo: [5],
      victoryPoints: 3,
    })
    state = { ...state, eventDeck: ['evt_15'] }

    const pending = drawEventCard(state, 0)
    const result = resolvePendingEvent(pending, {
      type: 'resolveLoseNonWeaponTool',
      toolId: '',
    })

    expect(result.players[0].tools).toEqual(['rifle'])
    expect(result.players[0].victoryPoints).toBe(2)
    expect(result.pendingEventResolution).toBeNull()
  })

  it('resolves evt_07 by adding the chosen tool', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_07'],
      pawnHexId: 'pinnacle',
      pawnInCamp: false,
    })

    const pending = playEventCard(state, 0, 'evt_07')
    const result = resolvePendingEvent(pending, {
      type: 'resolveGainChosenToolAtHex',
      toolId: 'rifle',
    })

    expect(result.players[0].tools).toContain('rifle')
    expect(result.players[0].rifleAmmo).toEqual([5])
    expect(result.pendingEventResolution).toBeNull()
    expect(result.eventDiscard).toContain('evt_07')
  })

  it('resolves evt_07 combined-marker choices as both logical tools', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_07'],
      pawnHexId: 'pinnacle',
      pawnInCamp: false,
    })

    const pending = playEventCard(state, 0, 'evt_07')
    const result = resolvePendingEvent(pending, {
      type: 'resolveGainChosenToolAtHex',
      toolId: 'hose',
    })

    expect(result.players[0].tools).toEqual(['hose', 'protectiveClothing'])
  })

  it('resolves evt_01 by avoiding the next attack when the summoned defender wins', () => {
    let state = makeTestState()
    state = revealTileAt(state, 'hex_2_0', 'landmark-triceratops-hatchery')
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_01'],
      pawnHexId: 'hex_2_0',
      pawnInCamp: false,
    })
    state = {
      ...state,
      creaturePositions: {
        ...state.creaturePositions,
        stegosaurus: 'hex_2_1',
      },
    }

    const pending = playEventCard(state, 0, 'evt_01')
    const result = resolvePendingEvent(pending, {
      type: 'resolveSummonDefenderCreature',
      defenderCreatureId: 'stegosaurus',
      outcome: 'win',
    })

    expect(result.players[0].avoidNextAttack).toBe(true)
    expect(result.pendingEventResolution).toBeNull()
    expect(result.eventDiscard).toContain('evt_01')
  })

  it('resolves evt_10 by returning to camp and losing a turn', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
    })
    state = { ...state, eventDeck: ['evt_10'] }

    const pending = drawEventCard(state, 0)
    const result = resolvePendingEvent(pending, {
      type: 'resolveChoiceReturnToCampOrBattleCreature',
      choice: 'returnToCamp',
    })

    expect(result.players[0].pawnHexId).toBe('camp')
    expect(result.players[0].lostTurn).toBe(true)
    expect(result.eventDiscard).toContain('evt_10')
  })

  it('resolves evt_30 by moving the expedition and exiting its adventure', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
      currentAdventure: 'O',
      currentAdventureFrame: 4,
      experienceCards: ['exp_01', 'exp_02'],
    })
    state = { ...state, eventDeck: ['evt_30'] }

    const pending = drawEventCard(state, 0)
    const result = resolvePendingEvent(pending, {
      type: 'resolveForcedExpeditionMovement',
      targetHex: 'pinnacle',
    })

    expect(result.players[0].pawnHexId).toBe('pinnacle')
    expect(result.players[0].currentAdventure).toBeNull()
    expect(result.players[0].currentAdventureFrame).toBe(0)
    expect(result.players[0].experienceCards).toEqual([])
    expect(result.experienceDiscard).toEqual(expect.arrayContaining(['exp_01', 'exp_02']))
    expect(result.pendingEventResolution).toBeNull()
    expect(result.eventDiscard).toContain('evt_30')
  })

  it('resolves evt_27 by stealing an escape item and rolled VP', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_27'],
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
      rifleAmmo: [],
      victoryPoints: 2,
    })
    state = withPlayerCards(state, 1, {
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
      escapeItems: ['evt_21'],
      victoryPoints: 6,
    })

    const pending = playEventCard(state, 0, 'evt_27')
    const result = resolvePendingEvent(pending, {
      type: 'resolveStealFromExpedition',
      targetPlayerIndex: 1,
      stolenEscapeItemId: 'evt_21',
      vpRoll: 4,
    })

    expect(result.players[0].escapeItems).toContain('evt_21')
    expect(result.players[0].victoryPoints).toBe(6)
    expect(result.players[1].victoryPoints).toBe(2)
    expect(result.players[1].lostTurn).toBe(true)
    expect(result.pendingEventResolution).toBeNull()
    expect(result.eventDiscard).toContain('evt_27')
  })

  it('resolves evt_27 as a VP-only steal when the target has no eligible item', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      eventCards: ['evt_27'],
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
      rifleAmmo: [],
    })
    state = withPlayerCards(state, 1, {
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
      tools: ['rifle'],
      rifleAmmo: [5],
      escapeItems: [],
      victoryPoints: 3,
    })

    const pending = playEventCard(state, 0, 'evt_27')
    const result = resolvePendingEvent(pending, {
      type: 'resolveStealFromExpedition',
      targetPlayerIndex: 1,
      vpRoll: 5,
    })

    expect(result.players[0].victoryPoints).toBe(3)
    expect(result.players[1].victoryPoints).toBe(0)
    expect(result.pendingEventResolution).toBeNull()
  })

  it('resolves evt_17 with a loss by returning to camp and blocking the opposing alliance', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      tools: ['rifle'],
      rifleAmmo: [5],
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
    })
    state = { ...state, eventDeck: ['evt_17'] }

    const pending = drawEventCard(state, 0)
    const result = resolvePendingEvent(pending, {
      type: 'resolveInterveneInAllyBattle',
      chosenSide: 'indians',
      outcome: 'lose',
      aidMethod: 'rifle',
      rifleIndex: 0,
      lostToolId: 'rifle',
    })

    expect(result.players[0].pawnHexId).toBe('camp')
    expect(result.players[0].lostTurn).toBe(true)
    expect(result.players[0].blockedAllies).toContain('apemenAlly')
    expect(result.eventDiscard).toContain('evt_17')
  })

  it('requires evt_17 losers to lose a Tool, with the rule 16.3 VP fallback', () => {
    let withTool = makeTestState()
    withTool = withPlayerCards(withTool, 0, { tools: ['camera'] })
    withTool = { ...withTool, eventDeck: ['evt_17'] }
    const toolPending = drawEventCard(withTool, 0)

    expect(() => resolvePendingEvent(toolPending, {
      type: 'resolveInterveneInAllyBattle',
      chosenSide: 'indians',
      outcome: 'tie',
    })).toThrow('A Tool must be lost')

    let withoutTool = makeTestState()
    withoutTool = withPlayerCards(withoutTool, 0, { tools: [], victoryPoints: 2 })
    withoutTool = { ...withoutTool, eventDeck: ['evt_17'] }
    const vpPending = drawEventCard(withoutTool, 0)
    const result = resolvePendingEvent(vpPending, {
      type: 'resolveInterveneInAllyBattle',
      chosenSide: 'indians',
      outcome: 'lose',
    })

    expect(result.players[0].victoryPoints).toBe(1)
  })

  it('rejects Gas Bomb use for evt_17', () => {
    const state = { ...makeTestState(), eventDeck: ['evt_17'] }
    const pending = drawEventCard(state, 0)

    expect(() => resolvePendingEvent(pending, {
      type: 'resolveInterveneInAllyBattle',
      chosenSide: 'indians',
      outcome: 'win',
      aidMethod: 'gasBomb',
    } as never)).toThrow('Only Rifle ammunition')
  })

  it('resolves evt_19 by starting a forced Indian battle and blocking future Indian alliances', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      allies: ['indianAlly'],
    })
    state = { ...state, eventDeck: ['evt_19'] }

    const pending = drawEventCard(state, 0)
    const result = resolvePendingEvent(pending, {
      type: 'resolveForcedCreatureBattleLoseFutureAlliance',
      outcome: 'win',
    })

    expect(result.players[0].allies).not.toContain('indianAlly')
    expect(result.players[0].allyUses.indianAlly).toBe(0)
    expect(result.players[0].blockedAllies).toContain('indianAlly')
    expect(result.pendingCreatureAttack).toEqual({
      creatureId: 'indians',
      playerIndex: 0,
    })
    expect(result.eventDiscard).toContain('evt_19')
  })

  it('resolves evt_26 with a win by spending rifle ammo and gaining Indian allies', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      tools: ['rifle'],
      rifleAmmo: [5],
    })
    state = { ...state, eventDeck: ['evt_26'] }

    const pending = drawEventCard(state, 0)
    const result = resolvePendingEvent(pending, {
      type: 'resolveAidIndiansUnderAttack',
      creatureId: 'stegosaurus',
      outcome: 'win',
      aidMethod: 'rifle',
      rifleIndex: 0,
    })

    expect(result.players[0].allies).toContain('indianAlly')
    expect(result.players[0].allyUses.indianAlly).toBe(3)
    expect(result.players[0].rifleAmmo).toEqual([4])
    expect(result.pendingEventResolution).toBeNull()
    expect(result.eventDiscard).toContain('evt_26')
  })

  it('resolves evt_26 with a loss by entering chase', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      tools: ['rifle'],
      rifleAmmo: [5],
      pawnHexId: 'hex_1_0',
      pawnInCamp: false,
    })
    state = { ...state, eventDeck: ['evt_26'] }

    const pending = drawEventCard(state, 0)
    const result = resolvePendingEvent(pending, {
      type: 'resolveAidIndiansUnderAttack',
      creatureId: 'stegosaurus',
      outcome: 'lose',
      aidMethod: 'rifle',
      rifleIndex: 0,
    })

    expect(result.turnPhase).toBe('chase')
    expect(result.chaseState?.fleeingPlayerId).toBe(0)
    expect(result.chaseState?.pursuingCreatureId).toBe('stegosaurus')
    expect(result.players[0].rifleAmmo).toEqual([4])
    expect(result.pendingEventResolution).toBeNull()
    expect(result.eventDiscard).toContain('evt_26')
  })

  it('resolves evt_29 by awarding VP for a discovery result', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, { victoryPoints: 0 })
    state = { ...state, eventDeck: ['evt_29'] }

    const pending = drawEventCard(state, 0)
    const result = resolvePendingEvent(pending, {
      type: 'resolveChoiceReturnToCampOrRollEncounter',
      choice: 'rollEncounter',
      dieRoll: 6,
    })

    expect(result.players[0].victoryPoints).toBe(2)
    expect(result.pendingEventResolution).toBeNull()
    expect(result.eventDiscard).toContain('evt_29')
  })

  it('resolves evt_31 after privately inspecting up to five unexplored sites', () => {
    let state = makeTestState()
    state = { ...state, eventDeck: ['evt_31'] }
    const hexIds = Object.keys(state.unexploredTileAssignments).slice(0, 5)

    const pending = drawEventCard(state, 0)
    const result = resolvePendingEvent(pending, {
      type: 'resolvePeekUnexploredSites',
      hexIds,
    })

    expect(result.pendingEventResolution).toBeNull()
    expect(result.eventDiscard).toContain('evt_31')
  })

  it('resolves evt_33 by losing the rolled VP amount', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, { victoryPoints: 5 })
    state = { ...state, eventDeck: ['evt_33'] }

    const pending = drawEventCard(state, 0)
    const result = resolvePendingEvent(pending, {
      type: 'resolveRandomLoseVP',
      dieRoll: 4,
    })

    expect(result.players[0].victoryPoints).toBe(1)
    expect(result.pendingEventResolution).toBeNull()
    expect(result.eventDiscard).toContain('evt_33')
  })

  it('prevents Movement Track Experience Card play after evt_34 resolves', () => {
    let state = makeTestState()
    state = withPlayerCards(state, 0, {
      experienceCards: ['exp_01'],
      cannotPlayTrackExperienceCards: true,
    })
    state = {
      ...state,
      turnPhase: 'moveOnTrack',
    }

    expect(() => playExperienceCard(state, 0, 'exp_01', 'movement')).toThrow(
      'Player cannot play Experience Cards on the Movement Track',
    )
  })
})
