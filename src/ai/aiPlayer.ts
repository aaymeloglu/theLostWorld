/**
 * AI player decision-making and turn execution for Dinosaurs of the Lost World.
 *
 * Provides:
 * - AIDecision interface for pluggable AI strategies (sync or async answers)
 * - RandomAI implementation (random valid choices with minor heuristics)
 * - chooseAIAction: plans one state-machine action for an AI interaction
 * - executeAITurn / executeAITurnAsync: run supported actions until the turn
 *   ends or needs a handoff
 * - AI ownership helpers for the turn owner and current interaction owner
 *
 * JevAI (jevAI.ts) implements AIDecision with decisions made by TypeSafe's Jev
 * model; its methods return promises. RandomAI stays synchronous so seeded
 * tests and simulations run without an event loop hop.
 */

import type { GameState } from '../engine/gameState'
import {
  getExpeditionCombatDiceCount,
  getExpeditionCombatLootOptions,
  type WeaponChoice,
  getChaseDropOptions,
  type ChaseDropChoice,
} from '../engine/combat'
import type { TrackActionChoice } from '../engine/trackActions'
import { advanceTurn, type TurnAction } from '../engine/turnMachine'
import { rollDice, rollSingleDie } from '../engine/dice'
import { getValidTrackMoves } from '../engine/movement'
import {
  getEffectivePlateauMovementAllowance,
  getValidHexMoves,
  getHexesWithUnexploredTiles,
  getLostDestinations,
} from '../engine/hexMovement'
import { getSquare } from '../engine/board'
import { getValidCreatureMoveTargets } from '../engine/creatureMovement'
import { getAvailableAdventureId } from '../engine/adventures'
import { ADVENTURES } from '../engine/adventureData'
import type { RandomSource } from '../engine/utils'
import { getInteractionPlayerIndex } from '../engine/interaction'
import {
  canPlayEventCardNow,
  getExperienceCard,
  getSummonableDefenders,
  type PendingEventResolutionAction,
} from '../engine/cards'
import { CREATURES } from '../engine/creatures'
import { groupToolLots, SELECTABLE_TOOLS, TOOLS, type ToolId } from '../engine/tools'
import { HEX_MAP, hexDistance } from '../engine/hexMap'
import {
  ESCAPE_REQUIREMENTS,
  canEscapeFromAdventure,
  isEscapeAdventure,
} from '../engine/victory'
import { getForcedCreatureChoice } from '../engine/solitaire'
import { chooseTradeResponse, type TradeResponse } from './tradeEvaluation'
import type { PendingTrade } from '../engine/trading'

// ---------------------------------------------------------------------------
// AIDecision interface
// ---------------------------------------------------------------------------

/** Decision methods may answer synchronously or via a Promise. */
export type MaybePromise<T> = T | Promise<T>

export interface AIDecision {
  /** Choose which Movement Track square to land on */
  chooseTrackMove(state: GameState, validMoves: number[]): MaybePromise<number>

  /** Choose which hex to move pawn to */
  chooseHexMove(state: GameState, validHexes: string[]): MaybePromise<string>

  /** Choose weapons for combat */
  chooseCombatWeapons(state: GameState, playerIndex: number): MaybePromise<WeaponChoice[]>

  /** Whether to start an adventure (if on landmark) or roll for movement */
  chooseAdventureOrMove(state: GameState, playerIndex: number): MaybePromise<'adventure' | 'move'>

  /** Choose action for track action resolution */
  chooseTrackActionTarget(state: GameState, playerIndex: number): MaybePromise<TrackActionChoice | undefined>

  /** Accept or decline a rival's §11 trade offer (AIs never propose trades). */
  respondToTrade(state: GameState, trade: PendingTrade): MaybePromise<TradeResponse>

  /** Optional: human-readable notes about recent decisions, appended to the game log. */
  drainNotes?(): string[]
}

