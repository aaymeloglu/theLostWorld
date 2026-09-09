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
import type { WeaponChoice } from '../engine/combat'
import type { TrackActionChoice } from '../engine/trackActions'
import { advanceTurn, type TurnAction } from '../engine/turnMachine'
import { rollDice } from '../engine/dice'
import { getValidTrackMoves } from '../engine/movement'
import {
  getEffectivePlateauMovementAllowance,
  getValidHexMoves,
  getHexesWithUnexploredTiles,
} from '../engine/hexMovement'
import { getSquare } from '../engine/board'
import { getValidCreatureMoveTargets } from '../engine/creatureMovement'
import { getAvailableAdventureId } from '../engine/adventures'
import type { RandomSource } from '../engine/utils'
import { getInteractionPlayerIndex } from '../engine/interaction'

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

    // Prefer unexplored hexes to reveal tiles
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
    void state
    void playerIndex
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
        ? { type: 'moveOnTrack', targetSquare: ai.chooseTrackMove(state, validMoves) }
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
    case 'endTurn':
      return { type: 'endTurn' }
    default:
      return null
  }
}

/** Execute supported AI actions until the turn ends or a decision is not implemented. */
export function executeAITurn(
  state: GameState,
  ai: AIDecision,
  random: RandomSource = Math.random,
): GameState {
  let current = state
  const maxSteps = 16

  for (let step = 0; step < maxSteps; step++) {
    const action = chooseAIAction(current, ai, random)
    if (!action) break
    current = advanceTurn(current, action, random)
    if (action.type === 'endTurn') break
  }

  return current
}
