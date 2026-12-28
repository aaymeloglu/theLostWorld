/**
 * Movement Track action resolution for Dinosaurs of the Lost World.
 *
 * When a player lands on a Movement Track square, the square type determines
 * which action is triggered. All actions are skipped if the player's pawn
 * is currently in Camp.
 */

import type { GameState } from './gameState'
import { CREATURES, type CreatureId } from './creatures'
import { getSquare } from './board'
import { drawEventCard, drawExperienceCardInPlace, getExperienceCard } from './cards'
import { drawToolFromPileInPlace } from './losses'
import { getValidCreatureMoveTargets } from './creatureMovement'
import type { RandomSource } from './utils'

/**
 * Whether a Move-a-Creature attack may target this expedition: another
 * player's (§8.1B), outside Camp, in the Creature's hex, and not allied with
 * the Indians or Apemen doing the attacking (§8.53).
 */
export function canCreatureAttackExpedition(
  state: GameState,
  creatureId: string,
  defenderIndex: number,
  moverIndex: number,
  /** Where the Creature will be when it attacks (after a move); defaults to where it is. */
  creatureHex = state.creaturePositions[creatureId],
): boolean {
  const defender = state.players[defenderIndex]
  if (!defender || defenderIndex === moverIndex || defender.pawnInCamp) return false
  if (!creatureHex || creatureHex === 'camp' || defender.pawnHexId !== creatureHex) return false
  if (creatureId === 'indians' && defender.allies.includes('indianAlly')) return false
  if (creatureId === 'apemen' && defender.allies.includes('apemenAlly')) return false
  return true
}

// --- TrackActionChoice discriminated union ---

export type TrackActionChoice =
  | { type: 'climbTree'; targetHex?: string }
  | { type: 'findTrail' }
  | { type: 'moveCreature'; creatureId: string; targetHex?: string; attackExpeditionId?: number }
  | { type: 'experience' }
  | { type: 'event' }
  | { type: 'findTool' }

/**
 * Resolve the action for the current player's Movement Track square.
 *
 * Returns a new GameState with the action's effects applied.
 * The turnPhase is advanced to 'moveOnPlateau' after resolution.
 *
 * All actions are SKIPPED (no effect) if the player's pawn is in Camp,
 * but the player still gets their hex movement allowance.
 */
export function resolveTrackAction(
  state: GameState,
  action?: TrackActionChoice,
  random: RandomSource = Math.random,
): GameState {
  let next = structuredClone(state)
  next.cardNotification = null
  const playerIndex = next.currentPlayerIndex
  const player = next.players[playerIndex]
  const square = getSquare(player.movementTrackPosition)

  const startedInCamp = player.pawnInCamp

  // All actions skipped if pawn is in camp
  if (player.pawnInCamp) {
    next.turnPhase = 'moveOnPlateau'
    return next
  }

  switch (square.type) {
    case 'climbTree': {
      // Peeking is a UI-only action; state just advances phase.
      break
    }

    case 'findTrail': {
      // Player gets an extra turn after this one.
      next.extraTurn += 1
      break
    }

    case 'moveCreature': {
      // In solitaire the Creature Chart movement performed immediately after
      // Movement Track movement replaces the normal Move-a-Creature instruction.
      if (next.solitaire) break
      if (action && action.type === 'moveCreature') {
        const { creatureId, targetHex } = action
        const currentHex = next.creaturePositions[creatureId]
        if (!currentHex) {
          throw new Error(`Creature "${creatureId}" is not on the plateau.`)
        }
        if (targetHex && targetHex !== currentHex) {
          const validTargets = getValidCreatureMoveTargets(creatureId, currentHex)
          if (validTargets.includes(targetHex)) {
            next.creaturePositions[creatureId] = targetHex
          } else {
            throw new Error(
              `Cannot move creature "${creatureId}" to "${targetHex}": destination is not legal from "${currentHex}".`,
            )
          }
        }

        if (action.attackExpeditionId !== undefined) {
          const defenderIndex = next.players.findIndex(
            (candidate) => candidate.id === action.attackExpeditionId,
          )
          const defender = next.players[defenderIndex]
          if (!canCreatureAttackExpedition(next, creatureId, defenderIndex, playerIndex)) {
            throw new Error(
              `Creature "${creatureId}" cannot attack expedition ${action.attackExpeditionId} in "${next.creaturePositions[creatureId]}".`,
            )
          }

          next.pendingCreatureAttack = { creatureId, playerIndex: defenderIndex }
          if (defender.capturedByApemen) {
            defender.capturedByApemen = false
            next.gameLog.push(`${defender.name} escapes the Apemen.`)
          }
          // The Creature's attack is its own (§8.3): it leaves the mover's
          // expedition attack and trading (§11) open for later this turn.
          next.combatResumePhase = 'moveOnPlateau'
          next.combatSubPhase = 'creatureRoll'
          next.combatCreatureDieRoll = null
          next.lastCombatResult = null
          next.turnPhase = 'combat'
          next.gameLog.push(
            `${player.name} sends ${CREATURES[creatureId as CreatureId]?.name ?? creatureId} to attack ${defender.name}.`,
          )
        }
      }
      break
    }

    case 'experience': {
      // Draw one Experience Card through the shared draw so the 5-card hand
      // limit and reshuffle-from-discard always apply (#65).
      const cardId = drawExperienceCardInPlace(next, playerIndex, random)
      if (cardId !== null) {
        const card = getExperienceCard(cardId)
        // Experience Cards are held secretly; the journal is public.
        next.gameLog.push(`${player.name} draws an Experience Card.`)
        next.cardNotification = {
          cardType: 'experience',
          playerIndex,
          cardId,
          name: card.name,
          description: `Move ${card.movementValue}${card.specialAbility === 'reroll' ? ' or reroll one die' : ''}`,
          immediate: false,
        }
      }
      break
    }

    case 'event': {
      // Draw one Event Card from the deck (uses drawEventCard logic from cards.ts)
      reshuffleDeckIfEmpty(next.eventDeck, next.eventDiscard, random)
      if (next.eventDeck.length > 0) {
        next = drawEventCard(next, playerIndex, random, 'moveOnPlateau')
      }
      break
    }

    case 'findTool': {
      drawToolFromPileInPlace(next, playerIndex)
      break
    }

    case 'start': {
      // No action on start square
      break
    }
  }

  if (!next.pendingEventResolution && !next.pendingCreatureAttack) {
    // An Event that sends the expedition back to Camp ("return immediately to
    // Camp and lose a turn": evt_05, 16, 18) ends its turn; there is no move left.
    const sentToCamp = !startedInCamp && next.players[playerIndex].pawnInCamp
    next.turnPhase = next.players[playerIndex].capturedByApemen || sentToCamp ? 'endTurn' : 'moveOnPlateau'
  }
  return next
}

import { reshuffleDeckIfEmpty } from './utils'
