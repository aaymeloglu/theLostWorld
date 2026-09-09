/**
 * AI player decision-making and turn execution for Dinosaurs of the Lost World.
 *
 * Provides:
 * - AIDecision interface for pluggable AI strategies
 * - RandomAI implementation (random valid choices with minor heuristics)
 * - chooseAIAction: plans one state-machine action for an AI interaction
 * - executeAITurn: executes supported actions until the turn ends or needs a handoff
 * - AI ownership helpers for the turn owner and current interaction owner
 */

import type { GameState } from '../engine/gameState'
import {
  getExpeditionCombatDiceCount,
  getExpeditionCombatLootOptions,
  type WeaponChoice,
} from '../engine/combat'
import type { TrackActionChoice } from '../engine/trackActions'
import { advanceTurn, type TurnAction } from '../engine/turnMachine'
import { rollDice, rollSingleDie } from '../engine/dice'
import { getValidTrackMoves } from '../engine/movement'
import {
  getEffectivePlateauMovementAllowance,
  getValidHexMoves,
  getHexesWithUnexploredTiles,
} from '../engine/hexMovement'
import { getSquare } from '../engine/board'
import { getValidCreatureMoveTargets } from '../engine/creatureMovement'
import { getAvailableAdventureId } from '../engine/adventures'
import { ADVENTURES } from '../engine/adventureData'
import type { RandomSource } from '../engine/utils'
import { getInteractionPlayerIndex } from '../engine/interaction'
import {
  canPlayEventCardNow,
  type PendingEventResolutionAction,
} from '../engine/cards'
import { CREATURES } from '../engine/creatures'
import { SELECTABLE_TOOLS, TOOLS, type ToolId } from '../engine/tools'
import { HEX_MAP, hexDistance } from '../engine/hexMap'
import {
  ESCAPE_REQUIREMENTS,
  canEscapeFromAdventure,
  isEscapeAdventure,
} from '../engine/victory'
import { getForcedCreatureChoice } from '../engine/solitaire'

// ---------------------------------------------------------------------------
// AIDecision interface
// ---------------------------------------------------------------------------

export interface AIDecision {
  /** Choose which Movement Track square to land on */
  chooseTrackMove(state: GameState, validMoves: number[]): number

  /** Choose which hex to move pawn to */
  chooseHexMove(state: GameState, validHexes: string[]): string

  /** Choose weapons for combat */
  chooseCombatWeapons(state: GameState, playerIndex: number): WeaponChoice[]

  /** Whether to start an adventure (if on landmark) or roll for movement */
  chooseAdventureOrMove(state: GameState, playerIndex: number): 'adventure' | 'move'