function isPromiseLike<T>(value: MaybePromise<T>): value is Promise<T> {
  return typeof (value as { then?: unknown })?.then === 'function'
}

/** Apply `fn` to a value that may or may not be a promise, staying sync when it can. */
function then<T, R>(value: MaybePromise<T>, fn: (v: T) => R): MaybePromise<R> {
  return isPromiseLike(value) ? value.then(fn) : fn(value)
}

// ---------------------------------------------------------------------------
// RandomAI implementation
// ---------------------------------------------------------------------------

export class RandomAI implements AIDecision {
  private random: () => number

  constructor(random: () => number = Math.random) {
    this.random = random
  }

  chooseTrackMove(state: GameState, validMoves: number[]): number {
    void state
    if (validMoves.length === 0) {
      throw new Error('RandomAI: no valid moves to choose from')
    }
    return validMoves[Math.floor(this.random() * validMoves.length)]
  }

  chooseHexMove(state: GameState, validHexes: string[]): string {
    if (validHexes.length === 0) {
      throw new Error('RandomAI: no valid hexes to choose from')
    }

    const player = state.players[state.currentPlayerIndex]
    const adventureTargets = getStrategicAdventureTargets(state, state.currentPlayerIndex)
    if (adventureTargets.length > 0) {
      const distances = validHexes.map((hexId) => ({
        hexId,
        distance: Math.min(...adventureTargets.map((target) => hexDistance(hexId, target))),
      }))
      const nearestDistance = Math.min(...distances.map(({ distance }) => distance))
      const nearest = distances
        .filter(({ distance }) => distance === nearestDistance)
        .map(({ hexId }) => hexId)
      if (nearest.length > 0 && player) {
        return nearest[Math.floor(this.random() * nearest.length)]
      }
    }

    // Prefer unexplored hexes to reveal tiles when no known Adventure is a better goal.
    const unexplored = new Set(getHexesWithUnexploredTiles(state))
    const unexploredOptions = validHexes.filter((h) => unexplored.has(h))

    if (unexploredOptions.length > 0) {
      return unexploredOptions[Math.floor(this.random() * unexploredOptions.length)]
    }

    return validHexes[Math.floor(this.random() * validHexes.length)]
  }

  chooseCombatWeapons(state: GameState, playerIndex: number): WeaponChoice[] {
    const player = state.players[playerIndex]
    const choices: WeaponChoice[] = []

    // Use gas bomb if available (auto-win vs creatures)
    if (player.tools.includes('gasBomb')) {
      choices.push({ type: 'gasBomb' })
      return choices
    }

    // Use all available rifles (max 2)
    for (let i = 0; i < Math.min(player.rifleAmmo.length, 2); i++) {
      if (player.rifleAmmo[i] > 0) {
        choices.push({ type: 'rifle', rifleIndex: i })
      }
    }

    if (player.craftedBattleBonus) {
      choices.push({ type: 'craftedBow' })
    }

    return choices
  }

  chooseAdventureOrMove(state: GameState, playerIndex: number): 'adventure' | 'move' {
    const adventureId = getAvailableAdventureId(state, playerIndex)
    if (
      adventureId &&
      isEscapeAdventure(adventureId) &&
      canEscapeFromAdventure(state.players[playerIndex], adventureId)
    ) {
      return 'adventure'
    }
    // 30% chance to attempt adventure if available
    return this.random() < 0.3 ? 'adventure' : 'move'
  }

