import { describe, it, expect } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import type { StorageBackend } from '../../engine/saveLoad'
import { createInitialGameState } from '../../engine/gameState'
import { useSaveLoadDialog, formatSaveTimestamp } from '../useSaveLoadDialog'

function makeStorage(): StorageBackend & { dump(): Record<string, string> } {
  const map = new Map<string, string>()
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => { map.set(k, v) },
    removeItem: (k) => { map.delete(k) },
    dump: () => Object.fromEntries(map),
  }
}

describe('useSaveLoadDialog', () => {
  it('starts with empty slots and no auto-save when storage is empty', () => {
    const storage = makeStorage()
    const { result } = renderHook(() =>
      useSaveLoadDialog({ storage, currentState: null, onLoad: () => {} }),
    )
    expect(result.current.slots).toEqual([null, null, null, null, null])
    expect(result.current.autoSaveState).toBeNull()
    expect(result.current.confirmDelete).toBeNull()
  })

  it('handleSave writes to a slot and refreshes', () => {
    const storage = makeStorage()
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    const { result } = renderHook(() =>
      useSaveLoadDialog({ storage, currentState: state, onLoad: () => {} }),
    )
    act(() => { result.current.handleSave(2) })
    expect(result.current.slots[1]).not.toBeNull()
    expect(result.current.slots[1]?.slotNumber).toBe(2)
    expect(storage.dump()['lost-world-save-2']).toBeDefined()
  })

  it('handleSave is a no-op when currentState is null', () => {
    const storage = makeStorage()
    const { result } = renderHook(() =>
      useSaveLoadDialog({ storage, currentState: null, onLoad: () => {} }),
    )
    act(() => { result.current.handleSave(1) })
    expect(result.current.slots).toEqual([null, null, null, null, null])
  })

  it('handleLoad calls onLoad with the slot state if present', () => {
    const storage = makeStorage()
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    const loads: number[] = []
    const { result } = renderHook(() =>
      useSaveLoadDialog({
        storage,
        currentState: state,
        onLoad: (s) => { loads.push(s.turnNumber) },
      }),
    )
    act(() => { result.current.handleSave(1) })
    act(() => { result.current.handleLoad(1) })
    expect(loads).toHaveLength(1)
  })

  it('handleLoad is silent when the slot is empty', () => {
    const storage = makeStorage()
    let loaded = false
    const { result } = renderHook(() =>
      useSaveLoadDialog({ storage, currentState: null, onLoad: () => { loaded = true } }),
    )
    act(() => { result.current.handleLoad(3) })
    expect(loaded).toBe(false)
  })

  it('surfaces an incompatible slot instead of loading it', () => {
    const storage = makeStorage()
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    const { result } = renderHook(() =>
      useSaveLoadDialog({ storage, currentState: state, onLoad: () => {} }),
    )
    act(() => { result.current.handleSave(1) })
    const saved = JSON.parse(storage.dump()['lost-world-save-1'])
    saved.version = 999
    storage.setItem('lost-world-save-1', JSON.stringify(saved))

    act(() => { result.current.handleLoad(1) })

    expect(result.current.loadError).toMatch(/newer version/i)
  })

  it('delete requires a two-click confirm for the same slot', () => {
    const storage = makeStorage()
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    const { result } = renderHook(() =>
      useSaveLoadDialog({ storage, currentState: state, onLoad: () => {} }),
    )
    act(() => { result.current.handleSave(1) })
    expect(result.current.slots[0]).not.toBeNull()

    act(() => { result.current.handleDelete(1) })
    expect(result.current.confirmDelete).toBe(1)
    expect(result.current.slots[0]).not.toBeNull()

    act(() => { result.current.handleDelete(1) })
    expect(result.current.confirmDelete).toBeNull()
    expect(result.current.slots[0]).toBeNull()
    expect(storage.dump()['lost-world-save-1']).toBeUndefined()
  })

  it('clicking delete on a different slot just switches the confirm target', () => {
    const storage = makeStorage()
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    const { result } = renderHook(() =>
      useSaveLoadDialog({ storage, currentState: state, onLoad: () => {} }),
    )
    act(() => { result.current.handleSave(1) })
    act(() => { result.current.handleSave(3) })
    act(() => { result.current.handleDelete(1) })
    expect(result.current.confirmDelete).toBe(1)
    act(() => { result.current.handleDelete(3) })
    expect(result.current.confirmDelete).toBe(3)
    expect(result.current.slots[0]).not.toBeNull()
    expect(result.current.slots[2]).not.toBeNull()
  })
})

describe('formatSaveTimestamp', () => {
  it('returns a non-empty human-readable string', () => {
    const out = formatSaveTimestamp(Date.UTC(2026, 0, 15, 12, 30))
    expect(out.length).toBeGreaterThan(0)
    expect(typeof out).toBe('string')
  })

  it('says so when a save cannot be written', () => {
    const storage = makeStorage()
    storage.setItem = () => { throw new DOMException('Quota exceeded', 'QuotaExceededError') }
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    const { result } = renderHook(() =>
      useSaveLoadDialog({ storage, currentState: state, onLoad: () => {} }),
    )

    act(() => { result.current.handleSave(1) })
    expect(result.current.slots[0]).toBeNull()
    expect(result.current.loadError).toBe('The game could not be saved: browser storage is full or unavailable.')
  })
})
