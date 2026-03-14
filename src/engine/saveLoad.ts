/**
 * Save/Load system for Dinosaurs of the Lost World.
 *
 * Provides auto-save and manual save slots using localStorage.
 * All game state is JSON-serializable by design.
 *
 * Functions accept an optional `storage` parameter for testability;
 * defaults to window.localStorage at runtime.
 */

import type { GameState } from './gameState'

export const AUTOSAVE_KEY = 'lost-world-autosave'
export const SAVE_SLOT_PREFIX = 'lost-world-save-'
export const MAX_SLOTS = 5

export interface SaveSlotInfo {
  slotNumber: number
  name: string
  timestamp: number
  turnNumber: number
  playerCount: number
  currentPlayer: string
  victoryPoints: number[]
}

interface SaveSlotData {
  info: SaveSlotInfo
  state: GameState
}

/** Minimal storage interface (subset of Web Storage API). */
export interface StorageBackend {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

function getDefaultStorage(): StorageBackend {
  return window.localStorage
}

// --- Auto-save ---

export function autoSave(state: GameState, storage: StorageBackend = getDefaultStorage()): void {
  try {
    storage.setItem(AUTOSAVE_KEY, JSON.stringify(state))
  } catch {
    console.error('Failed to auto-save game state')
  }
}

export function loadAutoSave(storage: StorageBackend = getDefaultStorage()): GameState | null {
  try {
    const raw = storage.getItem(AUTOSAVE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as GameState
  } catch {
    return null
  }
}

// --- Manual save slots ---

function buildSlotInfo(state: GameState, slotNumber: number, name?: string): SaveSlotInfo {
  const currentPlayer = state.players[state.currentPlayerIndex]
  return {
    slotNumber,
    name: name ?? `Save ${slotNumber} - Turn ${state.turnNumber}`,
    timestamp: Date.now(),
    turnNumber: state.turnNumber,
    playerCount: state.players.length,
    currentPlayer: currentPlayer.name,
    victoryPoints: state.players.map((p) => p.victoryPoints),
  }
}

export function saveToSlot(
  state: GameState,
  slotNumber: number,
  name?: string,
  storage: StorageBackend = getDefaultStorage(),
): void {
  const data: SaveSlotData = {
    info: buildSlotInfo(state, slotNumber, name),
    state,
  }
  try {
    storage.setItem(SAVE_SLOT_PREFIX + slotNumber, JSON.stringify(data))
  } catch {
    console.error(`Failed to save to slot ${slotNumber}`)
  }
}

export function loadFromSlot(
  slotNumber: number,
  storage: StorageBackend = getDefaultStorage(),
): GameState | null {
  try {
    const raw = storage.getItem(SAVE_SLOT_PREFIX + slotNumber)
    if (!raw) return null
    const data = JSON.parse(raw) as SaveSlotData
    return data.state
  } catch {
    return null
  }
}

export function deleteSlot(
  slotNumber: number,
  storage: StorageBackend = getDefaultStorage(),
): void {
  storage.removeItem(SAVE_SLOT_PREFIX + slotNumber)
}

export function getSaveSlots(
  storage: StorageBackend = getDefaultStorage(),
): (SaveSlotInfo | null)[] {
  const slots: (SaveSlotInfo | null)[] = []
  for (let i = 1; i <= MAX_SLOTS; i++) {
    try {
      const raw = storage.getItem(SAVE_SLOT_PREFIX + i)
      if (!raw) {
        slots.push(null)
        continue
      }
      const data = JSON.parse(raw) as SaveSlotData
      slots.push(data.info)
    } catch {
      slots.push(null)
    }
  }
  return slots
}

export function hasSaveData(storage: StorageBackend = getDefaultStorage()): boolean {
  if (storage.getItem(AUTOSAVE_KEY)) return true
  for (let i = 1; i <= MAX_SLOTS; i++) {
    if (storage.getItem(SAVE_SLOT_PREFIX + i)) return true
  }
  return false
}
