/**
 * Movement Track action resolution for Dinosaurs of the Lost World.
 *
 * When a player lands on a Movement Track square, the square type determines
 * which action is triggered. All actions are skipped if the player's pawn
 * is currently in Camp.
 */

import type { GameState } from './gameState'
import { getSquare } from './board'
import { drawEventCard, drawExperienceCardInPlace, getEventCard, getExperienceCard } from './cards'
import { expandToolMarker, getToolMarkerName, TOOLS, type ToolId } from './tools'
import { getValidCreatureMoveTargets } from './creatureMovement'
import type { RandomSource } from './utils'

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
          if (next.hasDeclaredAttackThisTurn) {
            throw new Error('A player cannot declare more than one attack per turn.')
          }
          const creatureHex = next.creaturePositions[creatureId]
          const defenderIndex = next.players.findIndex(
            (candidate) => candidate.id === action.attackExpeditionId,
          )
          const defender = next.players[defenderIndex]
          if (
            !defender ||
            defender.pawnInCamp ||
            creatureHex === 'camp' ||
            defender.pawnHexId !== creatureHex
          ) {
            throw new Error(
              `Creature "${creatureId}" cannot attack expedition ${action.attackExpeditionId} in "${creatureHex}".`,
            )
          }

          next.pendingCreatureAttack = { creatureId, playerIndex: defenderIndex }
          if (defender.capturedByApemen) {
            defender.capturedByApemen = false
            next.gameLog.push(`${defender.name} escapes the Apemen when ${creatureId} attacks.`)
          }
          next.hasDeclaredAttackThisTurn = true
          next.combatResumePhase = 'moveOnPlateau'
          next.combatSubPhase = 'creatureRoll'
          next.combatCreatureDieRoll = null
          next.lastCombatResult = null
          next.turnPhase = 'combat'
          next.gameLog.push(
            `${player.name} sends ${creatureId} to attack ${defender.name}.`,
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
        next.gameLog.push(`${player.name} draws ${card.name} (movement ${card.movementValue}).`)
        next.cardNotification = {
          cardType: 'experience',
          cardId,
          name: card.name,
          description: `Movement value: ${card.movementValue}${card.specialAbility ? ` | Special: ${card.specialAbility}` : ''}`,
          immediate: false,
        }
      }
      break
    }

    case 'event': {
      // Draw one Event Card from the deck (uses drawEventCard logic from cards.ts)
      reshuffleDeckIfEmpty(next.eventDeck, next.eventDiscard, random)
      if (next.eventDeck.length > 0) {
        const cardId = next.eventDeck[0]
        const card = getEventCard(cardId)
        next = drawEventCard(next, playerIndex, random, 'moveOnPlateau')

        next.cardNotification = {
          cardType: 'event',
          cardId,
          name: card.name,
          description: card.rulesText ?? card.description,
          immediate: card.isImmediate,
        }
      }
      break
    }

    case 'findTool': {
      // Draw one tool from the face-down tool pile
      if (next.toolPile.length > 0) {
        const toolId = next.toolPile.shift()! as ToolId
        player.tools.push(...expandToolMarker(toolId))
        if (toolId === 'rifle') {
          player.rifleAmmo.push(5)
        }
        const tool = TOOLS[toolId]
        const toolName = getToolMarkerName(toolId)
        next.gameLog.push(`${player.name} finds ${toolName}!`)
        next.cardNotification = {
          cardType: 'tool',
          cardId: toolId,
          name: toolName,
          description: `${tool?.category === 'weapon' ? 'Weapon' : 'Tool'}`,
          immediate: false,
        }
      }
      break
    }

    case 'start': {
      // No action on start square
      break
    }
  }

  if (!next.pendingEventResolution && !next.pendingCreatureAttack) {
    next.turnPhase = next.players[playerIndex].capturedByApemen ? 'endTurn' : 'moveOnPlateau'
  }
  return next
}

import { reshuffleDeckIfEmpty } from './utils'
