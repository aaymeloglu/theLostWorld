/**
 * Pure logic extracted from GameView. Phase predicates and click-routing
 * decisions live here so they can be tested without rendering React.
 */

import type { GameState, PlayerState } from '../engine/gameState'
import { getSquare } from '../engine/board'
import { getTileById } from '../engine/tiles'
import { getValidCreatureMoveTargets } from '../engine/creatureMovement'

export interface ClimbTreePeek {
  hexId: string
  tileName: string
  tileType: string
}

export interface MoveCreatureSelection {
  creatureId: string
  fromHex: string
  targetHex?: string
}

export function isClimbTreePhase(
  gameState: GameState,
  currentPlayer: PlayerState,
): boolean {
  return (
    gameState.turnPhase === 'resolveTrackAction' &&
    !currentPlayer.pawnInCamp &&
    getSquare(currentPlayer.movementTrackPosition).type === 'climbTree'
  )
}

export function isMoveCreaturePhase(
  gameState: GameState,
  currentPlayer: PlayerState,
): boolean {
  return (
    gameState.turnPhase === 'resolveTrackAction' &&
    !currentPlayer.pawnInCamp &&
    getSquare(currentPlayer.movementTrackPosition).type === 'moveCreature'
  )
}

/**
 * When a creature has been picked up but not yet placed, the valid hex
 * targets become its neighbors instead of the player's normal move set.
 */
export function getEffectiveValidHexMoves(
  isMoveCreaturePhaseFlag: boolean,
  moveCreatureSelection: MoveCreatureSelection | null,
  validHexMoves: string[],
): string[] {
  if (
    isMoveCreaturePhaseFlag &&
    moveCreatureSelection &&
    !moveCreatureSelection.targetHex
  ) {
    return getValidCreatureMoveTargets(
      moveCreatureSelection.creatureId,
      moveCreatureSelection.fromHex,
    )
  }
  return validHexMoves
}

export type HexClickAction =
  | { kind: 'moveOnPlateau'; targetHex: string }
  | { kind: 'setClimbTreePeek'; peek: ClimbTreePeek }
  | { kind: 'setMoveCreatureSelection'; selection: MoveCreatureSelection }
  | { kind: 'none' }

export interface HexClickContext {
  gameState: GameState
  isClimbTreePhase: boolean
  isMoveCreaturePhase: boolean
  climbTreePeek: ClimbTreePeek | null
  moveCreatureSelection: MoveCreatureSelection | null
}

/**
 * Decide what a click on a plateau hex should do given the current phase
 * and any in-flight selection. Returns a discriminated action; the caller
 * is responsible for dispatching engine actions / updating UI state.
 */
export function routeHexClick(
  ctx: HexClickContext,
  hexId: string,
): HexClickAction {
  const { gameState, climbTreePeek, moveCreatureSelection } = ctx

  if (gameState.turnPhase === 'moveOnPlateau') {
    return { kind: 'moveOnPlateau', targetHex: hexId }
  }

  if (ctx.isClimbTreePhase && !climbTreePeek) {
    const tileId = gameState.unexploredTileAssignments[hexId]
    if (tileId && !gameState.revealedHexes[hexId]) {
      const tile = getTileById(tileId)
      return {
        kind: 'setClimbTreePeek',
        peek: { hexId, tileName: tile.name, tileType: tile.type },
      }
    }
    return { kind: 'none' }
  }

  if (ctx.isMoveCreaturePhase) {
    if (!moveCreatureSelection) {
      const entry = Object.entries(gameState.creaturePositions).find(
        ([, pos]) => pos === hexId,
      )
      if (entry) {
        return {
          kind: 'setMoveCreatureSelection',
          selection: { creatureId: entry[0], fromHex: hexId },
        }
      }
      return { kind: 'none' }
    }
    if (!moveCreatureSelection.targetHex) {
      const validTargets = getValidCreatureMoveTargets(
        moveCreatureSelection.creatureId,
        moveCreatureSelection.fromHex,
      )
      if (validTargets.includes(hexId)) {
        return {
          kind: 'setMoveCreatureSelection',
          selection: { ...moveCreatureSelection, targetHex: hexId },
        }
      }
    }
  }

  return { kind: 'none' }
}

export type ResolveTrackActionPlan =
  | { kind: 'clearClimbTreePeek' }
  | { kind: 'confirmCreatureMove'; creatureId: string; targetHex: string }
  | { kind: 'defaultResolve' }

/**
 * Decide what the "resolve track action" button should do given the current
 * phase predicates and selection state. The climb-tree-peek case fires first
 * because clicking the button after peeking should dismiss the peek without
 * dispatching the engine resolve (the original handler ran both).
 */
export function planResolveTrackAction(
  isClimbTreePhaseFlag: boolean,
  climbTreePeek: ClimbTreePeek | null,
  isMoveCreaturePhaseFlag: boolean,
  moveCreatureSelection: MoveCreatureSelection | null,
): ResolveTrackActionPlan[] {
  const plan: ResolveTrackActionPlan[] = []
  if (isClimbTreePhaseFlag && climbTreePeek) {
    plan.push({ kind: 'clearClimbTreePeek' })
  }
  if (
    isMoveCreaturePhaseFlag &&
    moveCreatureSelection?.targetHex
  ) {
    plan.push({
      kind: 'confirmCreatureMove',
      creatureId: moveCreatureSelection.creatureId,
      targetHex: moveCreatureSelection.targetHex,
    })
    return plan
  }
  plan.push({ kind: 'defaultResolve' })
  return plan
}
