/**
 * Card decks and card play mechanics for Dinosaurs of the Lost World.
 *
 * Covers:
 * - Experience Cards (section 14): 26 cards with movement values and special abilities
 * - Event Cards (section 15): 34 cards with immediate or player-choice effects
 * - Drawing, playing, and discarding cards
 */

import type { GameState } from './gameState'
import eventCardsData from './eventCards.json'

// ---------------------------------------------------------------------------
// Experience Cards
// ---------------------------------------------------------------------------

export interface ExperienceCard {
  id: string              // 'exp_01' through 'exp_26'
  name: string
  movementValue: number   // can be used as die replacement (1-6)
  specialAbility?: string // 'reroll' or description of special ability
  canAddToBattle?: boolean  // "Add" cards can boost battle/chase rolls
  addValue?: number        // bonus to add
}

export const EXPERIENCE_CARDS: ExperienceCard[] = [
  // Movement value 1 (4 cards)
  { id: 'exp_01', name: 'Jungle Path', movementValue: 1, canAddToBattle: true, addValue: 3 },
  { id: 'exp_02', name: 'River Crossing', movementValue: 1, specialAbility: 'reroll' },
  { id: 'exp_03', name: 'Cliff Climb', movementValue: 1 },
  { id: 'exp_04', name: 'Cave Discovery', movementValue: 1, canAddToBattle: true, addValue: 2 },
  // Movement value 2 (5 cards)
  { id: 'exp_05', name: 'Swamp Traverse', movementValue: 2 },
  { id: 'exp_06', name: 'Ancient Trail', movementValue: 2, canAddToBattle: true, addValue: 2 },
  { id: 'exp_07', name: 'Fossil Find', movementValue: 2, specialAbility: 'reroll' },
  { id: 'exp_08', name: 'Volcanic Ash', movementValue: 2 },
  { id: 'exp_09', name: 'Hidden Spring', movementValue: 2, canAddToBattle: true, addValue: 1 },
  // Movement value 3 (5 cards)
  { id: 'exp_10', name: 'Raptor Tracks', movementValue: 3 },
  { id: 'exp_11', name: 'Mountain Pass', movementValue: 3, canAddToBattle: true, addValue: 1 },
  { id: 'exp_12', name: 'Dense Jungle', movementValue: 3, specialAbility: 'reroll' },
  { id: 'exp_13', name: 'Plateau Edge', movementValue: 3 },
  { id: 'exp_14', name: 'Nest Site', movementValue: 3, canAddToBattle: true, addValue: 2 },
  // Movement value 4 (5 cards)
  { id: 'exp_15', name: 'Quicksand Escape', movementValue: 4 },
  { id: 'exp_16', name: 'Tribal Contact', movementValue: 4, canAddToBattle: true, addValue: 1 },
  { id: 'exp_17', name: 'Waterfall Cave', movementValue: 4, specialAbility: 'reroll' },
  { id: 'exp_18', name: 'Lava Field', movementValue: 4 },
  { id: 'exp_19', name: 'Bone Yard', movementValue: 4 },
  // Movement value 5 (4 cards)
  { id: 'exp_20', name: 'Stampede Survival', movementValue: 5, canAddToBattle: true, addValue: 1 },
  { id: 'exp_21', name: 'Canyon Crossing', movementValue: 5 },
  { id: 'exp_22', name: 'Summit Reached', movementValue: 5, specialAbility: 'reroll' },
  { id: 'exp_23', name: 'River Rapids', movementValue: 5 },
  // Movement value 6 (3 cards)
  { id: 'exp_24', name: 'Legendary Discovery', movementValue: 6, canAddToBattle: true, addValue: 3 },
  { id: 'exp_25', name: 'Great Hunt', movementValue: 6 },
  { id: 'exp_26', name: 'Lost Temple', movementValue: 6, specialAbility: 'reroll' },
]

const EXPERIENCE_CARD_MAP: Record<string, ExperienceCard> = {}
for (const card of EXPERIENCE_CARDS) {
  EXPERIENCE_CARD_MAP[card.id] = card
}

export function getExperienceCard(id: string): ExperienceCard {
  const card = EXPERIENCE_CARD_MAP[id]
  if (!card) throw new Error(`Unknown experience card: ${id}`)
  return card
}

