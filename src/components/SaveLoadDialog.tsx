/**
 * Save/Load dialog — modal with auto-save resume and 5 manual save slots.
 * Victorian-themed styling (parchment background, serif fonts).
 *
 * State and side effects live in useSaveLoadDialog; this file is the JSX shell.
 */

import type { GameState } from '../engine/gameState'
import type { StorageBackend } from '../engine/saveLoad'
import { useSaveLoadDialog, formatSaveTimestamp } from './useSaveLoadDialog'
import styles from './SaveLoadDialog.module.css'

interface SaveLoadDialogProps {
  mode: 'save' | 'load'
  currentState?: GameState | null
  onLoad: (state: GameState) => void
  onClose: () => void
  storage?: StorageBackend
}

export function SaveLoadDialog({
  mode,
  currentState,
  onLoad,
  onClose,
  storage,
}: SaveLoadDialogProps) {
  const {
    slots,
    autoSaveState,
    loadError,
    confirmDelete,
    handleSave,
    handleLoad,
    handleLoadAutoSave,
    handleDelete,
  } = useSaveLoadDialog({ storage, currentState, onLoad })

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h2 className={styles.title}>{mode === 'save' ? 'Save Game' : 'Load Game'}</h2>
          <button className={styles.closeButton} onClick={onClose}>
            X
          </button>
        </div>

        <div className={styles.divider} />

        {loadError && (
          <p className={styles.loadError} role="alert">{loadError}</p>
        )}

        {mode === 'load' && (
          <div className={styles.autoSaveSection}>
            <div className={styles.slotRow}>
              <div className={styles.slotInfo}>
                <span className={styles.slotName}>Auto-Save</span>
                {autoSaveState ? (
                  <span className={styles.slotDetail}>
                    Turn {autoSaveState.turnNumber} &mdash;{' '}
                    {autoSaveState.players[autoSaveState.currentPlayerIndex].name}'s turn
                  </span>
                ) : (
                  <span className={styles.slotEmpty}>No auto-save found</span>
                )}
              </div>
              <div className={styles.slotActions}>
                <button
                  className={autoSaveState ? styles.actionButton : styles.actionButtonDisabled}
                  disabled={!autoSaveState}
                  onClick={handleLoadAutoSave}
                >
                  Continue
                </button>
              </div>
            </div>
            <div className={styles.divider} />
          </div>
        )}

        <div className={styles.slotsContainer}>
          {[1, 2, 3, 4, 5].map((slotNum) => {
            const info = slots[slotNum - 1]
            return (
              <div key={slotNum} className={styles.slotRow}>
                <div className={styles.slotInfo}>
                  {info ? (
                    <>
                      <span className={styles.slotName}>{info.name}</span>
                      <span className={styles.slotDetail}>
                        {formatSaveTimestamp(info.timestamp)} &mdash; {info.playerCount} player
                        {info.playerCount !== 1 ? 's' : ''} &mdash; {info.currentPlayer}'s turn
                      </span>
                    </>
                  ) : (
                    <span className={styles.slotEmpty}>Empty Slot {slotNum}</span>
                  )}
                </div>
                <div className={styles.slotActions}>
                  {mode === 'save' && (
                    <button className={styles.actionButton} onClick={() => handleSave(slotNum)}>
                      Save
                    </button>
                  )}
                  {mode === 'load' && (
                    <button
                      className={info ? styles.actionButton : styles.actionButtonDisabled}
                      disabled={!info}
                      onClick={() => handleLoad(slotNum)}
                    >
                      Load
                    </button>
                  )}
                  {info && (
                    <button
                      className={
                        confirmDelete === slotNum
                          ? styles.deleteButtonConfirm
                          : styles.deleteButton
                      }
                      onClick={() => handleDelete(slotNum)}
                    >
                      {confirmDelete === slotNum ? 'Confirm?' : 'Delete'}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
