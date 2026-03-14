/**
 * Phase-aware action buttons panel at the bottom of the game view.
 */

import type { TurnPhase } from '../engine/gameState'
import { COLORS, FONTS } from '../styles/theme'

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
          <button style={styles.actionButton} onClick={onRollDice}>
            Roll Dice
          </button>
        )

      case 'moveOnTrack':
        return (
          <div style={styles.instruction}>
            Select your destination on the movement track
            {diceRoll && (
              <span style={styles.diceInfo}>
                {' '}(rolled {diceRoll[0] + diceRoll[1]})
              </span>
            )}
          </div>
        )

      case 'resolveTrackAction':
        return (
          <button style={styles.actionButton} onClick={onResolveTrackAction}>
            Resolve Action
          </button>
        )

      case 'moveOnPlateau':
        return (
          <div style={styles.instruction}>
            Move your pawn on the Lost World map
          </div>
        )

      case 'endTurn':
        return (
          <button style={styles.actionButton} onClick={onEndTurn}>
            End Turn
          </button>
        )

      case 'resolveEncounter':
        return (
          <div style={styles.instruction}>
            Resolving encounter...
          </div>
        )

      case 'combat':
        return (
          <div style={styles.instruction}>
            Combat in progress...
          </div>
        )

      case 'chase':
        return (
          <div style={styles.instruction}>
            Chase sequence...
          </div>
        )

      case 'adventure':
        return (
          <div style={styles.instruction}>
            Adventure in progress...
          </div>
        )

      default:
        return null
    }
  }

  return (
    <div style={styles.container}>
      <span style={styles.phaseLabel}>Phase: {phase}</span>
      {renderContent()}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    padding: '12px 24px',
    background: `linear-gradient(to bottom, ${COLORS.parchmentDark}, ${COLORS.parchment})`,
    borderTop: `2px solid ${COLORS.gold}`,
    fontFamily: FONTS.body,
    minHeight: 50,
  },
  phaseLabel: {
    fontFamily: FONTS.heading,
    fontSize: 14,
    color: COLORS.gold,
    textTransform: 'capitalize',
  },
  actionButton: {
    fontFamily: FONTS.heading,
    fontSize: 18,
    padding: '10px 36px',
    background: `linear-gradient(to bottom, ${COLORS.darkBrown}, #1a0f00)`,
    color: COLORS.parchment,
    border: `2px solid ${COLORS.gold}`,
    borderRadius: 4,
    cursor: 'pointer',
    letterSpacing: 1,
    transition: 'transform 0.1s',
  },
  instruction: {
    fontFamily: FONTS.body,
    fontSize: 16,
    color: COLORS.darkBrown,
    fontStyle: 'italic',
  },
  diceInfo: {
    color: COLORS.gold,
    fontWeight: 600,
  },
}
