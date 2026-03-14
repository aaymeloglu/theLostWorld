/**
 * Phase-aware action buttons panel at the bottom of the game view.
 */

import type { TurnPhase } from '../engine/gameState'
import styles from './ActionPanel.module.css'

interface ActionPanelProps {
  phase: TurnPhase
  onRollDice: () => void
  onResolveTrackAction: () => void
  onEndTurn: () => void
  diceRoll: [number, number] | null
}

export function ActionPanel({
  phase,
  onRollDice,
  onResolveTrackAction,
  onEndTurn,
  diceRoll,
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
        return (
          <button className={styles.actionButton} onClick={onResolveTrackAction}>
            Resolve Action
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
