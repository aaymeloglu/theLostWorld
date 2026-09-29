/**
 * Hook backing SaveLoadDialog. Owns slot list, auto-save lookup, and the
 * two-step delete confirmation. The `storage` dependency is injectable so
 * tests don't need jsdom localStorage.
 */

import { useState } from 'react'
import {
  getSaveSlots,
  loadAutoSaveResult,
  saveToSlot,
  loadFromSlotResult,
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
  loadError: string | null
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
  const [autoSaveResult, setAutoSaveResult] = useState(() => loadAutoSaveResult(storage))
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null)
  const [loadError, setLoadError] = useState<string | null>(() => autoSaveResult.error)
  const autoSaveState = autoSaveResult.state

  const refreshSlots = () => {
    setSlots(getSaveSlots(storage))
    const nextAutoSaveResult = loadAutoSaveResult(storage)
    setAutoSaveResult(nextAutoSaveResult)
    if (nextAutoSaveResult.error) setLoadError(nextAutoSaveResult.error)
  }

  const handleSave = (slotNumber: number) => {
    if (!currentState) return
    const name = `Save ${slotNumber} - Turn ${currentState.turnNumber}`
    const saved = saveToSlot(currentState, slotNumber, name, storage)
    refreshSlots()
    setLoadError(saved
      ? null
      : 'The game could not be saved: browser storage is full or unavailable.')
  }

  const handleLoad = (slotNumber: number) => {
    const result = loadFromSlotResult(slotNumber, storage)
    setLoadError(result.error)
    if (result.state) onLoad(result.state)
  }

  const handleLoadAutoSave = () => {
    const result = loadAutoSaveResult(storage)
    setLoadError(result.error)
    if (result.state) onLoad(result.state)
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
    loadError,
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
