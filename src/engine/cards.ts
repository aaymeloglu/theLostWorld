/**
 * Card decks and card play mechanics for Dinosaurs of the Lost World.
 *
 * Covers:
 * - Experience Cards (section 14): 26 cards with movement values and special abilities
 * - Event Cards (section 15): 34 cards with immediate or player-choice effects
 * - Drawing, playing, and discarding cards
 */

import type { GameState, PendingEventResolution, TurnPhase } from './gameState'
import eventCardsData from './eventCards.json'
import {
  calculateCreatureStrength,
  getCreatureHomeHex,
  initializeChase,
  returnCreatureHome,
  summonCreatureToBattle,
} from './combat'
import { getHex, hexDistance, isWaterHex } from './hexMap'
import { expandToolMarker, SELECTABLE_TOOLS, spliceToolLot, type ToolId } from './tools'
import { consumeRifleClip, removeToolOrEndSolitaire, removeToolOrVP } from './losses'
import { exitCurrentAdventureInPlace } from './adventureExit'
import { getInteractionPlayerIndex } from './interaction'
import { grantAlly, removeAlly, toAllyType } from './allies'
import type { ExperienceSpecialPlay } from './combatTypes'
import { CREATURES, getCreatureByDiceRoll, type CreatureId } from './creatures'
import { canCreatureEnterHex } from './creatureMovement'
import { rollDice, rollSingleDie } from './dice'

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
  | { type: 'adventureMoveBonus'; adventureId: string; maxFrames: number }
  | { type: 'choiceLoseExperienceOrReturnToCamp' }
  | { type: 'choiceReturnToCampOrBattleCreature'; creatureSource: 'creatureChart' }
  | { type: 'conditionalGainVP'; amount: number; requiredAdventureIds: string[]; requiredLocation: 'lakeshore' }
  | { type: 'conditionalReturnToCampAndLoseTurn'; ignoredWhileAlliedTo: 'apemenAlly' | 'indianAlly' }
  | { type: 'conditionalGainVPWithTool'; amount: number; requiredTool: ToolId; allowedHexTypes: string[]; allowedHexes: string[] }
  | { type: 'gainChosenToolAtHex'; requiredHex: string }
  | { type: 'persistentPlateauMovementPenalty'; amount: number; minMovement: number }
  | { type: 'loseNonWeaponTool' }
  | { type: 'craftGasBombs'; requiredHex: string; requiredTool: ToolId; amount: number }
  | { type: 'volcanoAreaEvacuation'; sourceHex: string; radius: number; ignoredUnlessDiscovered: string }
  | { type: 'interveneInAllyBattle' }
  | { type: 'conditionalToolAvoidsPenalty'; requiredTool: ToolId }
  | { type: 'forcedCreatureBattleLoseFutureAlliance'; creatureId: string; allyType: 'indianAlly' | 'apemenAlly' }
  | { type: 'capturedByApemen' }
  | { type: 'activateEscapeItem'; requiredHex: string; adventureId: string; grantsAllyType?: 'indianAlly' | 'apemenAlly' }
  | { type: 'persistentWaterRequirement'; allowedHexTypes: string[] }
  | { type: 'avoidAttackWhileInRegion'; regionHex: string }
  | { type: 'stealFromExpedition'; requiresNoRifleAmmo: boolean }
  | { type: 'aidIndiansUnderAttack' }
  | { type: 'craftBattleBonus'; requiredHex: string; maxUses: number; requiresNoRifleAmmo: boolean }
  | { type: 'choiceReturnToCampOrRollEncounter'; table: 'evt_29' }
  | { type: 'forcedExpeditionMovement' }
  | { type: 'peekUnexploredSites'; count: number }
  | { type: 'conditionalGainVPAtHexWithAlly'; amount: number; requiredHex: string; allyType: 'indianAlly' | 'apemenAlly' }
  | { type: 'randomLoseVP' }
  | { type: 'persistentNoTrackExperienceCards' }
  | { type: 'summonDefenderCreature'; requiredHex: string; maxDistance: number }
  | { type: 'custom'; description: string }

export interface EventCard {
  id: string              // 'evt_01' through 'evt_34'
  name: string
  description: string
  rulesText?: string
  isImmediate: boolean    // red text = must play immediately; black = player choice
  isEscapeItem: boolean   // cards 21, 22, 23 are escape items
  effect: EventEffect
}

export const EVENT_CARDS: EventCard[] = eventCardsData.cards as EventCard[]

/**
 * Optional cards may be played during any phase of their owner's turn except
 * while an Event choice is already being resolved. This includes combat and
 * chase so cards whose printed condition is an attack can be used reactively.
 * The pending-resolution guard in advanceTurn prevents nested Event choices.
 */
export const EVENT_CARD_PLAY_PHASES: readonly TurnPhase[] = [
  'rollDice',
  'moveOnTrack',
  'resolveTrackAction',
  'moveOnPlateau',
  'combat',
  'chase',
  'adventure',
  'adventureEnd',
  'endTurn',
]

/** Optional cards whose printed text allows play only when ending the turn. */
const END_OF_TURN_EVENT_CARDS: readonly string[] = [
  'evt_06',
  'evt_07',
  'evt_12',
  'evt_13',
  'evt_14',
  'evt_21',
  'evt_22',
  'evt_23',
]

const EVENT_CARD_MAP: Record<string, EventCard> = {}
for (const card of EVENT_CARDS) {
  EVENT_CARD_MAP[card.id] = card
}

export function getEventCard(id: string): EventCard {
  const card = EVENT_CARD_MAP[id]
  if (!card) throw new Error(`Unknown event card: ${id}`)
  return card
}

const DISCOVERY_ESCAPE_ITEM_NAMES: Record<string, string> = {
  lostMap: 'Lost Map',
  tarpaulin: 'Tarpaulin',
  rope: 'Rope',
}

/** Display name for an Escape item: a discovery tile or a declared Event Card 21-23. */
export function getEscapeItemName(itemId: string): string {
  return DISCOVERY_ESCAPE_ITEM_NAMES[itemId] ?? EVENT_CARD_MAP[itemId]?.name ?? itemId
}

// ---------------------------------------------------------------------------
// Deck Creation (shuffled)
// ---------------------------------------------------------------------------

import { shuffle, reshuffleDeckIfEmpty, type RandomSource } from './utils'

export function createExperienceDeck(random: RandomSource = Math.random): string[] {
  return shuffle(EXPERIENCE_CARDS.map((c) => c.id), random)
}

export function createEventDeck(random: RandomSource = Math.random): string[] {
  return shuffle(EVENT_CARDS.map((c) => c.id), random)
}

// ---------------------------------------------------------------------------
// Draw Cards
// ---------------------------------------------------------------------------

export const MAX_EXPERIENCE_HAND_SIZE = 5

/**
 * Draw one Experience Card into a player's hand, mutating `state` in place.
 * Reshuffles the discard when the deck is empty, and enforces the 5-card hand
 * limit (rule 14.4). Returns the drawn card id, or null if no card was available.
 *
 * This is the single choke point every draw path must use so the limit and
 * reshuffle can never be bypassed (#65).
 */
export function drawExperienceCardInPlace(
  state: GameState,
  playerIndex: number,
  random: RandomSource = Math.random,
): string | null {
  const player = state.players[playerIndex]

  reshuffleDeckIfEmpty(state.experienceDeck, state.experienceDiscard, random)
  if (state.experienceDeck.length === 0) {
    return null
  }

  const cardId = state.experienceDeck.shift()!
  player.experienceCards.push(cardId)
  enforceExperienceHandLimit(state, player)
  return cardId
}

/**
 * Enforce the 5-card hand limit. Rule 14.4 lets the player return one card *of
 * his choice*; pending a UI prompt (Phase 19) we discard the lowest movement
 * value card as an interim heuristic.
 */