  chooseTrackActionTarget(state: GameState, playerIndex: number): TrackActionChoice | undefined {
    const player = state.players[playerIndex]
    const square = getSquare(player.movementTrackPosition)

    switch (square.type) {
      case 'climbTree':
        return { type: 'climbTree' }
      case 'findTrail':
        return { type: 'findTrail' }
      case 'experience':
        return { type: 'experience' }
      case 'event':
        return { type: 'event' }
      case 'findTool':
        return { type: 'findTool' }
      case 'moveCreature': {
        // Pick a random creature on the board and a random adjacent hex
        const creaturesOnBoard = Object.entries(state.creaturePositions).filter(
          ([, hexId]) => hexId !== '',
        )
        if (creaturesOnBoard.length === 0) return undefined

        const [creatureId, currentHex] = creaturesOnBoard[
          Math.floor(this.random() * creaturesOnBoard.length)
        ]
        const validTargets = getValidCreatureMoveTargets(creatureId, currentHex)
        if (validTargets.length === 0) return undefined

        const targetHex = validTargets[Math.floor(this.random() * validTargets.length)]
        return { type: 'moveCreature', creatureId, targetHex }
      }
      default:
        return undefined
    }
  }

  respondToTrade(state: GameState, trade: PendingTrade): TradeResponse {
    return chooseTradeResponse(state, trade)
  }
}

function getAdventureHexes(state: GameState, adventureId: string): string[] {
  const adventure = ADVENTURES[adventureId]
  if (!adventure) return []
  return Object.values(HEX_MAP)
    .filter((hex) =>
      hex.adventureChartId === adventureId ||
      hex.id === adventure.landmarkId ||
      state.revealedHexes[hex.id] === adventure.landmarkId,
    )
    .map((hex) => hex.id)
}

function getStrategicAdventureTargets(state: GameState, playerIndex: number): string[] {
  const player = state.players[playerIndex]
  if (!player) return []

  if (player.victoryPoints >= 25) {
    const escapeTargets = Object.keys(ESCAPE_REQUIREMENTS)
      .filter((adventureId) =>
        isEscapeAdventure(adventureId) &&
        canEscapeFromAdventure(player, adventureId),
      )
      .flatMap((adventureId) => getAdventureHexes(state, adventureId))
    if (escapeTargets.length > 0) return escapeTargets
  }

  return Object.keys(ADVENTURES)
    .filter((adventureId) => !player.completedAdventures.includes(adventureId))
    .flatMap((adventureId) => getAdventureHexes(state, adventureId))
}

// ---------------------------------------------------------------------------
// AI Turn Execution
// ---------------------------------------------------------------------------

/**
 * Check if the current player is AI-controlled.
 */
export function isCurrentPlayerAI(state: GameState): boolean {
  return state.players[state.currentPlayerIndex].isAI
}

/** Check if the player responsible for the next decision is AI-controlled. */
export function isInteractionPlayerAI(state: GameState): boolean {
  return state.players[getInteractionPlayerIndex(state)]?.isAI ?? false
}

/**
 * Plan exactly one state-machine action for the currently supported AI phases.
 *
 * Returns the action directly when the AI answers synchronously (RandomAI) and
 * a Promise when it does not (JevAI).
 */