// ---------------------------------------------------------------------------
// Event Cards
// ---------------------------------------------------------------------------

export type EventEffect =
  | { type: 'gainVP'; amount: number }
  | { type: 'loseVP'; amount: number }
  | { type: 'gainAlly'; allyType: 'indianAlly' | 'apemenAlly' }
  | { type: 'loseAlly' }
  | { type: 'loseTurn' }
  | { type: 'loseTool' }
  | { type: 'moveCreature' }
  | { type: 'summonCreature'; creatureId: string }
  | { type: 'returnToCamp' }
  | { type: 'escapeItem'; escapeType: string }
  | { type: 'volcanoErupts' }
  | { type: 'drawExperienceCard' }
  | { type: 'exitAdventure' }
  | { type: 'custom'; description: string }

export interface EventCard {
  id: string              // 'evt_01' through 'evt_34'
  name: string
  description: string
  isImmediate: boolean    // red text = must play immediately; black = player choice
  isEscapeItem: boolean   // cards 21, 22, 23 are escape items
  effect: EventEffect
}

export const EVENT_CARDS: EventCard[] = eventCardsData.cards as EventCard[]

const EVENT_CARD_MAP: Record<string, EventCard> = {}
for (const card of EVENT_CARDS) {
  EVENT_CARD_MAP[card.id] = card
}

export function getEventCard(id: string): EventCard {
  const card = EVENT_CARD_MAP[id]
  if (!card) throw new Error(`Unknown event card: ${id}`)
  return card
}

// ---------------------------------------------------------------------------
// Deck Creation (shuffled)
// ---------------------------------------------------------------------------

import { shuffle } from './utils'

export function createExperienceDeck(): string[] {
  return shuffle(EXPERIENCE_CARDS.map((c) => c.id))
}

export function createEventDeck(): string[] {
  return shuffle(EVENT_CARDS.map((c) => c.id))
}

// ---------------------------------------------------------------------------
// Draw Cards
// ---------------------------------------------------------------------------

const MAX_EXPERIENCE_HAND_SIZE = 5

/**
 * Draw an experience card from the deck.
 * If deck is empty, reshuffles discard pile.
 * Enforces max hand size of 5 — auto-discards lowest movement value card.
 */
export function drawExperienceCard(state: GameState, playerIndex: number): GameState {
  const newState = structuredClone(state)
  const player = newState.players[playerIndex]

  // Reshuffle discard if deck is empty
  if (newState.experienceDeck.length === 0) {
    if (newState.experienceDiscard.length === 0) {
      // No cards available at all
      return newState
    }
    newState.experienceDeck = shuffle(newState.experienceDiscard)
    newState.experienceDiscard = []
  }

  const cardId = newState.experienceDeck.shift()!
  player.experienceCards.push(cardId)

  // Enforce max hand size
  if (player.experienceCards.length > MAX_EXPERIENCE_HAND_SIZE) {
    // Find the card with lowest movement value to discard
    let lowestIdx = 0
    let lowestValue = Infinity
    for (let i = 0; i < player.experienceCards.length; i++) {
      const card = getExperienceCard(player.experienceCards[i])
      if (card.movementValue < lowestValue) {
        lowestValue = card.movementValue
        lowestIdx = i
      }
    }
    const discarded = player.experienceCards.splice(lowestIdx, 1)[0]
    newState.experienceDiscard.push(discarded)
  }

  newState.gameLog.push(`${player.name} draws an experience card.`)
  return newState
}

/**
 * Draw an event card from the deck.
 * If immediate (red): resolves effect immediately and discards.
 * If black: adds to player's hand.
 */
export function drawEventCard(state: GameState, playerIndex: number): GameState {
  const newState = structuredClone(state)
  const player = newState.players[playerIndex]

  if (newState.eventDeck.length === 0) {
    if (newState.eventDiscard.length === 0) {
      return newState
    }
    newState.eventDeck = shuffle(newState.eventDiscard)
    newState.eventDiscard = []
  }

  const cardId = newState.eventDeck.shift()!
  const card = getEventCard(cardId)

  if (card.isImmediate) {
    // Resolve immediately
    applyEventEffect(newState, playerIndex, card)
    newState.eventDiscard.push(cardId)
    newState.gameLog.push(`${player.name} draws ${card.name} — resolved immediately!`)
  } else {
    // Add to hand
    player.eventCards.push(cardId)
    newState.gameLog.push(`${player.name} draws ${card.name}.`)
  }

  return newState
}

