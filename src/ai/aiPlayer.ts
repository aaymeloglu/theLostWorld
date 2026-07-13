/**
 * AI player decision-making and turn execution for Dinosaurs of the Lost World.
 *
 * Provides:
 * - AIDecision interface for pluggable AI strategies
 * - RandomAI implementation (random valid choices with minor heuristics)
 * - executeAITurn: runs a full turn for the current AI player
 * - isCurrentPlayerAI: helper to check if current player is AI-controlled
 */

import type { GameState } from '../engine/gameState'
import type { WeaponChoice } from '../engine/combat'
import type { TrackActionChoice } from '../engine/trackActions'
import { resolveTrackAction } from '../engine/trackActions'
import { advanceTurn } from '../engine/turnMachine'
import { rollDice } from '../engine/dice'
import { getValidTrackMoves } from '../engine/movement'
import { getValidHexMoves, getHexesWithUnexploredTiles } from '../engine/hexMovement'
import { getSquare } from '../engine/board'
import { getHex } from '../engine/hexMap'
import { getValidCreatureMoveTargets } from '../engine/creatureMovement'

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

/**
 * Execute a complete turn for the current AI player.
 *
 * Runs through: rollDice -> moveOnTrack -> resolveTrackAction -> moveOnPlateau -> endTurn
 * Uses the AI decision interface for all choices.
 *
 * Returns the fully updated state after the AI's complete turn.
 */
export function executeAITurn(state: GameState, ai: AIDecision): GameState {
  let current = state

  // 1. Check if the player might skip to adventure
  const player = current.players[current.currentPlayerIndex]
  const hex = getHex(player.pawnHexId)
  if (hex?.hasAdventureStar && !player.pawnInCamp) {
    const choice = ai.chooseAdventureOrMove(current, current.currentPlayerIndex)
    if (choice === 'adventure') {
      // Check if adventure not already completed
      if (hex.adventureChartId && !player.completedAdventures.includes(hex.adventureChartId)) {
        current = advanceTurn(current, { type: 'skipToAdventure' })
        // Adventure resolution would happen here in a full implementation
        // For now, return state in adventure phase
        return current
      }
    }
  }

  // 2. Roll dice
  const diceRoll = rollDice()
  current = advanceTurn(current, { type: 'rollDice', diceRoll })

  // 3. Move on track
  const diceSum = diceRoll[0] + diceRoll[1]
  const validMoves = getValidTrackMoves(current, current.currentPlayerIndex, diceSum)
  if (validMoves.length > 0) {
    const targetSquare = ai.chooseTrackMove(current, validMoves)
    current = advanceTurn(current, { type: 'moveOnTrack', targetSquare })
  }

  // 4. Resolve track action
  if (current.turnPhase === 'resolveTrackAction') {
    const actionChoice = ai.chooseTrackActionTarget(current, current.currentPlayerIndex)
    current = resolveTrackAction(current, actionChoice)
  }

  // 5. Move on plateau
  if (current.turnPhase === 'moveOnPlateau') {
    const currentPlayer = current.players[current.currentPlayerIndex]
    const square = getSquare(currentPlayer.movementTrackPosition)
    const validHexes = getValidHexMoves(current, current.currentPlayerIndex, square.movementAllowance)

    if (validHexes.length > 0) {
      const targetHex = ai.chooseHexMove(current, validHexes)
      current = advanceTurn(current, { type: 'moveOnPlateau', targetHex })
    }
  }

  // 6. End turn
  if (current.turnPhase === 'endTurn') {
    current = advanceTurn(current, { type: 'endTurn' })
  }

  return current
}