export function chooseAIAction(
  state: GameState,
  ai: AIDecision,
  random: RandomSource = Math.random,
): MaybePromise<TurnAction | null> {
  const playerIndex = getInteractionPlayerIndex(state)
  const player = state.players[playerIndex]

  if (!player) return null

  if (state.pendingToolLoss) {
    return { type: 'chooseToolLoss', toolIndex: chooseToolToLose(player) }
  }

  const playableEventCard = player.eventCards.find((cardId) =>
    canPlayEventCardNow(state, playerIndex, cardId),
  )
  if (playableEventCard) {
    return { type: 'playEventCard', cardId: playableEventCard, playerIndex }
  }

  switch (state.turnPhase) {
    case 'rollDice': {
      const roll = (): TurnAction => ({ type: 'rollDice', diceRoll: rollDice(random) })
      if (!getAvailableAdventureId(state, playerIndex)) return roll()
      return then(ai.chooseAdventureOrMove(state, playerIndex), (choice) =>
        choice === 'adventure' ? { type: 'skipToAdventure' } : roll(),
      )
    }
    case 'moveOnTrack': {
      if (!state.currentDiceRoll) return null
      const diceSum = state.currentDiceRoll[0] + state.currentDiceRoll[1]
      const validMoves = getValidTrackMoves(state, playerIndex, diceSum)
      if (validMoves.length === 0) return null
      return then(ai.chooseTrackMove(state, validMoves), (targetSquare) => ({
        type: 'moveOnTrack',
        targetSquare,
        ...(state.solitaire && diceSum === 10 && !getForcedCreatureChoice(state)
          ? { solitaireCreatureChoice: rollSingleDie(random) <= 3 ? 'indians' : 'apemen' }
          : {}),
      }))
    }
    case 'resolveTrackAction':
      return then(ai.chooseTrackActionTarget(state, playerIndex), (choice) => ({
        type: 'resolveTrackAction',
        choice,
      }))
    case 'moveOnPlateau': {
      const square = getSquare(player.movementTrackPosition)
      const validHexes = getValidHexMoves(
        state,
        playerIndex,
        getEffectivePlateauMovementAllowance(
          state,
          playerIndex,
          square.movementAllowance,
        ),
      )
      if (validHexes.length === 0) return null
      return then(ai.chooseHexMove(state, validHexes), (targetHex) => ({
        type: 'moveOnPlateau',
        targetHex,
      }))
    }
    case 'adventure':
      if (
        player.adventureMoveRequirement === 'experienceCard' &&
        player.experienceCards.length > 0
      ) {
        return {
          type: 'useAdventureExperienceCard',
          cardId: player.experienceCards[0],
        }
      }
      return { type: 'rollAdventureDie', dieRoll: rollSingleDie(random) }
    case 'adventureEnd':
      return { type: 'endAdventure' }
    case 'resolveEvent': {
      const action = choosePendingEventAction(state)
      return action ? { type: 'resolveEvent', action } : null
    }
    case 'resolveAdventure': {
      const resolution = state.pendingAdventureResolution
      if (!resolution) return null
      const resolvingPlayer = state.players[resolution.playerIndex]
      if (resolution.kind === 'loseAdventureItem') {
        const cardId = resolution.itemTypes.includes('experienceCard')
          ? resolvingPlayer.experienceCards[0]
          : undefined
        if (cardId) {
          return {
            type: 'resolveAdventureChoice',
            action: {
              type: 'resolveAdventureItemLoss',
              itemType: 'experienceCard',
              itemId: cardId,
            },
          }
        }
        const rifleIndex = fullestRifle(resolvingPlayer)
        if (resolution.itemTypes.includes('ammo') && rifleIndex !== -1) {
          return {
            type: 'resolveAdventureChoice',
            action: { type: 'resolveAdventureItemLoss', itemType: 'ammo', itemIndex: rifleIndex },
          }
        }
        const toolId = resolution.itemTypes.includes('tool')
          ? resolvingPlayer.tools[0]
          : undefined
        return toolId
          ? {
            type: 'resolveAdventureChoice',
            action: {
              type: 'resolveAdventureItemLoss',
              itemType: 'tool',
              itemId: toolId,
            },
          }
          : null
      }
      if (resolution.kind === 'loseAmmoOrExit') {
        // Spend a round to stay in the Adventure while there is one to spare.
        const rifleIndex = fullestRifle(resolvingPlayer)
        return {
          type: 'resolveAdventureChoice',
          action: rifleIndex !== -1
            ? { type: 'resolveAmmoOrExit', choice: 'loseAmmo', rifleIndex }
            : { type: 'resolveAmmoOrExit', choice: 'exit' },
        }
      }
      if (resolution.kind === 'chooseForwardMove') {
        return {
          type: 'resolveAdventureChoice',
          action: { type: 'resolveForwardMove', frames: chooseForwardFrames(resolution) },
        }
      }
      const cardId = resolvingPlayer.experienceCards[0]
      return {
        type: 'resolveAdventureChoice',
        action: cardId
          ? {
            type: 'resolveAdventureCardOrCamp',
            choice: 'playExperienceCard',
            cardId,
          }
          : {
            type: 'resolveAdventureCardOrCamp',
            choice: 'returnToCamp',
          },
      }
    }
    case 'combat':
      return chooseCombatAction(state, ai, random)
    case 'chase':
      if (state.chaseState?.awaitingDrop) {
        return { type: 'abandonChaseItem', choice: chooseChaseDrop(state.players[state.chaseState.fleeingPlayerId]) }
      }
      return {
        type: 'advanceChase',
        expeditionDieRoll: rollSingleDie(random),
        creatureDieRoll: rollSingleDie(random),
      }
    case 'endTurn':
      if (state.pendingTrade) {
        return then(ai.respondToTrade(state, state.pendingTrade), (response): TurnAction => ({
          type: 'respondToTrade',
          ...response,
        }))
      }
      return { type: 'endTurn' }
    default:
      return null
  }
}

