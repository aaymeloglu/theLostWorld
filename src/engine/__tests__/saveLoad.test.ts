import { advanceTurn } from '../turnMachine'
import { describe, it, expect, beforeEach } from 'vitest'
import {
  autoSave,
  loadAutoSave,
  saveToSlot,
  loadFromSlot,
  deleteSlot,
  getSaveSlots,
  hasSaveData,
  AUTOSAVE_KEY,
  SAVE_SLOT_PREFIX,
  SAVE_SCHEMA_VERSION,
  loadAutoSaveResult,
  loadFromSlotResult,
  clearAutoSave,
  getDefaultStorage,
  repairRifleAmmo,
  type StorageBackend,
} from '../saveLoad'
import { createInitialGameState, type GameState } from '../gameState'

/** Simple in-memory mock of the Web Storage API. */
function createMockStorage(): StorageBackend & { _data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    _data: data,
    getItem(key: string) {
      return data.get(key) ?? null
    },
    setItem(key: string, value: string) {
      data.set(key, value)
    },
    removeItem(key: string) {
      data.delete(key)
    },
  }
}

function makeTestState(overrides?: Partial<GameState>): GameState {
  const state = createInitialGameState({
    playerCount: 2,
    aiPlayers: [],
    playerNames: ['Alice', 'Bob'],
  })
  return { ...state, ...overrides }
}

