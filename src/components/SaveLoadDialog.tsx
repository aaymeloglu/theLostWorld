/**
 * Save/Load dialog — modal with auto-save resume and 5 manual save slots.
 * Victorian-themed styling (parchment background, serif fonts).
 */

import { useState, useEffect } from 'react'
import { COLORS, FONTS } from '../styles/theme'
import {
  getSaveSlots,
  loadAutoSave,
  saveToSlot,
  loadFromSlot,
  deleteSlot,
  type SaveSlotInfo,
} from '../engine/saveLoad'
import type { GameState } from '../engine/gameState'

interface SaveLoadDialogProps {
  mode: 'save' | 'load'
  currentState?: GameState | null  // needed for save mode
  onLoad: (state: GameState) => void
  onClose: () => void
}

export function SaveLoadDialog({ mode, currentState, onLoad, onClose }: SaveLoadDialogProps) {
  const [slots, setSlots] = useState<(SaveSlotInfo | null)[]>([])
  const [autoSaveState, setAutoSaveState] = useState<GameState | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null)

  useEffect(() => {
    setSlots(getSaveSlots())
    setAutoSaveState(loadAutoSave())
  }, [])

  const refreshSlots = () => {
    setSlots(getSaveSlots())
    setAutoSaveState(loadAutoSave())
  }

  const handleSave = (slotNumber: number) => {
    if (!currentState) return
    const name = `Save ${slotNumber} - Turn ${currentState.turnNumber}`
    saveToSlot(currentState, slotNumber, name)
    refreshSlots()
  }

  const handleLoad = (slotNumber: number) => {
    const state = loadFromSlot(slotNumber)
    if (state) onLoad(state)
  }

  const handleLoadAutoSave = () => {
    if (autoSaveState) onLoad(autoSaveState)
  }

  const handleDelete = (slotNumber: number) => {
    if (confirmDelete === slotNumber) {
      deleteSlot(slotNumber)
      setConfirmDelete(null)
      refreshSlots()
    } else {
      setConfirmDelete(slotNumber)
    }
  }

  const formatTimestamp = (ts: number): string => {
    const d = new Date(ts)
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div style={styles.overlay} onClick={onClose}>
      <div style={styles.dialog} onClick={(e) => e.stopPropagation()}>
        <div style={styles.header}>
          <h2 style={styles.title}>{mode === 'save' ? 'Save Game' : 'Load Game'}</h2>
          <button style={styles.closeButton} onClick={onClose}>
            X
          </button>
        </div>

        <div style={styles.divider} />

        {/* Auto-save section */}
        {mode === 'load' && (
          <div style={styles.autoSaveSection}>
            <div style={styles.slotRow}>
              <div style={styles.slotInfo}>
                <span style={styles.slotName}>Auto-Save</span>
                {autoSaveState ? (
                  <span style={styles.slotDetail}>
                    Turn {autoSaveState.turnNumber} &mdash;{' '}
                    {autoSaveState.players[autoSaveState.currentPlayerIndex].name}'s turn
                  </span>
                ) : (
                  <span style={styles.slotEmpty}>No auto-save found</span>
                )}
              </div>
              <div style={styles.slotActions}>
                <button
                  style={autoSaveState ? styles.actionButton : styles.actionButtonDisabled}
                  disabled={!autoSaveState}
                  onClick={handleLoadAutoSave}
                >
                  Continue
                </button>
              </div>
            </div>
            <div style={styles.divider} />
          </div>
        )}

        {/* Save slots */}
        <div style={styles.slotsContainer}>
          {[1, 2, 3, 4, 5].map((slotNum) => {
            const info = slots[slotNum - 1]
            return (
              <div key={slotNum} style={styles.slotRow}>
                <div style={styles.slotInfo}>
                  {info ? (
                    <>
                      <span style={styles.slotName}>{info.name}</span>
                      <span style={styles.slotDetail}>
                        {formatTimestamp(info.timestamp)} &mdash; {info.playerCount} player
                        {info.playerCount !== 1 ? 's' : ''} &mdash; {info.currentPlayer}'s turn
                      </span>
                    </>
                  ) : (
                    <span style={styles.slotEmpty}>Empty Slot {slotNum}</span>
                  )}
                </div>
                <div style={styles.slotActions}>
                  {mode === 'save' && (
                    <button style={styles.actionButton} onClick={() => handleSave(slotNum)}>
                      Save
                    </button>
                  )}
                  {mode === 'load' && (
                    <button
                      style={info ? styles.actionButton : styles.actionButtonDisabled}
                      disabled={!info}
                      onClick={() => handleLoad(slotNum)}
                    >
                      Load
                    </button>
                  )}
                  {info && (
                    <button
                      style={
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

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0, 0, 0, 0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  dialog: {
    background: `linear-gradient(to bottom, ${COLORS.parchmentLight}, ${COLORS.parchment}, ${COLORS.parchmentDark})`,
    borderRadius: 8,
    padding: '32px 40px',
    maxWidth: 600,
    width: '90%',
    boxShadow: `0 8px 32px ${COLORS.shadow}, inset 0 1px 0 rgba(255,255,255,0.3)`,
    border: `3px double ${COLORS.gold}`,
    fontFamily: FONTS.body,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: FONTS.heading,
    fontSize: 28,
    color: COLORS.darkBrown,
    margin: 0,
    fontWeight: 400,
  },
  closeButton: {
    background: 'none',
    border: 'none',
    fontFamily: FONTS.heading,
    fontSize: 20,
    color: COLORS.gold,
    cursor: 'pointer',
    padding: '4px 8px',
  },
  divider: {
    height: 1,
    background: `linear-gradient(to right, transparent, ${COLORS.gold}, transparent)`,
    margin: '16px 0',
  },
  autoSaveSection: {
    marginBottom: 8,
  },
  slotsContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  slotRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 16px',
    background: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 4,
    border: `1px solid ${COLORS.goldLight}`,
  },
  slotInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    flex: 1,
    minWidth: 0,
  },
  slotName: {
    fontFamily: FONTS.heading,
    fontSize: 16,
    color: COLORS.darkBrown,
  },
  slotDetail: {
    fontSize: 13,
    color: COLORS.gold,
    fontStyle: 'italic',
  },
  slotEmpty: {
    fontSize: 14,
    color: COLORS.goldLight,
    fontStyle: 'italic',
  },
  slotActions: {
    display: 'flex',
    gap: 8,
    flexShrink: 0,
    marginLeft: 16,
  },
  actionButton: {
    fontFamily: FONTS.heading,
    fontSize: 14,
    padding: '6px 16px',
    background: `linear-gradient(to bottom, ${COLORS.darkBrown}, #1a0f00)`,
    color: COLORS.parchment,
    border: `1px solid ${COLORS.gold}`,
    borderRadius: 3,
    cursor: 'pointer',
    letterSpacing: 1,
  },
  actionButtonDisabled: {
    fontFamily: FONTS.heading,
    fontSize: 14,
    padding: '6px 16px',
    background: `linear-gradient(to bottom, ${COLORS.darkBrown}, #1a0f00)`,
    color: COLORS.parchment,
    border: `1px solid ${COLORS.gold}`,
    borderRadius: 3,
    opacity: 0.4,
    cursor: 'not-allowed',
    letterSpacing: 1,
  },
  deleteButton: {
    fontFamily: FONTS.heading,
    fontSize: 13,
    padding: '6px 12px',
    background: 'transparent',
    color: COLORS.dangerRed,
    border: `1px solid ${COLORS.dangerRed}`,
    borderRadius: 3,
    cursor: 'pointer',
  },
  deleteButtonConfirm: {
    fontFamily: FONTS.heading,
    fontSize: 13,
    padding: '6px 12px',
    background: COLORS.dangerRed,
    color: COLORS.parchment,
    border: `1px solid ${COLORS.dangerRed}`,
    borderRadius: 3,
    cursor: 'pointer',
  },
}