function choosePendingEventAction(
  state: GameState,
): PendingEventResolutionAction | null {
  const resolution = state.pendingEventResolution
  if (!resolution) return null
  const player = state.players[resolution.playerIndex]

  switch (resolution.kind) {
    case 'summonDefenderCreature': {
      // Summon the strongest Creature in range.
      const [defenderCreatureId] = getSummonableDefenders(state, resolution.playerIndex, resolution.cardId)
        .sort((a, b) => CREATURES[b].strength - CREATURES[a].strength)
      return { type: 'resolveSummonDefenderCreature', defenderCreatureId: defenderCreatureId ?? null }
    }
    case 'gainChosenToolAtHex':
      return { type: 'resolveGainChosenToolAtHex', toolId: SELECTABLE_TOOLS[0] }
    case 'choiceLoseExperienceOrReturnToCamp':
      return player.experienceCards.length > 0
        ? {
          type: 'resolveChoiceLoseExperienceOrReturnToCamp',
          choice: 'loseExperienceCard',
          experienceCardId: player.experienceCards[0],
        }
        : {
          type: 'resolveChoiceLoseExperienceOrReturnToCamp',
          choice: 'returnToCamp',
        }
    case 'choiceReturnToCampOrBattleCreature':
      return resolution.awaitingIndiansOrApemen
        ? { type: 'resolveChoiceReturnToCampOrBattleCreature', choice: 'chooseIndiansOrApemen', creatureId: 'apemen' }
        : { type: 'resolveChoiceReturnToCampOrBattleCreature', choice: 'returnToCamp' }
    case 'interveneInAllyBattle': {
      const alliedIndians = player.allies.includes('indianAlly')
      const alliedApemen = player.allies.includes('apemenAlly')
      const rifleIndex = player.rifleAmmo.findIndex((ammo) => ammo > 0)
      const side = alliedIndians && alliedApemen ? 'none'
        : alliedIndians ? 'indians'
          : alliedApemen ? 'apemen'
            : rifleIndex !== -1 ? 'indians' : 'none'
      if (side === 'none') return { type: 'resolveInterveneInAllyBattle', side }
      // Risk a non-weapon Tool first if the battle goes badly.
      const lostToolId = (player.tools.find((toolId) => TOOLS[toolId as ToolId]?.category === 'tool')
        ?? player.tools[0]) as ToolId | undefined
      return {
        type: 'resolveInterveneInAllyBattle',
        side,
        ...(rifleIndex !== -1 ? { rifleIndex } : {}),
        ...(lostToolId ? { lostToolId } : {}),
      }
    }
    case 'forcedCreatureBattleLoseFutureAlliance':
      return { type: 'resolveForcedCreatureBattleLoseFutureAlliance' }
    case 'loseNonWeaponTool':
      return {
        type: 'resolveLoseNonWeaponTool',
        toolId: player.tools.find((toolId) => TOOLS[toolId as ToolId]?.category === 'tool') ?? '',
      }
    case 'aidIndiansUnderAttack': {
      const rifleIndex = player.rifleAmmo.findIndex((ammo) => ammo > 0)
      return rifleIndex === -1
        ? { type: 'resolveAidIndiansUnderAttack', aid: 'none' }
        : { type: 'resolveAidIndiansUnderAttack', aid: 'rifle', rifleIndex }
    }
    case 'choiceReturnToCampOrRollEncounter':
      return { type: 'resolveChoiceReturnToCampOrRollEncounter', choice: 'rollEncounter' }
    case 'peekUnexploredSites':
      return {
        type: 'resolvePeekUnexploredSites',
        hexIds: Object.keys(state.unexploredTileAssignments)
          .filter((hexId) => !(hexId in state.revealedHexes))
          .slice(0, 5),
      }
    case 'randomLoseVP':
      return { type: 'resolveRandomLoseVP' }
    case 'stealFromExpedition': {
      const targetPlayerIndex = state.players.findIndex((target, targetIndex) =>
        targetIndex !== resolution.playerIndex &&
        !target.pawnInCamp &&
        target.pawnHexId === player.pawnHexId,
      )
      if (targetPlayerIndex === -1) return null
      const target = state.players[targetPlayerIndex]
      const stolenEscapeItemId = target.escapeItems[0]
      const stolenToolId = target.tools.find(
        (toolId) => TOOLS[toolId as ToolId]?.category === 'tool',
      )
      return {
        type: 'resolveStealFromExpedition',
        targetPlayerIndex,
        ...(stolenEscapeItemId
          ? { stolenEscapeItemId }
          : stolenToolId
            ? { stolenToolId }
            : {}),
      }
    }
    case 'forcedExpeditionMovement': {
      // The rival on the right moves the lost expedition: into a revealed
      // hazard if one is in reach, otherwise to the first legal hex.
      const destinations = getLostDestinations(state)
      const hazard = destinations.find((hexId) => state.revealedHexes[hexId]?.startsWith('hazard'))
      return { type: 'resolveForcedExpeditionMovement', targetHex: hazard ?? destinations[0] }
    }
    case 'chooseAdventureMove':
      return { type: 'resolveChooseAdventureMove', frames: resolution.maxFrames }
    case 'rescueIndianPrince':
      if (!player.allies.includes('apemenAlly')) {
        return { type: 'resolveRescueIndianPrince', choice: 'battleApemen' }
      }
      return player.tools.length > 0
        ? { type: 'resolveRescueIndianPrince', choice: 'tradeTool', tradedToolId: player.tools[0] as ToolId }
        : { type: 'resolveRescueIndianPrince', choice: 'keepCard' }
  }
}