describe('Save/Load Engine', () => {
  let storage: ReturnType<typeof createMockStorage>

  beforeEach(() => {
    storage = createMockStorage()
  })

  describe('autoSave', () => {
    it('stores state in localStorage', () => {
      const state = makeTestState()
      autoSave(state, storage)
      const stored = storage.getItem(AUTOSAVE_KEY)
      expect(stored).not.toBeNull()
      const parsed = JSON.parse(stored!)
      expect(parsed.version).toBe(SAVE_SCHEMA_VERSION)
      expect(parsed.state.turnNumber).toBe(state.turnNumber)
      expect(parsed.state.players).toHaveLength(2)
    })
  })

  describe('loadAutoSave', () => {
    it('restores the original roll and prevents replacement before it is used', () => {
      const state = makeTestState()
      const rolled = advanceTurn(state, { type: 'commitDecision', decision: { kind: 'movement', dice: [2, 5] } })
      autoSave(rolled, storage)
      const resumed = loadAutoSave(storage)!
      expect(() => advanceTurn(resumed, {
        type: 'commitDecision', decision: { kind: 'movement', dice: [6, 6] },
      })).toThrow(/replace/)
      const next = advanceTurn(resumed, { type: 'rollDice', diceRoll: [6, 6] })
      expect(next.currentDiceRoll).toEqual([2, 5])
      expect(next.pendingDecision).toBeUndefined()
      expect(state.pendingDecision).toBeUndefined()
    })

    it('rejects impossible dice and choices from a different phase', () => {
      const state = makeTestState({ pendingDecision: { kind: 'movement', dice: [0, 7] } })
      autoSave(state, storage)
      expect(loadAutoSave(storage)).toBeNull()
      state.pendingDecision = { kind: 'tree', hexId: Object.keys(state.unexploredTileAssignments)[0] }
      autoSave(state, storage)
      expect(loadAutoSave(storage)).toBeNull()
    })

    it('retrieves and deserializes state correctly', () => {
      const state = makeTestState({ turnNumber: 7 })
      autoSave(state, storage)
      const loaded = loadAutoSave(storage)
      expect(loaded).not.toBeNull()
      expect(loaded!.turnNumber).toBe(7)
      expect(loaded!.players[0].name).toBe('Alice')
      expect(loaded!.players[1].name).toBe('Bob')
    })

    it('returns null when no save exists', () => {
      const loaded = loadAutoSave(storage)
      expect(loaded).toBeNull()
    })

    it('returns null for corrupt data (does not throw)', () => {
      storage.setItem(AUTOSAVE_KEY, '{invalid json!!!}')
      const loaded = loadAutoSave(storage)
      expect(loaded).toBeNull()
    })

    it('migrates an unversioned save with missing player fields', () => {
      const legacy = JSON.parse(JSON.stringify(makeTestState({ turnNumber: 9 })))
      legacy.players[0].allies = ['indians']
      delete legacy.players[0].allyUses
      delete legacy.players[0].movementTrackDirection
      delete legacy.players[0].protectedFromAttacksIn
      storage.setItem(AUTOSAVE_KEY, JSON.stringify(legacy))

      const result = loadAutoSaveResult(storage)

      expect(result.error).toBeNull()
      expect(result.state?.turnNumber).toBe(9)
      expect(result.state?.players[0].protectedFromAttacksIn).toEqual([])
      expect(result.state?.players[0].movementTrackDirection).toBe(1)
      expect(result.state?.players[0].allies).toEqual(['indianAlly'])
      expect(result.state?.players[0].allyUses.indianAlly).toBe(3)
    })

    it('rejects a save from a newer schema with a useful error', () => {
      storage.setItem(AUTOSAVE_KEY, JSON.stringify({
        version: SAVE_SCHEMA_VERSION + 1,
        state: makeTestState(),
      }))
      const result = loadAutoSaveResult(storage)
      expect(result.state).toBeNull()
      expect(result.error).toMatch(/newer version/i)
    })

    it('rejects version 1 saves whose board coordinates are no longer compatible', () => {
      storage.setItem(AUTOSAVE_KEY, JSON.stringify({
        version: 1,
        state: makeTestState(),
      }))
      const result = loadAutoSaveResult(storage)
      expect(result.state).toBeNull()
      expect(result.error).toMatch(/unsupported format/i)
    })

    it('migrates version 2 saves to the explicit game outcome field', () => {
      const state = makeTestState()
      state.gameOver = true
      state.winnerId = 0
      const version2State = JSON.parse(JSON.stringify(state))
      delete version2State.gameOutcome
      storage.setItem(AUTOSAVE_KEY, JSON.stringify({
        version: 2,
        state: version2State,
      }))

      const result = loadAutoSaveResult(storage)

      expect(result.error).toBeNull()
      expect(result.state?.gameOutcome).toBe('victory')
      expect(result.state?.pendingAdventureResolution).toBeNull()
      expect(result.state?.players[0].adventureMoveRequirement).toBeNull()
    })

    it('migrates version 3 saves to the deferred Adventure fields', () => {
      const version3State = JSON.parse(JSON.stringify(makeTestState()))
      delete version3State.pendingAdventureResolution
      for (const player of version3State.players) {
        delete player.adventureMoveRequirement
      }
      storage.setItem(AUTOSAVE_KEY, JSON.stringify({
        version: 3,
        state: version3State,
      }))

      const result = loadAutoSaveResult(storage)

      expect(result.error).toBeNull()
      expect(result.state?.pendingAdventureResolution).toBeNull()
      expect(result.state?.players[0].adventureMoveRequirement).toBeNull()
    })

    it('migrates version 4 saves to the trade offer field', () => {
      const version4State = JSON.parse(JSON.stringify(makeTestState()))
      delete version4State.pendingTrade
      storage.setItem(AUTOSAVE_KEY, JSON.stringify({ version: 4, state: version4State }))

      const result = loadAutoSaveResult(storage)

      expect(result.error).toBeNull()
      expect(result.state?.pendingTrade).toBeNull()
    })

    it('round-trips a save made while a trade offer is open', () => {
      const state = makeTestState({ turnPhase: 'endTurn' })
      state.players[0].victoryPoints = 1
      state.pendingTrade = {
        proposerIndex: 0,
        partnerIndex: 1,
        give: { toolIndices: [], escapeItems: [], victoryPoints: 1, experienceCardIds: [] },
        request: { toolIndices: [], escapeItems: [], victoryPoints: 0, experienceCardCount: 0 },
      }
      autoSave(state, storage)

      expect(loadAutoSave(storage)?.pendingTrade).toEqual(state.pendingTrade)
    })
  })

  describe('saveToSlot', () => {
    it('stores state with metadata', () => {
      const state = makeTestState({ turnNumber: 5 })
      saveToSlot(state, 1, 'My Save', storage)
      const raw = storage.getItem(SAVE_SLOT_PREFIX + '1')
      expect(raw).not.toBeNull()
      const parsed = JSON.parse(raw!)
      expect(parsed.info.slotNumber).toBe(1)
      expect(parsed.info.name).toBe('My Save')
      expect(parsed.info.turnNumber).toBe(5)
      expect(parsed.info.playerCount).toBe(2)
      expect(parsed.info.currentPlayer).toBe('Alice')
      expect(parsed.info.victoryPoints).toEqual([0, 0])
      expect(parsed.info.timestamp).toBeGreaterThan(0)
      expect(parsed.version).toBe(SAVE_SCHEMA_VERSION)
      expect(parsed.state.turnNumber).toBe(5)
    })

    it('defaults name to "Save [slot] - Turn [turn]"', () => {
      const state = makeTestState({ turnNumber: 3 })
      saveToSlot(state, 2, undefined, storage)
      const raw = storage.getItem(SAVE_SLOT_PREFIX + '2')
      const parsed = JSON.parse(raw!)
      expect(parsed.info.name).toBe('Save 2 - Turn 3')
    })
  })

  describe('loadFromSlot', () => {
    it('retrieves correct state', () => {
      const state = makeTestState({ turnNumber: 12 })
      saveToSlot(state, 3, 'Test', storage)
      const loaded = loadFromSlot(3, storage)
      expect(loaded).not.toBeNull()
      expect(loaded!.turnNumber).toBe(12)
    })

    it('returns null for empty slot', () => {
      expect(loadFromSlot(1, storage)).toBeNull()
    })

    it('returns null for corrupt data', () => {
      storage.setItem(SAVE_SLOT_PREFIX + '1', 'not json')
      expect(loadFromSlot(1, storage)).toBeNull()
    })

    it('reports why an incompatible slot cannot be loaded', () => {
      saveToSlot(makeTestState(), 1, 'Future Save', storage)
      const data = JSON.parse(storage.getItem(SAVE_SLOT_PREFIX + '1')!)
      data.version = SAVE_SCHEMA_VERSION + 1
      storage.setItem(SAVE_SLOT_PREFIX + '1', JSON.stringify(data))

      const result = loadFromSlotResult(1, storage)
      expect(result.state).toBeNull()
      expect(result.error).toMatch(/newer version/i)
    })
  })

  describe('deleteSlot', () => {
    it('removes the slot', () => {
      const state = makeTestState()
      saveToSlot(state, 1, 'Delete Me', storage)
      expect(loadFromSlot(1, storage)).not.toBeNull()
      deleteSlot(1, storage)
      expect(loadFromSlot(1, storage)).toBeNull()
    })
  })

  describe('getSaveSlots', () => {
    it('returns array of 5 slots, null for empty', () => {
      const slots = getSaveSlots(storage)
      expect(slots).toHaveLength(5)
      expect(slots.every((s) => s === null)).toBe(true)
    })

    it('returns correct info for populated slots', () => {
      const state = makeTestState({ turnNumber: 4 })
      saveToSlot(state, 1, 'Slot One', storage)
      saveToSlot(state, 3, 'Slot Three', storage)
      const slots = getSaveSlots(storage)
      expect(slots[0]).not.toBeNull()
      expect(slots[0]!.name).toBe('Slot One')
      expect(slots[0]!.slotNumber).toBe(1)
      expect(slots[1]).toBeNull()
      expect(slots[2]).not.toBeNull()
      expect(slots[2]!.name).toBe('Slot Three')
      expect(slots[3]).toBeNull()
      expect(slots[4]).toBeNull()
    })
  })

  describe('hasSaveData', () => {
    it('returns false when empty', () => {
      expect(hasSaveData(storage)).toBe(false)
    })

    it('returns true when autosave exists', () => {
      autoSave(makeTestState(), storage)
      expect(hasSaveData(storage)).toBe(true)
    })

    it('returns true when a slot has data', () => {
      saveToSlot(makeTestState(), 2, 'Test', storage)
      expect(hasSaveData(storage)).toBe(true)
    })
  })
})

