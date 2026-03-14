/**
 * Main menu screen with Victorian expedition journal styling.
 */

import { useState } from 'react'
import { COLORS, FONTS } from '../styles/theme'
import { loadAutoSave, hasSaveData } from '../engine/saveLoad'
import { SaveLoadDialog } from './SaveLoadDialog'
import type { GameState } from '../engine/gameState'

interface MainMenuProps {
  onNewGame: () => void
  onLoadGame: (state: GameState) => void
  hasExistingSave: boolean
}

export function MainMenu({ onNewGame, onLoadGame, hasExistingSave }: MainMenuProps) {
  const [showLoadDialog, setShowLoadDialog] = useState(false)
  const [showNewGameWarning, setShowNewGameWarning] = useState(false)

  const autoSaveState = loadAutoSave()

  const handleNewGame = () => {
    if (autoSaveState) {
      setShowNewGameWarning(true)
    } else {
      onNewGame()
    }
  }

  const handleContinue = () => {
    if (autoSaveState) onLoadGame(autoSaveState)
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.ornamentTop}>--- * ---</div>

        <h1 style={styles.title}>Dinosaurs of the Lost World</h1>

        <p style={styles.subtitle}>
          A faithful adaptation of the 1987 Avalon Hill classic
        </p>

        <div style={styles.divider} />

        <div style={styles.buttonGroup}>
          {autoSaveState && (
            <button style={styles.button} onClick={handleContinue}>
              Continue
            </button>
          )}

          <button style={styles.button} onClick={handleNewGame}>
            New Game
          </button>

          <button
            style={hasExistingSave ? styles.button : { ...styles.button, ...styles.buttonDisabled }}
            disabled={!hasExistingSave}
            onClick={() => setShowLoadDialog(true)}
          >
            Load Game
          </button>
        </div>

        {showNewGameWarning && (
          <div style={styles.warningOverlay}>
            <div style={styles.warningBox}>
              <p style={styles.warningText}>
                This will overwrite your current game. Are you sure?
              </p>
              <div style={styles.warningButtons}>
                <button style={styles.warningButton} onClick={onNewGame}>
                  Yes, start new
                </button>
                <button
                  style={styles.warningButton}
                  onClick={() => setShowNewGameWarning(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        <div style={styles.ornamentBottom}>--- * ---</div>
      </div>

      {showLoadDialog && (
        <SaveLoadDialog
          mode="load"
          onLoad={(state) => {
            setShowLoadDialog(false)
            onLoadGame(state)
          }}
          onClose={() => setShowLoadDialog(false)}
        />
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    background: `linear-gradient(135deg, ${COLORS.darkBrown} 0%, #3d2b10 50%, ${COLORS.darkBrown} 100%)`,
    fontFamily: FONTS.body,
  },
  card: {
    background: `linear-gradient(to bottom, ${COLORS.parchmentLight}, ${COLORS.parchment}, ${COLORS.parchmentDark})`,
    borderRadius: 8,
    padding: '60px 80px',
    maxWidth: 600,
    width: '90%',
    textAlign: 'center',
    boxShadow: `0 8px 32px ${COLORS.shadow}, inset 0 1px 0 rgba(255,255,255,0.3)`,
    border: `3px double ${COLORS.gold}`,
    position: 'relative',
  },
  ornamentTop: {
    fontFamily: FONTS.heading,
    color: COLORS.gold,
    fontSize: 18,
    marginBottom: 16,
    letterSpacing: 8,
  },
  title: {
    fontFamily: FONTS.heading,
    fontSize: 42,
    color: COLORS.darkBrown,
    margin: '0 0 16px',
    lineHeight: 1.2,
    fontWeight: 400,
    textShadow: '1px 1px 2px rgba(139, 105, 20, 0.2)',
  },
  subtitle: {
    fontFamily: FONTS.body,
    fontSize: 18,
    color: COLORS.gold,
    fontStyle: 'italic',
    margin: 0,
  },
  divider: {
    width: '60%',
    height: 1,
    background: `linear-gradient(to right, transparent, ${COLORS.gold}, transparent)`,
    margin: '32px auto',
  },
  buttonGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    alignItems: 'center',
  },
  button: {
    fontFamily: FONTS.heading,
    fontSize: 20,
    padding: '14px 48px',
    background: `linear-gradient(to bottom, ${COLORS.darkBrown}, #1a0f00)`,
    color: COLORS.parchment,
    border: `2px solid ${COLORS.gold}`,
    borderRadius: 4,
    cursor: 'pointer',
    letterSpacing: 2,
    transition: 'all 0.2s',
    width: 260,
  },
  buttonDisabled: {
    opacity: 0.4,
    cursor: 'not-allowed',
  },
  ornamentBottom: {
    fontFamily: FONTS.heading,
    color: COLORS.gold,
    fontSize: 18,
    marginTop: 32,
    letterSpacing: 8,
  },
  warningOverlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0, 0, 0, 0.5)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  warningBox: {
    background: COLORS.parchment,
    border: `2px solid ${COLORS.dangerRed}`,
    borderRadius: 8,
    padding: '24px 32px',
    textAlign: 'center',
    maxWidth: 400,
  },
  warningText: {
    fontFamily: FONTS.body,
    fontSize: 16,
    color: COLORS.darkBrown,
    margin: '0 0 16px',
  },
  warningButtons: {
    display: 'flex',
    gap: 12,
    justifyContent: 'center',
  },
  warningButton: {
    fontFamily: FONTS.heading,
    fontSize: 14,
    padding: '8px 20px',
    background: `linear-gradient(to bottom, ${COLORS.darkBrown}, #1a0f00)`,
    color: COLORS.parchment,
    border: `1px solid ${COLORS.gold}`,
    borderRadius: 4,
    cursor: 'pointer',
    letterSpacing: 1,
  },
}