/**
 * The Tool an AI gives up to a Hazard: a non-weapon Tool first, and only then
 * a weapon (the Rifle with fewest clips). Returns the lot's index.
 */
function chooseToolToLose(player: GameState['players'][number]): number {
  const lots = groupToolLots(player.tools)
  const nonWeapon = lots.find((lot) => lot.toolIds.every((toolId) => TOOLS[toolId]?.category === 'tool'))
  if (nonWeapon) return nonWeapon.anchorIndex
  const clipsOf = (index: number) => player.tools[index] === 'rifle'
    ? player.rifleAmmo[player.tools.slice(0, index).filter((id) => id === 'rifle').length] ?? 0
    : Infinity
  return lots.reduce((least, lot) => (clipsOf(lot.anchorIndex) < clipsOf(least.anchorIndex) ? lot : least)).anchorIndex
}

/** The Rifle with the most clips left, or -1 with no ammunition. */
function fullestRifle(player: GameState['players'][number]): number {
  let best = -1
  player.rifleAmmo.forEach((ammo, index) => {
    if (ammo > 0 && (best === -1 || ammo > player.rifleAmmo[best])) best = index
  })
  return best
}

/** "Move forward 1 or 2 Frames": prefer a landing Frame with no battle, loss, or exit. */
function chooseForwardFrames(
  resolution: Extract<NonNullable<GameState['pendingAdventureResolution']>, { kind: 'chooseForwardMove' }>,
): number {
  const frames = ADVENTURES[resolution.adventureId].frames
  const risky = new Set(['battle', 'loseItem', 'chooseLoseItem', 'loseAmmo', 'loseAmmoOrExit', 'exitAdventure', 'loseTool'])
  const safe = resolution.options.find((option) => {
    const landing = frames[Math.min(frames.length, resolution.frameNumber + option) - 1]
    return landing && !landing.isExit && !landing.effects.some((effect) => risky.has(effect.type))
  })
  return safe ?? resolution.options[0]
}

