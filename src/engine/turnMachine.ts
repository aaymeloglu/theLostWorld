/**
 * Turn state machine for Dinosaurs of the Lost World.
 *
 * advanceTurn is a pure function: given current GameState and a TurnAction,
 * it returns a new GameState. It never mutates the input.
 */

import type { GameState, TurnPhase } from './gameState'
import { advanceAdventure, completeAdventure, exitAdventure, getAvailableAdventureId, startAdventure } from './adventures'
import { ADVENTURES } from './adventureData'
import { getExperienceCard, playExperienceCard } from './cards'
import { resolveCombat as resolveCombatEngine, advanceChase as advanceChaseEngine, type WeaponChoice } from './combat'
import { applyHazardReentry, revealTile } from './exploration'
import { isWaterHex } from './hexMap'
import { resolveTrackAction as resolveTrackSquare, type TrackActionChoice } from './trackActions'

// --- TurnAction discriminated union ---

export type TurnAction =
  | { type: 'rollDice'; diceRoll: [number, number] }
  | { type: 'moveOnTrack'; targetSquare: number }
  | { type: 'resolveTrackAction'; choice?: TrackActionChoice }
  | { type: 'moveOnPlateau'; targetHex: string }
  | { type: 'resolveEncounter'; choice?: string }
  | { type: 'skipToAdventure' }
  | { type: 'rollAdventureDie'; dieRoll: number }
  | { type: 'useAdventureExperienceCard'; cardId: string }
  | { type: 'resolveCombat'; weaponChoices: WeaponChoice[]; expeditionDieRolls: number[] }
  | { type: 'advanceChase'; expeditionDieRoll: number; creatureDieRoll: number }
  | { type: 'continueCombat' }
  | { type: 'endAdventure' }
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
  rollAdventureDie: ['adventure'],
  useAdventureExperienceCard: ['adventure'],
  resolveCombat: ['combat'],
  advanceChase: ['chase'],
  continueCombat: ['combat'],
  endAdventure: ['adventureEnd'],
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
      return resolveTrackSquare(state, action.choice)
    }

    case 'moveOnPlateau': {
      player.pawnHexId = action.targetHex
      player.pawnInCamp = action.targetHex === 'camp'
      player.protectedFromAttacksIn = player.protectedFromAttacksIn.filter(
        (hexId) => hexId === action.targetHex,
      )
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
      const adventureId = getAvailableAdventureId(state, next.currentPlayerIndex)
      if (!adventureId) {
        throw new Error(
          `Cannot skip to adventure: pawn is on "${player.pawnHexId}" which is not a landmark with an adventure.`,
        )
      }
      return startAdventure(state, next.currentPlayerIndex, adventureId)
    }

    case 'rollAdventureDie': {
      if (action.dieRoll < 1 || action.dieRoll > 6) {
        throw new Error(`Adventure die roll must be between 1 and 6, got ${action.dieRoll}`)
      }
      const result = advanceAdventure(state, next.currentPlayerIndex, action.dieRoll)
      return result.state
    }

    case 'useAdventureExperienceCard': {
      const movement = getExperienceCard(action.cardId).movementValue
      const stateAfterCard = playExperienceCard(
        state,
        next.currentPlayerIndex,
        action.cardId,
        'movement',
      )
      const result = advanceAdventure(
        stateAfterCard,
        next.currentPlayerIndex,
        movement,
      )
      return result.state
    }

    case 'resolveCombat': {
      const attack = state.pendingCreatureAttack
      if (!attack) throw new Error('No pending creature attack')
      const result = resolveCombatEngine(
        state,
        attack.creatureId,
        attack.playerIndex,
        action.weaponChoices,
        state.combatCreatureDieRoll!,
        action.expeditionDieRolls,
      )
      const afterCombat = result.state
      afterCombat.combatSubPhase = 'result'
      afterCombat.lastCombatResult = {
        outcome: result.outcome,
        creatureStrength: result.creatureStrength,
        expeditionStrength: result.expeditionStrength,
      }
      // Stay in combat phase to show result (even if chase was initialized)
      afterCombat.turnPhase = 'combat'
      // Preserve pendingCreatureAttack so we know the creature for result display
      afterCombat.pendingCreatureAttack = attack
      return afterCombat
    }

    case 'continueCombat': {
      // Player has seen the combat result, now transition appropriately
      if (next.lastCombatResult?.outcome === 'lose') {
        // Chase was already initialized by resolveCombat engine
        next.turnPhase = 'chase'
      } else {
        // Win or draw — return to adventure if in one, otherwise end turn
        const p = next.players[next.currentPlayerIndex]
        if (p.currentAdventure) {
          next.turnPhase = 'adventure'
        } else {
          next.turnPhase = 'endTurn'
        }
      }
      next.combatSubPhase = null
      next.combatCreatureDieRoll = null
      next.lastCombatResult = null
      next.pendingCreatureAttack = null
      return next
    }

    case 'advanceChase': {
      return advanceChaseEngine(state, action.expeditionDieRoll, action.creatureDieRoll)
    }

    case 'endAdventure': {
      const adventureId = player.currentAdventure
      if (!adventureId) {
        throw new Error('Player is not in an adventure')
      }
      const adventure = ADVENTURES[adventureId]
      const frame = adventure.frames[player.currentAdventureFrame - 1]
      if (frame?.isComplete) {
        return completeAdventure(state, next.currentPlayerIndex)
      }
      return exitAdventure(state, next.currentPlayerIndex, 'Adventure ended').state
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
  const player = state.players[state.currentPlayerIndex]
  if (isWaterHex(targetHex)) {
    player.mustEndTurnInWater = false
  }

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
