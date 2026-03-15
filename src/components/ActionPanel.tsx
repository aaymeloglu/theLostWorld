/**
 * Phase-aware action buttons panel at the bottom of the game view.
 */

import type { TurnPhase } from '../engine/gameState'
import type { MovementTrackSquareType } from '../engine/board'
import { CREATURES, type CreatureId } from '../engine/creatures'
import styles from './ActionPanel.module.css'

interface ClimbTreePeek {
  hexId: string
  tileName: string
  tileType: string
}

const SQUARE_TYPE_LABELS: Record<MovementTrackSquareType, string> = {
  climbTree: 'Climb a Tree',
  findTrail: 'Find a Trail',
  moveCreature: 'Move a Creature',
  experience: 'Draw Experience Card',
  event: 'Draw Event Card',
  findTool: 'Find a Tool',
  start: 'Start',
}

export interface MoveCreatureSelection {
  creatureId: string
  fromHex: string
  targetHex?: string
}

interface ActionPanelProps {
  phase: TurnPhase
  onRollDice: () => void
  onResolveTrackAction: () => void
  onEndTurn: () => void
  diceRoll: [number, number] | null
  isClimbTree?: boolean
  climbTreePeek?: ClimbTreePeek | null
  trackSquareType?: MovementTrackSquareType
  pawnInCamp?: boolean
  isMoveCreature?: boolean
  moveCreatureSelection?: MoveCreatureSelection | null
  onCancelMoveCreature?: () => void
}

function creatureName(id: string): string {
  return CREATURES[id as CreatureId]?.name ?? id
}

export function ActionPanel({
  phase,
  onRollDice,
  onResolveTrackAction,
  onEndTurn,
  diceRoll,
  isClimbTree,
  climbTreePeek,
  trackSquareType,
  pawnInCamp,
  isMoveCreature,
  moveCreatureSelection,
  onCancelMoveCreature,
}: ActionPanelProps) {
  const renderContent = () => {
    switch (phase) {
      case 'rollDice':
        return (
          <button className={styles.actionButton} onClick={onRollDice}>
            Roll Dice
          </button>
        )

      case 'moveOnTrack':
        return (
          <div className={styles.instruction}>
            Select your destination on the movement track
            {diceRoll && (
              <span className={styles.diceInfo}>
                {' '}(rolled {diceRoll[0] + diceRoll[1]})
              </span>
            )}
          </div>
        )

      case 'resolveTrackAction':
        if (isClimbTree && climbTreePeek) {
          return (
            <>
              <div className={styles.instruction}>
                You peeked and found: <strong>{climbTreePeek.tileName}</strong>
              </div>
              <button className={styles.actionButton} onClick={onResolveTrackAction}>
                Done Peeking
              </button>
            </>
          )
        }
        if (isClimbTree) {
          return (
            <div className={styles.instruction}>
              Select an unexplored tile on the map to peek at
            </div>
          )
        }
        if (pawnInCamp) {
          const label = trackSquareType ? SQUARE_TYPE_LABELS[trackSquareType] : 'Action'
          return (
            <>
              <div className={styles.instruction}>
                {label} — skipped while your pawn is in Camp
              </div>
              <button className={styles.actionButton} onClick={onResolveTrackAction}>
                Continue
              </button>
            </>
          )
        }
        if (isMoveCreature) {
          if (!moveCreatureSelection) {
            return (
              <div className={styles.instruction}>
                Select a creature on the map to move
              </div>
            )
          }
          if (!moveCreatureSelection.targetHex) {
            return (
              <>
                <div className={styles.instruction}>
                  Moving <strong>{creatureName(moveCreatureSelection.creatureId)}</strong> — select an adjacent hex
                </div>
                <button className={styles.actionButton} onClick={onCancelMoveCreature}>
                  Cancel
                </button>
              </>
            )
          }
          return (
            <>
              <div className={styles.instruction}>
                Move <strong>{creatureName(moveCreatureSelection.creatureId)}</strong> to {moveCreatureSelection.targetHex}?
              </div>
              <button className={styles.actionButton} onClick={onResolveTrackAction}>
                Confirm Move
              </button>
              <button className={styles.actionButton} onClick={onCancelMoveCreature}>
                Cancel
              </button>
            </>
          )
        }
        return (
          <button className={styles.actionButton} onClick={onResolveTrackAction}>
            {trackSquareType ? SQUARE_TYPE_LABELS[trackSquareType] : 'Resolve Action'}
          </button>
        )

      case 'moveOnPlateau':
        return (
          <div className={styles.instruction}>
            Move your pawn on the Lost World map
          </div>
        )

      case 'endTurn':
        return (
          <button className={styles.actionButton} onClick={onEndTurn}>
            End Turn
          </button>
        )

      case 'resolveEncounter':
        return (
          <div className={styles.instruction}>
            Resolving encounter...
          </div>
        )

      case 'combat':
        return (
          <div className={styles.instruction}>
            Combat in progress...
          </div>
        )

      case 'chase':
        return (
          <div className={styles.instruction}>
            Chase sequence...
          </div>
        )

      case 'adventure':
        return (
          <div className={styles.instruction}>
            Adventure in progress...
          </div>
        )

      default:
        return null
    }
  }

  return (
    <div className={styles.container}>
      <span className={styles.phaseLabel}>Phase: {phase}</span>
      {renderContent()}
    </div>
  )
}