describe('blocked site storage', () => {
  it('falls back to in-memory storage when localStorage access throws', () => {
    const blocked = () => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    }
    const storage = getDefaultStorage(blocked)

    expect(hasSaveData(storage)).toBe(false)
    autoSave(createInitialGameState({ playerCount: 2, aiPlayers: [] }), storage)
    expect(loadAutoSave(storage)?.players).toHaveLength(2)
    // The same fallback is reused, so saves last for the whole session.
    expect(getDefaultStorage(blocked)).toBe(storage)
  })

  it('uses localStorage when it is readable', () => {
    const storage = createMockStorage()
    expect(getDefaultStorage(() => storage as unknown as Storage)).toBe(storage)
  })
})

describe('clearAutoSave', () => {
  it('removes only the auto-save', () => {
    const storage = createMockStorage()
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    autoSave(state, storage)
    saveToSlot(state, 1, 'Keep me', storage)

    clearAutoSave(storage)

    expect(loadAutoSave(storage)).toBeNull()
    expect(loadFromSlot(1, storage)).not.toBeNull()
  })
})

describe('phantom Rifle repair', () => {
  function withRifles(tools: string[], rifleAmmo: number[]): GameState {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [], playerNames: ['Ann', 'Bo'] })
    state.players[0].tools = tools
    state.players[0].rifleAmmo = rifleAmmo
    return state
  }

  it('drops the counter a chase catch left behind when a save loads', () => {
    const storage = createMockStorage()
    autoSave(withRifles(['rifle', 'camera'], [2, 5]), storage)

    const loaded = loadAutoSave(storage)!

    expect(loaded.players[0].tools).toEqual(['rifle', 'camera'])
    expect(loaded.players[0].rifleAmmo).toEqual([5])
    expect(loaded.gameLog.at(-1)).toBe("Save repaired: Ann's Rifles now match their ammunition.")
  })

  it('clears a counter with no Rifle at all', () => {
    expect(repairRifleAmmo(withRifles(['camera'], [3])).players[0].rifleAmmo).toEqual([])
  })

  it('discards empty Rifles and Rifles without a counter', () => {
    expect(repairRifleAmmo(withRifles(['rifle', 'rifle', 'net'], [0, 4])).players[0])
      .toMatchObject({ tools: ['rifle', 'net'], rifleAmmo: [4] })
    expect(repairRifleAmmo(withRifles(['rifle', 'rifle'], [4])).players[0])
      .toMatchObject({ tools: ['rifle'], rifleAmmo: [4] })
  })

  it('leaves a consistent save untouched', () => {
    const state = withRifles(['rifle', 'rifle', 'camera'], [5, 1])
    expect(repairRifleAmmo(state)).toBe(state)
  })
})