/**
 * What a caught AI expedition abandons: its least useful Experience Card, then
 * a non-weapon Tool, and only then a weapon (the Rifle with fewest clips).
 */
function chooseChaseDrop(player: GameState['players'][number]): ChaseDropChoice {
  const options = getChaseDropOptions(player)
  const cards = options.filter((option): option is Extract<ChaseDropChoice, { kind: 'experience' }> =>
    option.kind === 'experience')
  if (cards.length > 0) {
    return cards.reduce((least, card) =>
      getExperienceCard(card.cardId).movementValue < getExperienceCard(least.cardId).movementValue ? card : least)
  }
  const tools = options.filter((option): option is Extract<ChaseDropChoice, { kind: 'tool' }> =>
    option.kind === 'tool')
  const nonWeapon = tools.find((option) => TOOLS[player.tools[option.toolIndex] as ToolId]?.category === 'tool')
  if (nonWeapon) return nonWeapon
  const rifleAmmo = (option: { toolIndex: number }) =>
    player.tools[option.toolIndex] === 'rifle'
      ? player.rifleAmmo[player.tools.slice(0, option.toolIndex).filter((id) => id === 'rifle').length] ?? 0
      : Infinity
  return tools.reduce((least, tool) => (rifleAmmo(tool) < rifleAmmo(least) ? tool : least))
}

function chooseExpeditionWeapons(
  state: GameState,
  ai: AIDecision,
  playerIndex: number,
): MaybePromise<WeaponChoice[]> {
  // Gas Bombs affect creatures only and are illegal in expedition combat.
  return then(ai.chooseCombatWeapons(state, playerIndex), (choices) =>
    choices.filter((choice) => choice.type !== 'gasBomb'),
  )
}

function rollCombatDice(weaponChoices: WeaponChoice[], random: RandomSource): number[] {
  return Array.from(
    { length: getExpeditionCombatDiceCount(weaponChoices) },
    () => rollSingleDie(random),
  )
}

function chooseCombatAction(
  state: GameState,
  ai: AIDecision,
  random: RandomSource,
): MaybePromise<TurnAction | null> {
  const expeditionCombat = state.pendingExpeditionCombat
  if (expeditionCombat) {
    switch (expeditionCombat.subPhase) {
      case 'attackerWeapons':
        return then(
          chooseExpeditionWeapons(state, ai, expeditionCombat.attackerIndex),
          (weaponChoices) => ({ type: 'selectExpeditionAttackerWeapons', weaponChoices }),
        )
      case 'defenderWeapons':
        return then(
          chooseExpeditionWeapons(state, ai, expeditionCombat.defenderIndex),
          (defenderWeapons) => ({
            type: 'resolveExpeditionCombat',
            defenderWeapons,
            attackerDice: rollCombatDice(expeditionCombat.attackerWeapons, random),
            defenderDice: rollCombatDice(defenderWeapons, random),
          }),
        )
      case 'loot': {
        const loserIndex = expeditionCombat.result?.loserIndex
        if (loserIndex == null) return null
        const options = getExpeditionCombatLootOptions(state, loserIndex)
        return options.length > 0
          ? { type: 'chooseExpeditionCombatLoot', choice: options[0] }
          : null
      }
      case 'result':
        return { type: 'continueExpeditionCombat' }
    }
  }

  if (!state.pendingCreatureAttack) return null
  switch (state.combatSubPhase) {
    case 'creatureRoll':
      return { type: 'revealCreatureStrength', dieRoll: rollSingleDie(random) }
    case 'weaponSelect': {
      const playerIndex = state.pendingCreatureAttack.playerIndex
      return then(ai.chooseCombatWeapons(state, playerIndex), (weaponChoices) => ({
        type: 'resolveCombat',
        weaponChoices,
        expeditionDieRolls: rollCombatDice(weaponChoices, random),
      }))
    }
    case 'result':
      return { type: 'continueCombat' }
    default:
      return null
  }
}

