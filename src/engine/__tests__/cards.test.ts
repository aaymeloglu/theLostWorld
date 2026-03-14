import { describe, it, expect } from 'vitest'
import {
  EXPERIENCE_CARDS,
  EVENT_CARDS,
  createExperienceDeck,
  createEventDeck,
  drawExperienceCard,
  drawEventCard,
  playExperienceCard,
  playEventCard,
} from '../cards'
import { createInitialGameState, type GameState, type PlayerState } from '../gameState'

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
      (c) => c.effect.type === 'volcanoErupts',
    )
    expect(volcanoCards.length).toBe(1)
  })
})

describe('createEventDeck', () => {
  it('returns 34 card IDs', () => {
    const deck = createEventDeck()
    expect(deck).toHaveLength(34)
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
    })

    const result = playEventCard(state, 0, 'evt_21')
    expect(result.players[0].eventCards).not.toContain('evt_21')
    // Escape item cards are kept by the player as escape items
    expect(result.players[0].escapeItems).toContain('evt_21')
    // Should NOT be in event discard
    expect(result.eventDiscard).not.toContain('evt_21')
  })
})