export function enforceExperienceHandLimit(
  state: GameState,
  player: GameState['players'][number],
): void {
  while (player.experienceCards.length > MAX_EXPERIENCE_HAND_SIZE) {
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
    state.experienceDiscard.push(discarded)
  }
}

/**
 * Draw an experience card from the deck (immutable wrapper around
 * {@link drawExperienceCardInPlace}).
 */
export function drawExperienceCard(
  state: GameState,
  playerIndex: number,
  random: RandomSource = Math.random,
): GameState {
  const newState = structuredClone(state)
  const drawn = drawExperienceCardInPlace(newState, playerIndex, random)
  if (drawn !== null) {
    newState.gameLog.push(`${newState.players[playerIndex].name} draws an experience card.`)
  }
  return newState
}

/**
 * Draw an event card from the deck.
 * If immediate (red): resolves effect immediately and discards.
 * If black: adds to player's hand.
 */
export function drawEventCard(
  state: GameState,
  playerIndex: number,
  random: RandomSource = Math.random,
  resumePhase: TurnPhase = state.turnPhase,
): GameState {
  const newState = structuredClone(state)
  drawEventCardInPlace(newState, playerIndex, random, resumePhase)
  return newState
}

/**
 * Mutating variant of drawEventCard. Use when the caller already owns a fresh
 * (cloned) state — e.g. mid-resolution inside an adventure frame.
 */
export function drawEventCardInPlace(
  state: GameState,
  playerIndex: number,
  random: RandomSource = Math.random,
  resumePhase: TurnPhase = state.turnPhase,
): void {
  const player = state.players[playerIndex]

  reshuffleDeckIfEmpty(state.eventDeck, state.eventDiscard, random)
  if (state.eventDeck.length === 0) {
    return
  }

  const cardId = state.eventDeck.shift()!
  const card = getEventCard(cardId)
  state.cardNotification = {
    cardType: 'event',
    playerIndex,
    cardId,
    name: card.name,
    description: card.rulesText ?? card.description,
    immediate: card.isImmediate,
  }
  const pendingResolution = card.isImmediate
    ? createPendingEventResolution(state, cardId, playerIndex, random)
    : null

  if (pendingResolution) {
    state.pendingEventResolution = pendingResolution
    state.pendingEventResumePhase = resumePhase
    state.turnPhase = 'resolveEvent'
    state.eventDiscard.push(cardId)
    state.gameLog.push(`${player.name} draws ${card.name}.`)
  } else if (card.isImmediate) {
    applyEventEffect(state, playerIndex, card)
    state.eventDiscard.push(cardId)
    state.gameLog.push(`${player.name} draws ${card.name}.`)
  } else {
    player.eventCards.push(cardId)
    // Optional (black) cards are kept face down until played (§15.2).
    state.gameLog.push(`${player.name} draws an Event Card.`)
  }
}

function createPendingEventResolution(
  state: GameState,
  cardId: string,
  playerIndex: number,
  random: RandomSource,
): PendingEventResolution | null {
  switch (cardId) {
    case 'evt_01':
    case 'evt_02':
    case 'evt_03':
      return {
        kind: 'summonDefenderCreature',
        cardId,
        playerIndex,
      }
    case 'evt_04':
    case 'evt_11':
      return {
        kind: 'choiceLoseExperienceOrReturnToCamp',
        cardId,
        playerIndex,
      }
    case 'evt_07':
      return {
        kind: 'gainChosenToolAtHex',
        cardId,
        playerIndex,
      }
    case 'evt_10':
      return {
        kind: 'choiceReturnToCampOrBattleCreature',
        cardId,
        playerIndex,
      }
    case 'evt_17':
      return {
        kind: 'interveneInAllyBattle',
        cardId,
        playerIndex,
      }
    case 'evt_19':
      return {
        kind: 'forcedCreatureBattleLoseFutureAlliance',
        cardId,
        playerIndex,
      }
    case 'evt_15':
      return {
        kind: 'loseNonWeaponTool',
        cardId,
        playerIndex,
      }
    case 'evt_26': {
      // The attacker is known before the player decides whether to help.
      const attackerCreatureId = rollIndiansAttacker(state, playerIndex, random)
      if (!attackerCreatureId) return null
      return {
        kind: 'aidIndiansUnderAttack',
        cardId,
        playerIndex,
        attackerCreatureId,
      }
    }
    case 'evt_29':
      return {
        kind: 'choiceReturnToCampOrRollEncounter',
        cardId,
        playerIndex,
      }
    case 'evt_31':
      return {
        kind: 'peekUnexploredSites',
        cardId,
        playerIndex,
      }
    case 'evt_33':
      return {
        kind: 'randomLoseVP',
        cardId,
        playerIndex,
      }
    case 'evt_27':
      return {
        kind: 'stealFromExpedition',
        cardId,
        playerIndex,
      }
    case 'evt_30':
      return rollLostMovement(state, playerIndex, random)
    default:
      return null
  }
}

export type PendingEventResolutionAction =
  | {
    type: 'resolveSummonDefenderCreature'
    /** null keeps the card for later instead of summoning. */
    defenderCreatureId: string | null
  }
  | {
    type: 'resolveGainChosenToolAtHex'
    toolId: ToolId
  }
  | {
    type: 'resolveChoiceLoseExperienceOrReturnToCamp'
    choice: 'loseExperienceCard'
    experienceCardId: string
  }
  | {
    type: 'resolveChoiceLoseExperienceOrReturnToCamp'
    choice: 'returnToCamp'
  }
  | {
    type: 'resolveChoiceReturnToCampOrBattleCreature'
    choice: 'returnToCamp'
  }
  | {
    type: 'resolveChoiceReturnToCampOrBattleCreature'
    choice: 'battleCreature'
  }
  | {
    type: 'resolveChoiceReturnToCampOrBattleCreature'
    choice: 'chooseIndiansOrApemen'
    creatureId: 'indians' | 'apemen'
  }
  | {
    type: 'resolveLoseNonWeaponTool'
    toolId: string
  }
  | {
    type: 'resolveInterveneInAllyBattle'
    /** 'none' stays out of the battle (only if allied with neither side). */
    side: 'indians' | 'apemen' | 'none'
    /** Spend a clip from this Rifle to add one die to the chosen side. */
    rifleIndex?: number
    /** The Tool given up if the chosen side loses or ties; picked before the roll. */
    lostToolId?: ToolId
  }
  | {
    type: 'resolveForcedCreatureBattleLoseFutureAlliance'
  }
  | {
    type: 'resolveStealFromExpedition'
    targetPlayerIndex: number
    stolenToolId?: string
    stolenEscapeItemId?: string
  }
  | {
    type: 'resolveAidIndiansUnderAttack'
    aid: 'none' | 'rifle' | 'gasBomb'
    rifleIndex?: number
  }
  | {
    type: 'resolveChoiceReturnToCampOrRollEncounter'
    choice: 'returnToCamp' | 'rollEncounter'
  }
  | {
    type: 'resolvePeekUnexploredSites'
    hexIds: string[]
  }
  | {
    type: 'resolveRandomLoseVP'
  }
  | {
    type: 'resolveForcedExpeditionMovement'
    targetHex: string
  }
  | {
    type: 'resolveChooseAdventureMove'
    frames: number
  }
  | {
    type: 'resolveRescueIndianPrince'
    choice: 'tradeTool'
    tradedToolId: ToolId
  }
  | {
    type: 'resolveRescueIndianPrince'
    choice: 'battleApemen' | 'keepCard'
  }