// ---------------------------------------------------------------------------
// Play Cards
// ---------------------------------------------------------------------------

/**
 * Play an experience card from the player's hand.
 * Returns the card to the discard pile.
 */
export function playExperienceCard(
  state: GameState,
  playerIndex: number,
  cardId: string,
  usage: 'movement' | 'special',
): GameState {
  const newState = structuredClone(state)
  const player = newState.players[playerIndex]

  const cardIdx = player.experienceCards.indexOf(cardId)
  if (cardIdx === -1) {
    throw new Error(`Player does not have experience card ${cardId}`)
  }

  const card = getExperienceCard(cardId)
  player.experienceCards.splice(cardIdx, 1)
  newState.experienceDiscard.push(cardId)

  if (usage === 'movement') {
    newState.gameLog.push(`${player.name} plays ${card.name} for movement value ${card.movementValue}.`)
  } else {
    newState.gameLog.push(`${player.name} plays ${card.name} for its special ability.`)
  }

  return newState
}

/**
 * Play an event card from the player's hand.
 * Escape item cards (21/22/23) are kept face-up as escape items.
 * Other cards are resolved and discarded.
 */
export function playEventCard(
  state: GameState,
  playerIndex: number,
  cardId: string,
): GameState {
  const newState = structuredClone(state)
  const player = newState.players[playerIndex]

  const cardIdx = player.eventCards.indexOf(cardId)
  if (cardIdx === -1) {
    throw new Error(`Player does not have event card ${cardId}`)
  }

  const card = getEventCard(cardId)
  player.eventCards.splice(cardIdx, 1)

  if (card.isEscapeItem) {
    // Escape item cards are kept by the player as escape items
    player.escapeItems.push(cardId)
    newState.gameLog.push(`${player.name} reveals ${card.name} — escape item acquired!`)
  } else {
    // Resolve effect and discard
    applyEventEffect(newState, playerIndex, card)
    newState.eventDiscard.push(cardId)
    newState.gameLog.push(`${player.name} plays ${card.name}.`)
  }

  return newState
}

// ---------------------------------------------------------------------------
// Event Effect Resolution
// ---------------------------------------------------------------------------

export function applyEventEffect(state: GameState, playerIndex: number, card: EventCard): void {
  const player = state.players[playerIndex]

  switch (card.effect.type) {
    case 'gainVP':
      player.victoryPoints += card.effect.amount
      break
    case 'loseVP':
      player.victoryPoints = Math.max(0, player.victoryPoints - card.effect.amount)
      break
    case 'gainAlly':
      if (!player.allies.includes(card.effect.allyType)) {
        player.allies.push(card.effect.allyType)
      }
      break
    case 'loseAlly':
      if (player.allies.length > 0) {
        player.allies.pop()
      }
      break
    case 'loseTurn':
      player.lostTurn = true
      break
    case 'loseTool':
      if (player.tools.length > 0) {
        player.tools.pop()
      }
      break
    case 'returnToCamp':
      player.pawnHexId = 'camp'
      player.pawnInCamp = true
      break
    case 'summonCreature':
      // Place creature near the player's current hex
      state.creaturePositions[card.effect.creatureId] = player.pawnHexId
      break
    case 'moveCreature':
      // This requires player interaction — flagged for UI to handle
      break
    case 'drawExperienceCard':
      // This would need to call drawExperienceCard, but we avoid recursion here.
      // The caller should handle this effect type.
      break
    case 'exitAdventure':
      player.currentAdventure = null
      player.currentAdventureFrame = 0
      break
    case 'volcanoErupts':
      // For solitaire: set a tight turn limit
      state.maxTurns = Math.min(state.maxTurns, state.turnNumber + 5)
      break
    case 'escapeItem':
      // Handled separately in playEventCard
      break
    case 'custom':
      // Custom effects are handled by the UI/game logic layer
      break
  }
}
