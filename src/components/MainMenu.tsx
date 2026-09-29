/**
 * Main menu screen with Victorian expedition journal styling.
 */

import { useState } from 'react'
import { isUsingMemoryStorage, loadAutoSave } from '../engine/saveLoad'
import { SaveLoadDialog } from './SaveLoadDialog'
import { RulesGuide } from './RulesGuide'
import type { GameState } from '../engine/gameState'
import styles from './MainMenu.module.css'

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
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.ornamentTop}>--- * ---</div>

        <h1 className={styles.title}>Dinosaurs of the Lost World</h1>

        <p className={styles.subtitle}>
          A faithful adaptation of the 1987 Avalon Hill classic
        </p>

        {isUsingMemoryStorage() && (
          <p className={styles.storageNotice} role="note">
            Your browser is blocking site storage, so saved games will be lost when this tab closes.
          </p>
        )}

        <div className={styles.divider} />

        <div className={styles.buttonGroup}>
          {autoSaveState && (
            <button className={styles.button} onClick={handleContinue}>
              Continue
            </button>
          )}

          <button className={styles.button} onClick={handleNewGame}>
            New Game
          </button>

          <button
            className={`${styles.button} ${!hasExistingSave ? styles.buttonDisabled : ''}`}
            disabled={!hasExistingSave}
            onClick={() => setShowLoadDialog(true)}
          >
            Load Game
          </button>
          <RulesGuide label="How to Play" className={styles.rulesButton} />
        </div>

        {showNewGameWarning && (
          <div className={styles.warningOverlay}>
            <div className={styles.warningBox}>
              <p className={styles.warningText}>
                This will overwrite your current game. Are you sure?
              </p>
              <div className={styles.warningButtons}>
                <button className={styles.warningButton} onClick={onNewGame}>
                  Yes, start new
                </button>
                <button
                  className={styles.warningButton}
                  onClick={() => setShowNewGameWarning(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        <div className={styles.ornamentBottom}>--- * ---</div>
        <p className={styles.credit}>
          An unofficial fan adaptation, not affiliated with Avalon Hill or Hasbro.
          See How to Play › About this adaptation.
        </p>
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