export function resolvePendingEvent(
  state: GameState,
  action: PendingEventResolutionAction,
  random: RandomSource = Math.random,
): GameState {
  const resolution = state.pendingEventResolution
  if (!resolution) {
    throw new Error('No pending event resolution to resolve')
  }

  const newState = structuredClone(state)
  const player = newState.players[resolution.playerIndex]
  const resumePhase = newState.pendingEventResumePhase ?? 'endTurn'

  const finishResolution = (discard = true): GameState => {
    if (discard && !newState.eventDiscard.includes(resolution.cardId)) {
      newState.eventDiscard.push(resolution.cardId)
    }
    newState.pendingEventResolution = null
    newState.pendingEventResumePhase = null
    if (newState.turnPhase === 'resolveEvent') {
      newState.turnPhase = resumePhase === 'resolveEvent' ? 'endTurn' : resumePhase
    }
    if (newState.turnPhase === 'adventure' && !player.currentAdventure) {
      newState.turnPhase = 'endTurn'
    }
    return newState
  }

  switch (resolution.kind) {
    case 'summonDefenderCreature': {
      if (action.type !== 'resolveSummonDefenderCreature') {
        throw new Error(`Action ${action.type} does not match pending event ${resolution.cardId}`)
      }

      // Keeping the card is always allowed. It is also the way out for saves
      // made when this card could be played without an attack in progress.
      if (action.defenderCreatureId === null) {
        newState.eventDiscard = newState.eventDiscard.filter((id) => id !== resolution.cardId)
        player.eventCards.push(resolution.cardId)
        newState.gameLog.push(`${player.name} keeps ${getEventCard(resolution.cardId).name} for later.`)
        return finishResolution(false)
      }
      const attack = newState.pendingCreatureAttack
      if (!attack || attack.playerIndex !== resolution.playerIndex) {
        throw new Error('A Creature must be attacking the expedition')
      }
      if (!getSummonableDefenders(state, resolution.playerIndex, resolution.cardId)
        .includes(action.defenderCreatureId as CreatureId)) {
        throw new Error(`${action.defenderCreatureId} cannot be summoned to this battle`)
      }

      // Rule 12.2 #2: the summoned Creature moves to the battle. Both sides roll
      // like any Creature (§8.5); the loser returns home (§12.2 #4).
      const hexId = player.pawnHexId
      const defenderId = action.defenderCreatureId as CreatureId
      newState.creaturePositions[defenderId] = hexId
      const defender = rollCreatureBattle(newState, defenderId, hexId, random)
      const attacker = rollCreatureBattle(newState, attack.creatureId as CreatureId, hexId, random)
      newState.gameLog.push(
        `${player.name} summons the ${CREATURES[defenderId].name}: ` +
        `${describeStrength(defender.base, [defender.roll])} vs ` +
        `${CREATURES[attack.creatureId as CreatureId].name} ${describeStrength(attacker.base, [attacker.roll])}.`,
      )

      if (defender.strength >= attacker.strength) {
        if (defender.strength > attacker.strength) returnCreatureHome(newState, attack.creatureId)
        // The attack is called off; show it as a battle result the player continues from.
        newState.combatSubPhase = 'result'
        newState.combatCreatureDieRoll = attacker.roll
        newState.lastCombatResult = {
          outcome: 'draw',
          creatureStrength: attacker.strength,
          expeditionStrength: 0,
          summonedDefender: { creatureId: defenderId, strength: defender.strength },
        }
        newState.gameLog.push(`The ${CREATURES[attack.creatureId as CreatureId].name} may not attack ${player.name}.`)
      } else {
        returnCreatureHome(newState, defenderId)
        newState.gameLog.push(`The ${CREATURES[defenderId].name} is beaten; the attack goes ahead.`)
      }
      return finishResolution()
    }

    case 'gainChosenToolAtHex': {
      if (action.type !== 'resolveGainChosenToolAtHex') {
        throw new Error(`Action ${action.type} does not match pending event ${resolution.cardId}`)
      }

      addToolToPlayer(player, action.toolId)
      return finishResolution()
    }

    case 'choiceLoseExperienceOrReturnToCamp': {
      if (action.type !== 'resolveChoiceLoseExperienceOrReturnToCamp') {
        throw new Error(`Action ${action.type} does not match pending event ${resolution.cardId}`)
      }

      if (action.choice === 'loseExperienceCard') {
        const cardIdx = player.experienceCards.indexOf(action.experienceCardId)
        if (cardIdx === -1) {
          throw new Error(`Player does not have experience card ${action.experienceCardId}`)
        }
        player.experienceCards.splice(cardIdx, 1)
        newState.experienceDiscard.push(action.experienceCardId)
      } else {
        sendPlayerToCamp(newState, resolution.playerIndex, true)
        newState.turnPhase = 'endTurn'
      }

      return finishResolution()
    }

    case 'choiceReturnToCampOrBattleCreature': {
      if (action.type !== 'resolveChoiceReturnToCampOrBattleCreature') {
        throw new Error(`Action ${action.type} does not match pending event ${resolution.cardId}`)
      }

      if (Boolean(resolution.awaitingIndiansOrApemen) !== (action.choice === 'chooseIndiansOrApemen')) {
        throw new Error(resolution.awaitingIndiansOrApemen
          ? 'Choose whether the Indians or the Apemen are tracking the expedition'
          : 'The Creature Chart has not called for an Indians or Apemen choice')
      }

      if (action.choice === 'returnToCamp') {
        sendPlayerToCamp(newState, resolution.playerIndex, true)
        newState.turnPhase = 'endTurn'
        return finishResolution()
      }

      if (action.choice === 'chooseIndiansOrApemen') {
        if (player.allies.includes(toAllyType(action.creatureId)!)) {
          throw new Error('An expedition cannot be attacked by its own Allies')
        }
        startEventCreatureBattle(newState, resolution.playerIndex, action.creatureId)
        return finishResolution()
      }

      // Rule 16.7: roll two dice on the Creature Chart.
      const chart = rollCreatureChart(random)
      if (chart.indiansOrApemen) {
        const choice = chooseIndiansOrApemenForPlayer(player)
        newState.gameLog.push(`${player.name} rolls ${chart.roll} on the Creature Chart: the Indians or Apemen.`)
        if (choice === 'choose') {
          newState.pendingEventResolution = { ...resolution, awaitingIndiansOrApemen: true }
          return newState
        }
        if (choice === null) {
          newState.gameLog.push(`${player.name} is allied with both, so nothing attacks.`)
          return finishResolution()
        }
        startEventCreatureBattle(newState, resolution.playerIndex, choice)
        return finishResolution()
      }
      if (!chart.creatureId) {
        newState.gameLog.push(`${player.name} rolls ${chart.roll} on the Creature Chart: nothing is tracking the expedition.`)
        return finishResolution()
      }
      newState.gameLog.push(
        `${player.name} rolls ${chart.roll} on the Creature Chart: the ${CREATURES[chart.creatureId].name} attacks!`,
      )
      startEventCreatureBattle(newState, resolution.playerIndex, chart.creatureId)
      return finishResolution()
    }

    case 'loseNonWeaponTool': {
      if (action.type !== 'resolveLoseNonWeaponTool') {
        throw new Error(`Action ${action.type} does not match pending event ${resolution.cardId}`)
      }

      const toolIdx = player.tools.findIndex(
        (toolId) => toolId === action.toolId && toolId !== 'rifle' && toolId !== 'gasBomb',
      )
      if (toolIdx === -1) {
        const hasNonWeaponTool = player.tools.some(
          (toolId) => toolId !== 'rifle' && toolId !== 'gasBomb',
        )
        if (hasNonWeaponTool) {
          throw new Error(`Player does not have non-weapon tool ${action.toolId}`)
        }
        if (player.tools.length === 0) {
          removeToolOrEndSolitaire(newState, resolution.playerIndex)
          return finishResolution()
        }
        player.victoryPoints = Math.max(0, player.victoryPoints - 1)
        return finishResolution()
      }

      removeToolOrVP(player, undefined, toolIdx)
      return finishResolution()
    }

    case 'interveneInAllyBattle': {
      if (action.type !== 'resolveInterveneInAllyBattle') {
        throw new Error(`Action ${action.type} does not match pending event ${resolution.cardId}`)
      }

      const alliedIndians = player.allies.includes('indianAlly')
      const alliedApemen = player.allies.includes('apemenAlly')
      if (alliedIndians && alliedApemen) {
        if (action.side !== 'none') {
          throw new Error('An expedition allied to both sides cannot intervene')
        }
        newState.gameLog.push(`${player.name} is allied to both sides and stays out of the battle.`)
        return finishResolution()
      }
      const requiredSide = alliedIndians ? 'indians' : alliedApemen ? 'apemen' : null
      if (requiredSide && action.side !== requiredSide) {
        throw new Error(`${player.name} must fight on the side of their ${CREATURES[requiredSide].name} Allies`)
      }
      if (action.side === 'none') {
        newState.gameLog.push(`${player.name} stays out of the battle.`)
        return finishResolution()
      }
      const side = action.side
      const addsDie = action.rifleIndex !== undefined
      if (!requiredSide && !addsDie) {
        throw new Error('Intervening takes one clip of Rifle ammunition')
      }
      if (addsDie) consumeRifleClip(player, action.rifleIndex!)
      if (player.tools.length > 0 && (!action.lostToolId || !player.tools.includes(action.lostToolId))) {
        throw new Error('Choose the Tool to lose if your side does not win')
      }

      const hexId = player.pawnHexId
      const indians = rollCreatureBattle(newState, 'indians', hexId, random)
      const apemen = rollCreatureBattle(newState, 'apemen', hexId, random)
      const expeditionDie = addsDie ? rollSingleDie(random) : 0
      const sideTotal = (side === 'indians' ? indians.strength : apemen.strength) + expeditionDie
      const otherTotal = side === 'indians' ? apemen.strength : indians.strength
      const describeSide = (fighter: 'indians' | 'apemen', rolled: { base: number; roll: number }) => {
        const joined = fighter === side && addsDie
        const dice = joined ? [rolled.roll, expeditionDie] : [rolled.roll]
        return `${CREATURES[fighter].name} ${describeStrength(rolled.base, dice)}${joined ? ` (with ${player.name}'s Rifle)` : ''}`
      }
      newState.gameLog.push(`${describeSide('indians', indians)} vs ${describeSide('apemen', apemen)}.`)

      // Regardless of the outcome the expedition may never ally with the other side.
      const opposingAlly = side === 'indians' ? 'apemenAlly' : 'indianAlly'
      if (!player.blockedAllies.includes(opposingAlly)) {
        player.blockedAllies.push(opposingAlly)
      }

      if (sideTotal > otherTotal) {
        grantAlly(player, side === 'indians' ? 'indianAlly' : 'apemenAlly')
        newState.gameLog.push(`${player.name}'s side wins the battle.`)
      } else {
        newState.gameLog.push(`${player.name}'s side ${sideTotal === otherTotal ? 'ties' : 'loses'} the battle.`)
        removeToolOrEndSolitaire(newState, resolution.playerIndex, action.lostToolId)
        if (newState.gameOver) return finishResolution()
        sendPlayerToCamp(newState, resolution.playerIndex, true)
        newState.turnPhase = 'endTurn'
      }

      return finishResolution()
    }

    case 'forcedCreatureBattleLoseFutureAlliance': {
      if (action.type !== 'resolveForcedCreatureBattleLoseFutureAlliance') {
        throw new Error(`Action ${action.type} does not match pending event ${resolution.cardId}`)
      }

      removeAlly(player, 'indianAlly')
      if (!player.blockedAllies.includes('indianAlly')) {
        player.blockedAllies.push('indianAlly')
      }
      startEventCreatureBattle(newState, resolution.playerIndex, 'indians')
      return finishResolution()
    }

    case 'stealFromExpedition': {
      if (action.type !== 'resolveStealFromExpedition') {
        throw new Error(`Action ${action.type} does not match pending event ${resolution.cardId}`)
      }

      const target = newState.players[action.targetPlayerIndex]
      if (!target || action.targetPlayerIndex === resolution.playerIndex) {
        throw new Error('Choose another expedition to raid')
      }
      if (
        target.pawnHexId !== player.pawnHexId ||
        target.pawnInCamp ||
        player.pawnInCamp
      ) {
        throw new Error('Target expedition must share the same non-camp hex')
      }

      if (action.stolenEscapeItemId) {
        const escapeIdx = target.escapeItems.indexOf(action.stolenEscapeItemId)
        if (escapeIdx === -1) {
          throw new Error(`Target does not have escape item ${action.stolenEscapeItemId}`)
        }
        target.escapeItems.splice(escapeIdx, 1)
        player.escapeItems.push(action.stolenEscapeItemId)
      } else if (action.stolenToolId) {
        const toolIdx = target.tools.findIndex(
          (toolId) => toolId === action.stolenToolId && toolId !== 'rifle' && toolId !== 'gasBomb',
        )
        if (toolIdx === -1) {
          throw new Error(`Target does not have non-weapon tool ${action.stolenToolId}`)
        }
        // A combined marker is stolen whole (§2.61).
        player.tools.push(...spliceToolLot(target.tools, toolIdx))
      }

      const vpRoll = rollSingleDie(random)
      const stolenVP = Math.min(vpRoll, target.victoryPoints)
      target.victoryPoints -= stolenVP
      player.victoryPoints += stolenVP
      target.lostTurn = true
      newState.gameLog.push(`${player.name} rolls ${vpRoll} and steals ${stolenVP} VP from ${target.name}.`)

      return finishResolution()
    }

    case 'rescueIndianPrince': {
      if (action.type !== 'resolveRescueIndianPrince') {
        throw new Error(`Action ${action.type} does not match pending event ${resolution.cardId}`)
      }

      // An abandoned rescue keeps the card in hand, so an Apemen ally with no
      // Tool to trade always has a legal way out.
      if (action.choice === 'keepCard') {
        player.eventCards.push(resolution.cardId)
        return finishResolution(false)
      }
      if (player.allies.includes('apemenAlly')) {
        if (action.choice !== 'tradeTool' || !player.tools.includes(action.tradedToolId)) {
          throw new Error('A Tool must be traded to rescue the Indian prince')
        }
        removeToolOrVP(player, action.tradedToolId)
        settleIndianPrinceRescue(newState, resolution.playerIndex, true)
        return finishResolution(false)
      }
      if (action.choice !== 'battleApemen') {
        throw new Error('Without an Apemen alliance the prince must be won in battle')
      }
      // The card rides on the battle and is settled when it ends (continueCombat).
      startEventCreatureBattle(newState, resolution.playerIndex, 'apemen', 'evt_22')
      newState.hasDeclaredAttackThisTurn = true
      newState.gameLog.push(`${player.name} attacks the Apemen to rescue the Indian prince.`)
      return finishResolution(false)
    }

    case 'chooseAdventureMove':
      throw new Error('Adventure movement choices are resolved by the turn machine')

    case 'forcedExpeditionMovement':
      // The move ends with the normal plateau arrival (tile reveal, hazard,
      // Watering Place), which lives in the turn machine.
      throw new Error('Lost! movement is resolved by the turn machine')

    case 'aidIndiansUnderAttack': {
      if (action.type !== 'resolveAidIndiansUnderAttack') {
        throw new Error(`Action ${action.type} does not match pending event ${resolution.cardId}`)
      }

      // Saves from before the attacker was rolled on draw roll it now.
      const attackerId = (resolution.attackerCreatureId
        ?? rollIndiansAttacker(newState, resolution.playerIndex, random)) as CreatureId | null
      if (!attackerId || action.aid === 'none') {
        if (attackerId) newState.gameLog.push(`${player.name} leaves the Indians to their fate.`)
        return finishResolution()
      }

      if (action.aid === 'gasBomb') {
        const gasBombIdx = player.tools.indexOf('gasBomb')
        if (gasBombIdx === -1) {
          throw new Error('Player does not have a Gas Bomb')
        }
        player.tools.splice(gasBombIdx, 1)
        grantAlly(player, 'indianAlly')
        newState.gameLog.push(`${player.name}'s Gas Bomb drives off the ${CREATURES[attackerId].name}.`)
        return finishResolution()
      }

      if (action.rifleIndex === undefined) {
        throw new Error('Aiding the Indians takes one clip of Rifle ammunition')
      }
      consumeRifleClip(player, action.rifleIndex)
      const hexId = player.pawnHexId
      const indians = rollCreatureBattle(newState, 'indians', hexId, random)
      const expeditionDie = rollSingleDie(random)
      const attacker = rollCreatureBattle(newState, attackerId, hexId, random)
      const indiansTotal = indians.strength + expeditionDie
      newState.gameLog.push(
        `Indians ${describeStrength(indians.base, [indians.roll, expeditionDie])} (with ${player.name}'s Rifle) vs ` +
        `${CREATURES[attackerId].name} ${describeStrength(attacker.base, [attacker.roll])}.`,
      )

      if (indiansTotal > attacker.strength) {
        grantAlly(player, 'indianAlly')
        newState.gameLog.push(`The ${CREATURES[attackerId].name} is driven off.`)
        return finishResolution()
      }

      const chased = initializeChase(newState, resolution.playerIndex, attackerId)
      chased.pendingEventResolution = null
      chased.pendingEventResumePhase = null
      if (!chased.eventDiscard.includes(resolution.cardId)) {
        chased.eventDiscard.push(resolution.cardId)
      }
      return chased
    }

    case 'choiceReturnToCampOrRollEncounter': {
      if (action.type !== 'resolveChoiceReturnToCampOrRollEncounter') {
        throw new Error(`Action ${action.type} does not match pending event ${resolution.cardId}`)
      }

      if (action.choice === 'returnToCamp') {
        sendPlayerToCamp(newState, resolution.playerIndex, true)
        newState.turnPhase = 'endTurn'
      } else {
        const dieRoll = rollSingleDie(random)
        newState.gameLog.push(`${player.name} rolls ${dieRoll}.`)
        switch (dieRoll) {
          case 2:
          case 4:
            player.victoryPoints += 1
            break
          case 6:
            player.victoryPoints += 2
            break
          case 1:
            startEventCreatureBattle(newState, resolution.playerIndex, 'tyrannosaurus')
            break
          case 3:
            startEventCreatureBattle(newState, resolution.playerIndex, 'stegosaurus')
            break
          case 5:
            startEventCreatureBattle(newState, resolution.playerIndex, 'phorusrhacos')
            break
          default:
            throw new Error(`Unsupported evt_29 die roll ${dieRoll}`)
        }
      }

      return finishResolution()
    }

    case 'peekUnexploredSites': {
      if (action.type !== 'resolvePeekUnexploredSites') {
        throw new Error(`Action ${action.type} does not match pending event ${resolution.cardId}`)
      }

      if (action.hexIds.length > 5) {
        throw new Error('evt_31 allows peeking at up to five unexplored sites')
      }

      for (const hexId of action.hexIds) {
        if (!(hexId in newState.unexploredTileAssignments)) {
          throw new Error(`Hex ${hexId} is not an unexplored site`)
        }
      }

      return finishResolution()
    }

    case 'randomLoseVP': {
      if (action.type !== 'resolveRandomLoseVP') {
        throw new Error(`Action ${action.type} does not match pending event ${resolution.cardId}`)
      }

      const dieRoll = rollSingleDie(random)
      const lost = Math.min(dieRoll, player.victoryPoints)
      player.victoryPoints -= lost
      newState.gameLog.push(`${player.name} rolls ${dieRoll} and loses ${lost} VP.`)
      return finishResolution()
    }
  }
}

function sendPlayerToCamp(
  state: GameState,
  playerIndex: number,
  loseTurn: boolean,
): void {
  const player = state.players[playerIndex]
  exitCurrentAdventureInPlace(state, playerIndex)
  player.pawnHexId = 'camp'
  player.pawnInCamp = true
  player.protectedFromAttacksIn = []
  if (loseTurn) {
    player.lostTurn = true
  }
}

/**
 * evt_30 Lost!: the player on the drawer's right (the previous seat) rolls one
 * die and moves the expedition that many hexes. In solitaire a second die gives
 * the direction for §17.4 movement and the player carries it out.
 */
export function rollLostMovement(
  state: GameState,
  playerIndex: number,
  random: RandomSource,
): Extract<PendingEventResolution, { kind: 'forcedExpeditionMovement' }> {
  const count = state.players.length
  const chooserIndex = state.solitaire ? playerIndex : (playerIndex - 1 + count) % count
  const distance = rollSingleDie(random)
  const directionDie = state.solitaire ? rollSingleDie(random) : undefined
  state.gameLog.push(state.solitaire
    ? `${state.players[playerIndex].name}'s expedition is lost: it wanders ${distance} ${distance === 1 ? 'hex' : 'hexes'}.`
    : `${state.players[chooserIndex].name} rolls ${distance} and moves ${state.players[playerIndex].name}'s lost expedition.`)
  return {
    kind: 'forcedExpeditionMovement',
    cardId: 'evt_30',
    playerIndex,
    distance,
    chooserIndex,
    ...(directionDie !== undefined ? { directionDie } : {}),
  }
}

function startEventCreatureBattle(
  state: GameState,
  playerIndex: number,
  creatureId: string,
  rescueCardId?: 'evt_22',
): void {
  summonCreatureToBattle(state, creatureId, playerIndex)
  state.pendingCreatureAttack = { creatureId, playerIndex, ...(rescueCardId ? { rescueCardId } : {}) }
  state.turnPhase = 'combat'
  state.combatSubPhase = 'creatureRoll'
  state.combatCreatureDieRoll = null
  // A win or draw hands back to whatever the Event interrupted, e.g. the
  // plateau move after an Event square (§16.5). Adventures resume through
  // their own frame logic in continueCombat.
  const resume = state.pendingEventResumePhase
  state.combatResumePhase = resume && resume !== 'adventure' && resume !== 'resolveEvent' ? resume : null
}

/** One Creature's battle strength in `hexId`: base (home if it lives there, §16.6) + one die. */
function rollCreatureBattle(
  state: GameState,
  creatureId: CreatureId,
  hexId: string,
  random: RandomSource,
): { base: number; roll: number; strength: number } {
  const creature = CREATURES[creatureId]
  const isHome = getCreatureHomeHex(state, creatureId) === hexId
  const roll = rollSingleDie(random)
  const base = calculateCreatureStrength(creature, 0, isHome)
  return { base, roll, strength: base + roll }
}

/** "5 + 3 + 6 = 14" for a journal line. */
function describeStrength(base: number, dice: number[]): string {
  return `${[base, ...dice].join(' + ')} = ${dice.reduce((total, die) => total + die, base)}`
}

/** Two dice on the Creature Chart: 2-9 name a Creature, 10 is Indians or Apemen, 11-12 nothing. */
function rollCreatureChart(random: RandomSource): {
  roll: number
  creatureId: CreatureId | null
  indiansOrApemen: boolean
} {
  const [first, second] = rollDice(random)
  const roll = first + second
  return roll === 10
    ? { roll, creatureId: null, indiansOrApemen: true }
    : { roll, creatureId: getCreatureByDiceRoll(roll), indiansOrApemen: false }
}

/**
 * Rule 16.7: on a Creature Chart 10 the roller picks the Indians or Apemen,
 * unless allied with one of them, in which case the other one comes. An
 * expedition allied with both cannot be attacked by either (§8.53).
 */
function chooseIndiansOrApemenForPlayer(
  player: GameState['players'][number],
): 'indians' | 'apemen' | 'choose' | null {
  const alliedIndians = player.allies.includes('indianAlly')
  const alliedApemen = player.allies.includes('apemenAlly')
  if (alliedIndians && alliedApemen) return null
  if (alliedIndians) return 'apemen'
  if (alliedApemen) return 'indians'
  return 'choose'
}

/**
 * evt_26: the Creature attacking the Indians, rolled on the Creature Chart. A
 * 10 can only be the Apemen, since the Indians are the ones under attack; 11-12
 * means nothing attacks and the card has no effect.
 */
function rollIndiansAttacker(
  state: GameState,
  playerIndex: number,
  random: RandomSource,
): CreatureId | null {
  const chart = rollCreatureChart(random)
  const attacker = chart.indiansOrApemen ? 'apemen' : chart.creatureId
  const name = state.players[playerIndex].name
  state.gameLog.push(attacker
    ? `${name} rolls ${chart.roll} on the Creature Chart: the ${CREATURES[attacker].name} attacks the Indians.`
    : `${name} rolls ${chart.roll} on the Creature Chart: nothing attacks the Indians.`)
  return attacker
}

/**
 * Creatures the Primeval Struggle card (evt_01-03) can summon against the
 * current attacker: any other Creature on the plateau within the card's range
 * of the landmark that can enter it.
 */
export function getSummonableDefenders(
  state: GameState,
  playerIndex: number,
  cardId: string,
): CreatureId[] {
  const card = getEventCard(cardId)
  const attack = state.pendingCreatureAttack
  if (card.effect.type !== 'summonDefenderCreature' || !attack) return []
  const maxDistance = card.effect.maxDistance
  const hexId = state.players[playerIndex].pawnHexId
  return (Object.entries(state.creaturePositions) as Array<[CreatureId, string]>)
    .filter(([creatureId, creatureHex]) => {
      const distance = hexDistance(creatureHex, hexId)
      return creatureId !== attack.creatureId &&
        distance >= 0 && distance <= maxDistance &&
        canCreatureEnterHex(creatureId, hexId)
    })
    .map(([creatureId]) => creatureId)
}

/** evt_22 after its battle (or Tool trade): grant the rescue on success, return the card otherwise. */
export function settleIndianPrinceRescue(state: GameState, playerIndex: number, rescued: boolean): void {
  const player = state.players[playerIndex]
  if (rescued) {
    grantAlly(player, 'indianAlly')
    if (!player.escapeItems.includes('evt_22')) player.escapeItems.push('evt_22')
    state.gameLog.push(`${player.name} rescues the Indian prince.`)
  } else {
    player.eventCards.push('evt_22')
    state.gameLog.push(`${player.name} fails to rescue the Indian prince and keeps the card.`)
  }
}

function addToolToPlayer(player: GameState['players'][number], toolId: ToolId): void {
  if (!SELECTABLE_TOOLS.includes(toolId) && toolId !== 'gasBomb') {
    throw new Error(`Unknown tool ${toolId}`)
  }

  player.tools.push(...expandToolMarker(toolId))
  if (toolId === 'rifle') {
    player.rifleAmmo.push(5)
  }
}

function playerHasNoRifleAmmo(player: GameState['players'][number]): boolean {
  return player.rifleAmmo.length === 0 || player.rifleAmmo.every((ammo) => ammo <= 0)
}

/**
 * Whether a Creature or rival expedition is attacking this expedition and the
 * battle has not been fought yet. A battle the expedition started itself (the
 * evt_22 rescue) is not an attack on it.
 */
function isAttackPending(state: GameState, playerIndex: number): boolean {
  const attack = state.pendingCreatureAttack
  if (
    state.turnPhase === 'combat' &&
    attack?.playerIndex === playerIndex &&
    !attack.rescueCardId &&
    (state.combatSubPhase === 'creatureRoll' || state.combatSubPhase === 'weaponSelect')
  ) {
    return true
  }
  const combat = state.pendingExpeditionCombat
  return combat?.defenderIndex === playerIndex &&
    (combat.subPhase === 'attackerWeapons' || combat.subPhase === 'defenderWeapons')
}

/** evt_25: the pending attack is called off; the battle goes to its result as a no-contest. */
function avoidPendingAttack(state: GameState, playerIndex: number): void {
  const player = state.players[playerIndex]
  const attack = state.pendingCreatureAttack
  if (attack?.playerIndex === playerIndex && state.turnPhase === 'combat') {
    state.combatSubPhase = 'result'
    state.lastCombatResult = { outcome: 'draw', creatureStrength: 0, expeditionStrength: 0, avoided: true }
    const creatureName = CREATURES[attack.creatureId as CreatureId]?.name ?? 'The creature'
    state.gameLog.push(`${player.name} takes refuge in the crevices; the ${creatureName} cannot reach them.`)
    return
  }
  const combat = state.pendingExpeditionCombat
  if (combat?.defenderIndex === playerIndex) {
    combat.subPhase = 'result'
    combat.result = {
      outcome: 'draw',
      attackerStrength: 0,
      defenderStrength: 0,
      winnerIndex: null,
      loserIndex: null,
      avoided: true,
    }
    state.gameLog.push(
      `${player.name} takes refuge in the crevices; ${state.players[combat.attackerIndex].name} cannot reach them.`,
    )
  }
}

function isPlayerAtRequiredHex(state: GameState, player: GameState['players'][number], requiredHex: string): boolean {
  return player.pawnHexId === requiredHex || state.revealedHexes[player.pawnHexId] === requiredHex
}

function isPlayerOnWaterHex(state: GameState, player: GameState['players'][number]): boolean {
  return isWaterHex(player.pawnHexId) || state.revealedHexes[player.pawnHexId] === 'centralLake'
}

function findRevealedHexForTile(state: GameState, tileId: string): string | null {
  return (
    Object.entries(state.revealedHexes).find(([, revealedTileId]) => revealedTileId === tileId)?.[0] ??
    null
  )
}


export function canPlayEventCard(
  state: GameState,
  playerIndex: number,
  cardId: string,
): boolean {
  const player = state.players[playerIndex]
  const card = getEventCard(cardId)

  if (player.capturedByApemen || card.isImmediate || !player.eventCards.includes(cardId)) {
    return false
  }
  if (
    END_OF_TURN_EVENT_CARDS.includes(cardId) &&
    (state.turnPhase !== 'endTurn' || state.currentPlayerIndex !== playerIndex)
  ) {
    return false
  }

  switch (card.effect.type) {
    case 'summonDefenderCreature':
      // "If you are attacked ... you may first summon": only against a Creature
      // attack on this expedition, before the attacker's strength is rolled.
      return (
        isPlayerAtRequiredHex(state, player, card.effect.requiredHex) &&
        state.turnPhase === 'combat' &&
        state.combatSubPhase === 'creatureRoll' &&
        state.pendingCreatureAttack?.playerIndex === playerIndex &&
        !state.pendingCreatureAttack.rescueCardId &&
        getSummonableDefenders(state, playerIndex, cardId).length > 0
      )
    case 'adventureMoveBonus':
      return (
        state.turnPhase === 'adventure' &&
        player.currentAdventure === card.effect.adventureId &&
        player.adventureMoveRequirement !== 'experienceCard'
      )
    case 'conditionalGainVP':
      return (
        card.effect.requiredAdventureIds.every((adventureId) =>
          player.completedAdventures.includes(adventureId),
        ) &&
        getHex(player.pawnHexId)?.isLakeshore === true
      )
    case 'conditionalGainVPWithTool': {
      const hex = getHex(player.pawnHexId)
      return (
        player.tools.includes(card.effect.requiredTool) &&
        (
          card.effect.allowedHexes.includes(player.pawnHexId) ||
          card.effect.allowedHexTypes.some((hexType) =>
            hexType === 'lakeshore' ? hex?.isLakeshore === true : hex?.landmarkId === hexType,
          )
        )
      )
    }
    case 'gainChosenToolAtHex':
      return player.pawnHexId === card.effect.requiredHex
    case 'craftGasBombs':
      return player.pawnHexId === card.effect.requiredHex && player.tools.includes(card.effect.requiredTool)
    case 'conditionalGainVPAtHexWithAlly':
      return player.pawnHexId === card.effect.requiredHex && player.allies.includes(card.effect.allyType)
    case 'stealFromExpedition':
      return (
        !player.pawnInCamp &&
        state.players.some((otherPlayer, otherIndex) =>
          otherIndex !== playerIndex &&
          !otherPlayer.pawnInCamp &&
          otherPlayer.pawnHexId === player.pawnHexId,
        ) &&
        playerHasNoRifleAmmo(player)
      )
    case 'activateEscapeItem':
      // evt_22: an Apemen ally can only rescue the prince by trading a Tool, so
      // without one the card would open a resolution nobody can complete.
      if (card.id === 'evt_22' && player.allies.includes('apemenAlly') && player.tools.length === 0) {
        return false
      }
      // Fighting the Apemen for the prince is the expedition's attack this
      // turn, so a failed rescue can't be retried until a later turn.
      if (card.id === 'evt_22' && !player.allies.includes('apemenAlly') && state.hasDeclaredAttackThisTurn) {
        return false
      }
      return isPlayerAtRequiredHex(state, player, card.effect.requiredHex)
    case 'craftBattleBonus':
      // Made "instead of making a Movement Track dice-roll", so only before it.
      return (
        state.turnPhase === 'rollDice' &&
        state.currentPlayerIndex === playerIndex &&
        isPlayerAtRequiredHex(state, player, card.effect.requiredHex) &&
        playerHasNoRifleAmmo(player)
      )
    case 'avoidAttackWhileInRegion':
      // "Play this card to avoid any attack while in the Rocky Tract hex": a
      // response to one attack in progress, not a standing immunity.
      return player.pawnHexId === card.effect.regionHex && isAttackPending(state, playerIndex)
    default:
      return true
  }
}

export function canPlayEventCardNow(
  state: GameState,
  playerIndex: number,
  cardId: string,
): boolean {
  return (
    !state.gameOver &&
    !state.pendingEventResolution &&
    !state.pendingAdventureResolution &&
    !state.pendingTrade &&
    !state.pendingToolLoss &&
    getInteractionPlayerIndex(state) === playerIndex &&
    EVENT_CARD_PLAY_PHASES.includes(state.turnPhase) &&
    canPlayEventCard(state, playerIndex, cardId)
  )
}

function assertPlayableEventCard(
  state: GameState,
  playerIndex: number,
  card: EventCard,
): void {
  if (canPlayEventCard(state, playerIndex, card.id)) {
    return
  }
  // Only the timing is wrong if the card would be playable at the end of the turn.
  if (
    END_OF_TURN_EVENT_CARDS.includes(card.id) &&
    canPlayEventCard({ ...state, turnPhase: 'endTurn', currentPlayerIndex: playerIndex }, playerIndex, card.id)
  ) {
    throw new Error('Card can only be played when ending your turn')
  }

  switch (card.effect.type) {
    case 'adventureMoveBonus':
      if (state.players[playerIndex].adventureMoveRequirement === 'experienceCard') {
        throw new Error('An Experience Card must be played before Expert Geologist can be used')
      }
      throw new Error('Card can only be played in the Lava Pit adventure')
    case 'conditionalGainVP':
      throw new Error('Card requires completed adventures A and K in a Lakeshore hex')
    case 'summonDefenderCreature':
      throw new Error('Card can only be played at its landmark when a Creature attacks and another Creature is in range')
    case 'conditionalGainVPWithTool':
      throw new Error('Card requires the correct tool and a matching capture hex')
    case 'gainChosenToolAtHex':
      throw new Error('Card can only be played in the Pinnacle hex')
    case 'craftGasBombs':
      throw new Error('Card requires ending the turn in the Marsh with a Hose')
    case 'conditionalGainVPAtHexWithAlly':
      throw new Error('Card requires Indian Caves and the matching ally')
    case 'stealFromExpedition':
      throw new Error('Card requires another expedition in the same non-camp hex and no rifle ammunition')
    case 'activateEscapeItem': {
      const requiredHexName = {
        'hazard-plant': 'Carnivorous Plant Patch',
        'landmark-apetown': 'Apetown',
        indianCaves: 'Indian Caves',
      }[card.effect.requiredHex] ?? card.effect.requiredHex
      throw new Error(`Card can only be played in ${requiredHexName}`)
    }
    case 'craftBattleBonus':
      throw new Error('Card can only be played before rolling in Bamboo Brake with no rifle ammunition')
    case 'avoidAttackWhileInRegion':
      throw new Error('Card can only be played in Rocky Tract while the expedition is under attack')
    default:
      throw new Error(`Card ${card.id} cannot be played in the current state`)
  }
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
  if (usage === 'special') {
    throw new Error('Experience Card specials must modify a Movement, Battle, or Chase roll')
  }
  if (
    usage === 'movement' &&
    player.cannotPlayTrackExperienceCards &&
    state.turnPhase === 'moveOnTrack'
  ) {
    throw new Error('Player cannot play Experience Cards on the Movement Track')
  }
  player.experienceCards.splice(cardIdx, 1)
  newState.experienceDiscard.push(cardId)

  if (usage === 'movement') {
    newState.gameLog.push(`${player.name} plays ${card.name} for movement value ${card.movementValue}.`)
  } else {
    newState.gameLog.push(`${player.name} plays ${card.name} for its special ability.`)
  }

  return newState
}

export type ExperienceSpecialContext = 'movement' | 'battle' | 'chase'

export interface ExperienceSpecialResult {
  rolls: number[]
  bonus: number
}

/**
 * Consume one Experience Card for its printed roll modifier. The supplied
 * rolls are copied so callers can safely pass action payloads without mutation.
 */
export function applyExperienceCardSpecialInPlace(
  state: GameState,
  playerIndex: number,
  play: ExperienceSpecialPlay | undefined,
  context: ExperienceSpecialContext,
  rolls: readonly number[],
): ExperienceSpecialResult {
  const adjustedRolls = [...rolls]
  if (!play) return { rolls: adjustedRolls, bonus: 0 }

  const player = state.players[playerIndex]
  const cardIndex = player.experienceCards.indexOf(play.cardId)
  if (cardIndex === -1) {
    throw new Error(`Player does not have experience card ${play.cardId}`)
  }

  const card = getExperienceCard(play.cardId)
  if (context === 'movement' && player.cannotPlayTrackExperienceCards) {
    throw new Error('Player cannot play Experience Cards on the Movement Track')
  }
  let description: string
  if (card.canAddToBattle) {
    if (context === 'movement') {
      throw new Error(`${card.name} can only add to Battle or Chase rolls`)
    }
    if (!card.addValue || adjustedRolls.length === 0) {
      throw new Error(`${card.name} has no roll to modify`)
    }
    const bonus = card.addValue
    description = `adds ${card.addValue} to the ${context} roll`
    player.experienceCards.splice(cardIndex, 1)
    state.experienceDiscard.push(play.cardId)
    state.gameLog.push(`${player.name} plays ${card.name} and ${description}.`)
    return { rolls: adjustedRolls, bonus }
  } else if (card.specialAbility === 'reroll') {
    const dieIndex = play.rerollDieIndex ?? 0
    if (!Number.isInteger(dieIndex) || dieIndex < 0 || dieIndex >= adjustedRolls.length) {
      throw new Error(`Invalid die index ${dieIndex} for ${card.name}`)
    }
    if (
      !Number.isInteger(play.replacementRoll) ||
      play.replacementRoll! < 1 ||
      play.replacementRoll! > 6
    ) {
      throw new Error(`A reroll for ${card.name} must be between 1 and 6`)
    }
    adjustedRolls[dieIndex] = play.replacementRoll!
    description = `rerolls die ${dieIndex + 1} to ${play.replacementRoll}`
  } else {
    throw new Error(`${card.name} has no roll-modifying special ability`)
  }

  player.experienceCards.splice(cardIndex, 1)
  state.experienceDiscard.push(play.cardId)
  state.gameLog.push(`${player.name} plays ${card.name} and ${description}.`)
  return { rolls: adjustedRolls, bonus: 0 }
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
  if (card.isImmediate) {
    throw new Error(`Immediate Event Card ${cardId} cannot be saved and played later`)
  }
  assertPlayableEventCard(state, playerIndex, card)
  player.eventCards.splice(cardIdx, 1)

  if (card.effect.type === 'adventureMoveBonus') {
    newState.pendingEventResolution = {
      kind: 'chooseAdventureMove',
      cardId: 'evt_08',
      playerIndex,
      maxFrames: card.effect.maxFrames,
    }
    newState.pendingEventResumePhase = state.turnPhase
    newState.turnPhase = 'resolveEvent'
    newState.eventDiscard.push(card.id)
    newState.gameLog.push(`${player.name} plays ${card.name}. Choose how far to move.`)
    return newState
  }

  if (card.id === 'evt_22') {
    newState.pendingEventResolution = {
      kind: 'rescueIndianPrince',
      cardId: 'evt_22',
      playerIndex,
    }
    newState.pendingEventResumePhase = state.turnPhase
    newState.turnPhase = 'resolveEvent'
    newState.gameLog.push(`${player.name} plays ${card.name}.`)
    return newState
  }

  if (
    card.effect.type === 'summonDefenderCreature' ||
    card.effect.type === 'stealFromExpedition' ||
    card.effect.type === 'gainChosenToolAtHex'
  ) {
    if (card.effect.type === 'summonDefenderCreature') {
      newState.pendingEventResolution = {
        kind: 'summonDefenderCreature',
        cardId: card.id as 'evt_01' | 'evt_02' | 'evt_03',
        playerIndex,
      }
    } else if (card.effect.type === 'stealFromExpedition') {
      newState.pendingEventResolution = {
        kind: 'stealFromExpedition',
        cardId: 'evt_27',
        playerIndex,
      }
    } else {
      newState.pendingEventResolution = {
        kind: 'gainChosenToolAtHex',
        cardId: 'evt_07',
        playerIndex,
      }
    }
    newState.pendingEventResumePhase = state.turnPhase
    newState.turnPhase = 'resolveEvent'
    newState.eventDiscard.push(card.id)
    newState.gameLog.push(`${player.name} plays ${card.name}.`)
    return newState
  }

  if (card.isEscapeItem) {
    // Escape item cards are kept by the player as escape items
    player.escapeItems.push(cardId)
    if ('grantsAllyType' in card.effect && card.effect.grantsAllyType === 'indianAlly') {
      grantAlly(player, 'indianAlly')
    }
    newState.gameLog.push(`${player.name} reveals ${card.name} as an escape item.`)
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
      grantAlly(player, card.effect.allyType)
      break
    case 'loseAlly':
      if (player.allies.length > 0) {
        removeAlly(player, player.allies[player.allies.length - 1])
      }
      break
    case 'loseTurn':
      player.lostTurn = true
      break
    case 'loseTool':
      // Rule 16.3: no tool → lose a VP; keeps rifle/ammo in sync (#63/#64).
      removeToolOrEndSolitaire(state, playerIndex)
      break
    case 'returnToCamp':
      sendPlayerToCamp(state, playerIndex, false)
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
      exitCurrentAdventureInPlace(state, playerIndex)
      break
    case 'volcanoErupts':
      if (state.solitaire) state.volcanoActive = true
      break
    case 'adventureMoveBonus':
      player.nextAdventureMoveBonus = {
        adventureId: card.effect.adventureId,
        maxFrames: card.effect.maxFrames,
      }
      break
    case 'conditionalGainVP':
      player.victoryPoints += card.effect.amount
      break
    case 'conditionalReturnToCampAndLoseTurn':
      if (!player.allies.includes(card.effect.ignoredWhileAlliedTo)) {
        sendPlayerToCamp(state, playerIndex, true)
      }
      break
    case 'conditionalGainVPWithTool':
      player.victoryPoints += card.effect.amount
      break
    case 'persistentPlateauMovementPenalty':
      // "Henceforth ... always one hex less": a standing penalty that a second
      // draw of the card doesn't deepen.
      player.plateauMovementPenalty = Math.max(player.plateauMovementPenalty, card.effect.amount)
      break
    case 'craftGasBombs':
      for (let i = 0; i < card.effect.amount; i++) {
        addToolToPlayer(player, 'gasBomb')
      }
      break
    case 'volcanoAreaEvacuation': {
      const sourceHex = findRevealedHexForTile(state, card.effect.ignoredUnlessDiscovered)
      if (!sourceHex) {
        break
      }
      if (state.solitaire) state.volcanoActive = true
      for (const [expeditionIndex, expedition] of state.players.entries()) {
        if (!expedition.pawnInCamp && hexDistance(expedition.pawnHexId, sourceHex) <= card.effect.radius) {
          sendPlayerToCamp(state, expeditionIndex, true)
        }
      }
      break
    }
    case 'conditionalToolAvoidsPenalty':
      if (!player.tools.includes(card.effect.requiredTool)) {
        sendPlayerToCamp(state, playerIndex, true)
      }
      break
    case 'capturedByApemen':
      if (!player.allies.includes('apemenAlly')) {
        player.capturedByApemen = true
        exitCurrentAdventureInPlace(state, playerIndex)
        const apetownHex = findRevealedHexForTile(state, 'landmark-apetown')
        if (apetownHex) {
          player.pawnHexId = apetownHex
          player.pawnInCamp = false
        }
      }
      break
    case 'persistentWaterRequirement':
      player.mustEndTurnInWater = !isPlayerOnWaterHex(state, player)
      if (player.mustEndTurnInWater && player.currentAdventure) {
        exitCurrentAdventureInPlace(state, playerIndex)
      }
      break
    case 'avoidAttackWhileInRegion':
      avoidPendingAttack(state, playerIndex)
      break
    case 'craftBattleBonus':
      player.craftedBattleBonus = {
        sourceCardId: 'evt_28',
        remainingUses: card.effect.maxUses,
      }
      // The expedition starts and ends the turn here, giving up its roll and move.
      state.turnPhase = 'endTurn'
      break
    case 'conditionalGainVPAtHexWithAlly':
      player.victoryPoints += card.effect.amount
      break
    case 'persistentNoTrackExperienceCards':
      player.cannotPlayTrackExperienceCards = true
      break
    case 'choiceReturnToCampOrBattleCreature':
    case 'choiceLoseExperienceOrReturnToCamp':
    case 'gainChosenToolAtHex':
    case 'interveneInAllyBattle':
    case 'forcedCreatureBattleLoseFutureAlliance':
    case 'loseNonWeaponTool':
    case 'activateEscapeItem':
    case 'stealFromExpedition':
    case 'aidIndiansUnderAttack':
    case 'choiceReturnToCampOrRollEncounter':
    case 'forcedExpeditionMovement':
    case 'peekUnexploredSites':
    case 'randomLoseVP':
    case 'summonDefenderCreature':
      // These effects are handled elsewhere.
      break
    case 'escapeItem':
      // Handled separately in playEventCard
      break
    case 'custom':
      // Custom effects are handled by the UI/game logic layer
      break
  }
}