  /** Choose action for track action resolution */
  chooseTrackActionTarget(state: GameState, playerIndex: number): TrackActionChoice | undefined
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

/** Plan exactly one state-machine action for the currently supported AI phases. */
export function chooseAIAction(
  state: GameState,
  ai: AIDecision,
  random: RandomSource = Math.random,
): TurnAction | null {
  const playerIndex = getInteractionPlayerIndex(state)
  const player = state.players[playerIndex]

  if (!player) return null

  const playableEventCard = player.eventCards.find((cardId) =>
    canPlayEventCardNow(state, playerIndex, cardId) &&
    canAIResolveEventCard(state, playerIndex, cardId),
  )
  if (playableEventCard) {
    return { type: 'playEventCard', cardId: playableEventCard, playerIndex }
  }

  switch (state.turnPhase) {
    case 'rollDice': {
      if (
        getAvailableAdventureId(state, playerIndex) &&
        ai.chooseAdventureOrMove(state, playerIndex) === 'adventure'
      ) {
        return { type: 'skipToAdventure' }
      }
      return { type: 'rollDice', diceRoll: rollDice(random) }
    }
    case 'moveOnTrack': {
      if (!state.currentDiceRoll) return null
      const diceSum = state.currentDiceRoll[0] + state.currentDiceRoll[1]
      const validMoves = getValidTrackMoves(state, playerIndex, diceSum)
      return validMoves.length > 0
        ? {
          type: 'moveOnTrack',
          targetSquare: ai.chooseTrackMove(state, validMoves),
          ...(state.solitaire && diceSum === 10 && !getForcedCreatureChoice(state)
            ? { solitaireCreatureChoice: rollSingleDie(random) <= 3 ? 'indians' : 'apemen' }
            : {}),
        }
        : null
    }
    case 'resolveTrackAction':
      return {
        type: 'resolveTrackAction',
        choice: ai.chooseTrackActionTarget(state, playerIndex),
      }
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
      return validHexes.length > 0
        ? { type: 'moveOnPlateau', targetHex: ai.chooseHexMove(state, validHexes) }
        : null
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
      const action = choosePendingEventAction(state, random)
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
      return {
        type: 'advanceChase',
        expeditionDieRoll: rollSingleDie(random),
        creatureDieRoll: rollSingleDie(random),
      }
    case 'endTurn':
      return { type: 'endTurn' }
    default:
      return null
  }
}

/** Avoid playing an optional card if its resulting choice has no legal AI resolution. */
function canAIResolveEventCard(
  state: GameState,
  playerIndex: number,
  cardId: string,
): boolean {
  if (cardId !== 'evt_22') return true
  const player = state.players[playerIndex]
  return !player.allies.includes('apemenAlly') || player.tools.length > 0
}

function choosePendingEventAction(
  state: GameState,
  random: RandomSource,
): PendingEventResolutionAction | null {
  const resolution = state.pendingEventResolution
  if (!resolution) return null
  const player = state.players[resolution.playerIndex]

  switch (resolution.kind) {
    case 'summonDefenderCreature':
      return {
        type: 'resolveSummonDefenderCreature',
        defenderCreatureId: Object.keys(CREATURES)[0],
        outcome: 'win',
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
      return {
        type: 'resolveChoiceReturnToCampOrBattleCreature',
        choice: 'returnToCamp',
      }
    case 'interveneInAllyBattle':
      return {
        type: 'resolveInterveneInAllyBattle',
        chosenSide: player.allies.includes('apemenAlly') ? 'apemen' : 'indians',
        outcome: 'win',
      }
    case 'forcedCreatureBattleLoseFutureAlliance':
      return { type: 'resolveForcedCreatureBattleLoseFutureAlliance', outcome: 'win' }
    case 'loseNonWeaponTool':
      return {
        type: 'resolveLoseNonWeaponTool',
        toolId: player.tools.find((toolId) => TOOLS[toolId as ToolId]?.category === 'tool') ?? '',
      }
    case 'aidIndiansUnderAttack':
      return {
        type: 'resolveAidIndiansUnderAttack',
        creatureId: 'pterodactyl',
        outcome: 'win',
      }
    case 'choiceReturnToCampOrRollEncounter':
      return {
        type: 'resolveChoiceReturnToCampOrRollEncounter',
        choice: 'rollEncounter',
        dieRoll: rollSingleDie(random),
      }
    case 'peekUnexploredSites':
      return {
        type: 'resolvePeekUnexploredSites',
        hexIds: Object.keys(state.unexploredTileAssignments)
          .filter((hexId) => !(hexId in state.revealedHexes))
          .slice(0, 5),
      }
    case 'randomLoseVP':
      return { type: 'resolveRandomLoseVP', dieRoll: rollSingleDie(random) }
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
        vpRoll: rollSingleDie(random),
        ...(stolenEscapeItemId
          ? { stolenEscapeItemId }
          : stolenToolId
            ? { stolenToolId }
            : {}),
      }
    }
    case 'forcedExpeditionMovement':
      return { type: 'resolveForcedExpeditionMovement', targetHex: player.pawnHexId }
    case 'chooseAdventureMove':
      return { type: 'resolveChooseAdventureMove', frames: resolution.maxFrames }
    case 'rescueIndianPrince':
      return {
        type: 'resolveRescueIndianPrince',
        outcome: 'win',
        ...(player.allies.includes('apemenAlly') && player.tools.length > 0
          ? { tradedToolId: player.tools[0] as ToolId }
          : {}),
      }
  }
}

function chooseExpeditionWeapons(
  state: GameState,
  ai: AIDecision,
  playerIndex: number,
): WeaponChoice[] {
  // Gas Bombs affect creatures only and are illegal in expedition combat.
  return ai.chooseCombatWeapons(state, playerIndex).filter((choice) => choice.type !== 'gasBomb')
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
): TurnAction | null {
  const expeditionCombat = state.pendingExpeditionCombat
  if (expeditionCombat) {
    switch (expeditionCombat.subPhase) {
      case 'attackerWeapons':
        return {
          type: 'selectExpeditionAttackerWeapons',
          weaponChoices: chooseExpeditionWeapons(state, ai, expeditionCombat.attackerIndex),
        }
      case 'defenderWeapons': {
        const defenderWeapons = chooseExpeditionWeapons(
          state,
          ai,
          expeditionCombat.defenderIndex,
        )
        return {
          type: 'resolveExpeditionCombat',
          defenderWeapons,
          attackerDice: rollCombatDice(expeditionCombat.attackerWeapons, random),
          defenderDice: rollCombatDice(defenderWeapons, random),
        }
      }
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
      const weaponChoices = ai.chooseCombatWeapons(state, playerIndex)
      return {
        type: 'resolveCombat',
        weaponChoices,
        expeditionDieRolls: rollCombatDice(weaponChoices, random),
      }
    }
    case 'result':
      return { type: 'continueCombat' }
    default:
      return null
  }
}

/** Execute AI actions until the turn ends or control returns to a human player. */
export function executeAITurn(
  state: GameState,
  ai: AIDecision,
  random: RandomSource = Math.random,
): GameState {
  let current = state
  const maxSteps = 128
  const startingPlayerIndex = state.currentPlayerIndex
  const startingTurnNumber = state.turnNumber

  for (let step = 0; step < maxSteps; step++) {
    if (current.gameOver || !isInteractionPlayerAI(current)) break
    const action = chooseAIAction(current, ai, random)
    if (!action) break
    current = advanceTurn(current, action, random)
    if (
      action.type === 'endTurn' &&
      (
        current.currentPlayerIndex !== startingPlayerIndex ||
        current.turnNumber !== startingTurnNumber
      )
    ) {
      break
    }
  }

  return current
}
