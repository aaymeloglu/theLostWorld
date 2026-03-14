/**
 * Turn state machine for Dinosaurs of the Lost World.
 *
 * advanceTurn is a pure function: given current GameState and a TurnAction,
 * it returns a new GameState. It never mutates the input.
 */

import type { GameState, TurnPhase } from './gameState'
import { getHex } from './hexMap'
import { applyHazardReentry, revealTile } from './exploration'

// --- TurnAction discriminated union ---

export type TurnAction =
  | { type: 'rollDice'; diceRoll: [number, number] }
  | { type: 'moveOnTrack'; targetSquare: number }
  | { type: 'resolveTrackAction'; choice?: string }
  | { type: 'moveOnPlateau'; targetHex: string }
  | { type: 'resolveEncounter'; choice?: string }
  | { type: 'skipToAdventure' }
  | { type: 'endTurn' }

// --- Phase validation ---

/** Map from action type to the phase(s) it is valid in. */
const VALID_PHASES: Record<TurnAction['type'], TurnPhase[]> = {
  rollDice: ['rollDice'],
  moveOnTrack: ['moveOnTrack'],
  resolveTrackAction: ['resolveTrackAction'],
  moveOnPlateau: ['moveOnPlateau'],
  resolveEncounter: ['resolveEncounter'],
  skipToAdventure: ['rollDice'],
  endTurn: ['endTurn'],
}

function validateAction(phase: TurnPhase, action: TurnAction): void {
  const allowed = VALID_PHASES[action.type]
  if (!allowed || !allowed.includes(phase)) {
    throw new Error(
      `Invalid action "${action.type}" during phase "${phase}". ` +
      `Expected one of: ${allowed?.join(', ') ?? 'none'}.`,
    )
  }
}

// --- Core turn advancement ---

export function advanceTurn(state: GameState, action: TurnAction): GameState {
  validateAction(state.turnPhase, action)

  const next = structuredClone(state)
  const player = next.players[next.currentPlayerIndex]

  switch (action.type) {
    case 'rollDice': {
      next.currentDiceRoll = action.diceRoll
      next.turnPhase = 'moveOnTrack'
      break
    }

    case 'moveOnTrack': {
      player.movementTrackPosition = action.targetSquare
      next.turnPhase = 'resolveTrackAction'
      break
    }

    case 'resolveTrackAction': {
      // Placeholder: just advance to moveOnPlateau.
      // Actual action resolution (draw cards, find tools, etc.) will be added in Phase 4.
      next.turnPhase = 'moveOnPlateau'
      break
    }

    case 'moveOnPlateau': {
      player.pawnHexId = action.targetHex
      player.pawnInCamp = action.targetHex === 'camp'
      const afterArrival = resolvePlateauArrival(next, action.targetHex)
      afterArrival.turnPhase = 'endTurn'
      return afterArrival
    }

    case 'resolveEncounter': {
      // Placeholder for future implementation
      next.turnPhase = 'endTurn'
      break
    }

    case 'skipToAdventure': {
      // Validate that the pawn is on a landmark hex with an adventure star
      const hex = getHex(player.pawnHexId)
      if (!hex || !hex.hasAdventureStar) {
        throw new Error(
          `Cannot skip to adventure: pawn is on "${player.pawnHexId}" which is not a landmark with an adventure.`,
        )
      }
      next.turnPhase = 'adventure'
      break
    }

    case 'endTurn': {
      if (next.extraTurn) {
        next.extraTurn = false
        next.currentDiceRoll = null
        next.turnPhase = 'rollDice'
        break
      }
      advanceToNextPlayer(next)
      break
    }
  }

  return next
}

function resolvePlateauArrival(state: GameState, targetHex: string): GameState {
  if (state.unexploredTileAssignments[targetHex] && !state.revealedHexes[targetHex]) {
    return revealTile(state, targetHex)
  }

  if (state.revealedHexes[targetHex]?.startsWith('hazard')) {
    return applyHazardReentry(state, targetHex)
  }

  return state
}

// --- End turn: advance to next player ---

function advanceToNextPlayer(state: GameState): void {
  const playerCount = state.players.length
  let nextIndex = (state.currentPlayerIndex + 1) % playerCount
  let wrapped = nextIndex < state.currentPlayerIndex

  // Check if the next player has lostTurn — if so, clear it and skip
  if (state.players[nextIndex].lostTurn) {
    state.players[nextIndex].lostTurn = false
    nextIndex = (nextIndex + 1) % playerCount
    if (!wrapped) {
      wrapped = nextIndex < state.currentPlayerIndex || nextIndex === 0
    }
  }

  if (wrapped) {
    state.turnNumber++
  }

  state.currentPlayerIndex = nextIndex
  state.currentDiceRoll = null
  state.turnPhase = 'rollDice'
}
