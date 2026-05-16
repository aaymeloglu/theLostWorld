/**
 * Hook backing SaveLoadDialog. Owns slot list, auto-save lookup, and the
 * two-step delete confirmation. The `storage` dependency is injectable so
 * tests don't need jsdom localStorage.
 */

import { useState } from 'react'
import {
  getSaveSlots,
  loadAutoSave,
  saveToSlot,
  loadFromSlot,
  deleteSlot,
  type SaveSlotInfo,
  type StorageBackend,
} from '../engine/saveLoad'
import type { GameState } from '../engine/gameState'

export interface UseSaveLoadDialogDeps {
  storage?: StorageBackend
  currentState?: GameState | null
  onLoad: (state: GameState) => void
}

export interface UseSaveLoadDialogResult {
  slots: (SaveSlotInfo | null)[]
  autoSaveState: GameState | null
  confirmDelete: number | null
  handleSave: (slotNumber: number) => void
  handleLoad: (slotNumber: number) => void
  handleLoadAutoSave: () => void
  handleDelete: (slotNumber: number) => void
}

export function useSaveLoadDialog({
  storage,
  currentState,
  onLoad,
}: UseSaveLoadDialogDeps): UseSaveLoadDialogResult {
  const [slots, setSlots] = useState<(SaveSlotInfo | null)[]>(() => getSaveSlots(storage))
  const [autoSaveState, setAutoSaveState] = useState<GameState | null>(() => loadAutoSave(storage))
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null)

  const refreshSlots = () => {
    setSlots(getSaveSlots(storage))
    setAutoSaveState(loadAutoSave(storage))
  }

  const handleSave = (slotNumber: number) => {
    if (!currentState) return
    const name = `Save ${slotNumber} - Turn ${currentState.turnNumber}`
    saveToSlot(currentState, slotNumber, name, storage)
    refreshSlots()
  }

  const handleLoad = (slotNumber: number) => {
    const state = loadFromSlot(slotNumber, storage)
    if (state) onLoad(state)
  }

  const handleLoadAutoSave = () => {
    if (autoSaveState) onLoad(autoSaveState)
  }

  const handleDelete = (slotNumber: number) => {
    if (confirmDelete === slotNumber) {
      deleteSlot(slotNumber, storage)
      setConfirmDelete(null)
      refreshSlots()
    } else {
      setConfirmDelete(slotNumber)
    }
  }

  return {
    slots,
    autoSaveState,
    confirmDelete,
    handleSave,
    handleLoad,
    handleLoadAutoSave,
    handleDelete,
  }
}

export function formatSaveTimestamp(ts: number): string {
  const d = new Date(ts)
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