/** Dry-run `action`: the engine's rejection message, or null if it would be accepted. */
export function getAIActionRejection(state: GameState, action: TurnAction): string | null {
  try {
    advanceTurn(state, action)
    return null
  } catch (e) {
    return e instanceof Error ? e.message : String(e)
  }
}

const FALLBACK_ATTEMPTS = 8

/**
 * Recovery when an AI's planned action is missing or would be rejected: ask a
 * synchronous fallback (RandomAI) for an action the engine accepts. Without
 * this, a rejected AI action leaves the game waiting on a seat that never
 * * moves again.
 */
export function chooseFallbackAIAction(
  state: GameState,
  fallback: AIDecision,
  random: RandomSource = Math.random,
): TurnAction | null {
  for (let attempt = 0; attempt < FALLBACK_ATTEMPTS; attempt++) {
    const action = chooseAIAction(state, fallback, random)
    if (!action || isPromiseLike(action)) return null
    if (getAIActionRejection(state, action) === null) return action
  }
  return null
}

const MAX_AI_TURN_STEPS = 128

function turnHandedOff(
  action: TurnAction,
  current: GameState,
  startingPlayerIndex: number,
  startingTurnNumber: number,
): boolean {
  return (
    action.type === 'endTurn' &&
    (
      current.currentPlayerIndex !== startingPlayerIndex ||
      current.turnNumber !== startingTurnNumber
    )
  )
}

/**
 * Execute AI actions until the turn ends or control returns to a human player.
 * Synchronous: requires an AI whose decisions are synchronous (e.g. RandomAI).
 * Use executeAITurnAsync for promise-returning AIs such as JevAI.
 */
export function executeAITurn(
  state: GameState,
  ai: AIDecision,
  random: RandomSource = Math.random,
): GameState {
  let current = state
  const startingPlayerIndex = state.currentPlayerIndex
  const startingTurnNumber = state.turnNumber

  for (let step = 0; step < MAX_AI_TURN_STEPS; step++) {
    if (current.gameOver || !isInteractionPlayerAI(current)) break
    const planned = chooseAIAction(current, ai, random)
    if (isPromiseLike(planned)) {
      throw new Error('executeAITurn: this AI answers asynchronously; use executeAITurnAsync')
    }
    if (!planned) break
    current = advanceTurn(current, planned, random)
    if (turnHandedOff(planned, current, startingPlayerIndex, startingTurnNumber)) break
  }

  return current
}

/** Async variant of executeAITurn for AIs that answer via promises. */
export async function executeAITurnAsync(
  state: GameState,
  ai: AIDecision,
  random: RandomSource = Math.random,
): Promise<GameState> {
  let current = state
  const startingPlayerIndex = state.currentPlayerIndex
  const startingTurnNumber = state.turnNumber

  for (let step = 0; step < MAX_AI_TURN_STEPS; step++) {
    if (current.gameOver || !isInteractionPlayerAI(current)) break
    const action = await chooseAIAction(current, ai, random)
    if (!action) break
    current = advanceTurn(current, action, random)
    if (turnHandedOff(action, current, startingPlayerIndex, startingTurnNumber)) break
  }

  return current
}
