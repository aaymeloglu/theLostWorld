/**
 * Movement Track action resolution for Dinosaurs of the Lost World.
 *
 * When a player lands on a Movement Track square, the square type determines
 * which action is triggered. All actions are skipped if the player's pawn
 * is currently in Camp.
 */

import type { GameState } from './gameState'
import { getSquare } from './board'
import { getNeighbors } from './hexMap'
import { getEventCard, getExperienceCard, applyEventEffect } from './cards'
import { TOOLS } from './tools'

// --- TrackActionChoice discriminated union ---

export type TrackActionChoice =
  | { type: 'climbTree'; targetHex?: string }
  | { type: 'findTrail' }
  | { type: 'moveCreature'; creatureId: string; targetHex: string; attackExpeditionId?: number }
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
): GameState {
  const next = structuredClone(state)
  next.cardNotification = null
  const player = next.players[next.currentPlayerIndex]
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
      next.extraTurn = true
      break
    }

    case 'moveCreature': {
      if (action && action.type === 'moveCreature') {
        const { creatureId, targetHex } = action
        const currentHex = next.creaturePositions[creatureId]
        if (currentHex) {
          const neighbors = getNeighbors(currentHex)
          if (neighbors.includes(targetHex)) {
            next.creaturePositions[creatureId] = targetHex
          } else {
            throw new Error(
              `Cannot move creature "${creatureId}" to "${targetHex}": not adjacent to "${currentHex}".`,
            )
          }
        }
        // attackExpeditionId is accepted but combat is wired in Phase 7
      }
      break
    }

    case 'experience': {
      // Draw one Experience Card from the deck
      if (next.experienceDeck.length === 0 && next.experienceDiscard.length > 0) {
        next.experienceDeck = shuffle([...next.experienceDiscard])
        next.experienceDiscard = []
      }
      if (next.experienceDeck.length > 0) {
        const cardId = next.experienceDeck.shift()!
        player.experienceCards.push(cardId)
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
      if (next.eventDeck.length === 0 && next.eventDiscard.length > 0) {
        next.eventDeck = shuffle([...next.eventDiscard])
        next.eventDiscard = []
      }
      if (next.eventDeck.length > 0) {
        const cardId = next.eventDeck.shift()!
        const card = getEventCard(cardId)

        if (card.isImmediate) {
          // Red cards: resolve immediately and discard
          applyEventEffect(next, next.currentPlayerIndex, card)
          next.eventDiscard.push(cardId)
          next.gameLog.push(`${player.name} draws ${card.name} — ${card.description}`)
        } else {
          // Black cards: add to player's hand
          player.eventCards.push(cardId)
          next.gameLog.push(`${player.name} draws ${card.name}.`)
        }

        next.cardNotification = {
          cardType: 'event',
          cardId,
          name: card.name,
          description: card.description,
          immediate: card.isImmediate,
        }
      }
      break
    }

    case 'findTool': {
      // Draw one tool from the face-down tool pile
      if (next.toolPile.length > 0) {
        const toolId = next.toolPile.shift()!
        player.tools.push(toolId)
        if (toolId === 'rifle') {
          player.rifleAmmo.push(5)
        }
        const tool = TOOLS[toolId as keyof typeof TOOLS]
        const toolName = tool?.name ?? toolId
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

  next.turnPhase = 'moveOnPlateau'
  return next
}

import { shuffle } from './utils'
