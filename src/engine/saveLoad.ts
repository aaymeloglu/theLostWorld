/**
 * Versioned localStorage save/load support.
 *
 * Legacy, unversioned saves are migrated by filling fields introduced since
 * launch. Versioned saves are validated before they can enter the turn engine.
 */

import {
  createInitialGameState,
  type AllyType,
  type GameState,
  type PlayerState,
  type TurnPhase,
} from './gameState'
import { toAllyType } from './allies'
import { rollLostMovement } from './cards'
import { validDecision } from './decision'
import { getHex } from './hexMap'

export const AUTOSAVE_KEY = 'lost-world-autosave'
export const SAVE_SLOT_PREFIX = 'lost-world-save-'
export const MAX_SLOTS = 5
// Version 5 records an open §11 trade offer; version 4 added deferred Adventure
// movement and choice state. Versions 2-4 use the corrected physical board and
// can be upgraded safely; earlier versions cannot be mapped to that board.
export const SAVE_SCHEMA_VERSION = 5

export interface SaveSlotInfo {
  slotNumber: number
  name: string
  timestamp: number
  turnNumber: number
  playerCount: number
  currentPlayer: string
  victoryPoints: number[]
}

export interface SavedGame {
  version: number
  state: GameState
}

interface SaveSlotData extends SavedGame {
  info: SaveSlotInfo
}

export interface LoadGameResult {
  state: GameState | null
  error: string | null
}

/** Minimal storage interface (subset of Web Storage API). */
export interface StorageBackend {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

const TURN_PHASES: TurnPhase[] = [
  'rollDice',
  'moveOnTrack',
  'resolveTrackAction',
  'moveOnPlateau',
  'combat',
  'chase',
  'adventure',
  'adventureEnd',
  'resolveAdventure',
  'resolveEvent',
  'endTurn',
]

/** In-memory stand-in for when the browser blocks site storage. */
export function createMemoryStorage(): StorageBackend {
  const items = new Map<string, string>()
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => { items.set(key, value) },
    removeItem: (key) => { items.delete(key) },
  }
}

let memoryStorage: StorageBackend | null = null

/**
 * localStorage, or an in-memory fallback when reading it throws (e.g. a
 * SecurityError with site data blocked). Saves then last only for the tab's
 * lifetime, but the app still runs instead of rendering a blank page.
 */
export function getDefaultStorage(
  getLocalStorage: () => Storage = () => window.localStorage,
): StorageBackend {
  try {
    const storage = getLocalStorage()
    storage.getItem(AUTOSAVE_KEY)
    return storage
  } catch {
    memoryStorage ??= createMemoryStorage()
    return memoryStorage
  }
}

/** True once site storage has been found blocked: saves then last only until the tab closes. */
export function isUsingMemoryStorage(): boolean {
  getDefaultStorage()
  return memoryStorage !== null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function isNumberArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'number')
}

function isNullableRecord(value: unknown): boolean {
  return value === null || isRecord(value)
}

function isNullablePhase(value: unknown): boolean {
  return value === null || (typeof value === 'string' && TURN_PHASES.includes(value as TurnPhase))
}

function isValidPlayer(value: unknown): value is PlayerState {
  if (!isRecord(value)) return false
  const allyUses = value.allyUses
  const nextAdventureMoveBonus = value.nextAdventureMoveBonus
  const craftedBattleBonus = value.craftedBattleBonus
  return typeof value.id === 'number'
    && typeof value.name === 'string'
    && (value.color === 'red' || value.color === 'blue'
      || value.color === 'green' || value.color === 'yellow')
    && typeof value.isAI === 'boolean'
    && typeof value.victoryPoints === 'number'
    && typeof value.movementTrackPosition === 'number'
    && (value.movementTrackDirection === 1 || value.movementTrackDirection === -1)
    && typeof value.pawnHexId === 'string'
    && typeof value.pawnInCamp === 'boolean'
    && isStringArray(value.experienceCards)
    && isStringArray(value.eventCards)
    && isStringArray(value.tools)
    && isNumberArray(value.rifleAmmo)
    && isStringArray(value.allies)
    && value.allies.every((ally) => ally === 'indianAlly' || ally === 'apemenAlly')
    && isRecord(allyUses)
    && Number.isInteger(allyUses.indianAlly)
    && (allyUses.indianAlly as number) >= 0
    && (allyUses.indianAlly as number) <= 3
    && Number.isInteger(allyUses.apemenAlly)
    && (allyUses.apemenAlly as number) >= 0
    && (allyUses.apemenAlly as number) <= 3
    && value.allies.every((ally) => (allyUses[ally] as number) > 0)
    && isStringArray(value.escapeItems)
    && isStringArray(value.protectedFromAttacksIn)
    && typeof value.avoidNextAttack === 'boolean'
    && (nextAdventureMoveBonus === null || (isRecord(nextAdventureMoveBonus)
      && typeof nextAdventureMoveBonus.adventureId === 'string'
      && typeof nextAdventureMoveBonus.maxFrames === 'number'))
    && typeof value.plateauMovementPenalty === 'number'
    && typeof value.mustEndTurnInWater === 'boolean'
    && typeof value.cannotPlayTrackExperienceCards === 'boolean'
    && typeof value.capturedByApemen === 'boolean'
    && isStringArray(value.blockedAllies)
    && value.blockedAllies.every((ally) => ally === 'indianAlly' || ally === 'apemenAlly')
    && (craftedBattleBonus === null || (isRecord(craftedBattleBonus)
      && craftedBattleBonus.sourceCardId === 'evt_28'
      && typeof craftedBattleBonus.remainingUses === 'number'))
    && isStringArray(value.completedAdventures)
    && isNumberArray(value.cornersUnlocked)
    && typeof value.lostTurn === 'boolean'
    && (value.currentAdventure === null || typeof value.currentAdventure === 'string')
    && typeof value.currentAdventureFrame === 'number'
    && (value.adventureMoveRequirement === null
      || value.adventureMoveRequirement === 'backward'
      || value.adventureMoveRequirement === 'experienceCard')
    && typeof value.turnsSinceStart === 'number'
}

export function isValidGameState(value: unknown): value is GameState {
  if (!isRecord(value) || !Array.isArray(value.players)) return false
  if (value.players.length < 1 || value.players.length > 4) return false
  if (!value.players.every(isValidPlayer)) return false
  if (!Number.isInteger(value.currentPlayerIndex)
    || (value.currentPlayerIndex as number) < 0
    || (value.currentPlayerIndex as number) >= value.players.length) return false

  return typeof value.turnPhase === 'string'
    && TURN_PHASES.includes(value.turnPhase as TurnPhase)
    && typeof value.turnNumber === 'number'
    && isRecord(value.revealedHexes)
    && isRecord(value.unexploredTileAssignments)
    && isRecord(value.creaturePositions)
    && isStringArray(value.toolPile)
    && isStringArray(value.experienceDeck)
    && isStringArray(value.experienceDiscard)
    && isStringArray(value.eventDeck)
    && isStringArray(value.eventDiscard)
    && (value.currentDiceRoll === null
      || (isNumberArray(value.currentDiceRoll) && value.currentDiceRoll.length === 2))
    && isNullableRecord(value.chaseState)
    && isNullableRecord(value.pendingCreatureAttack)
    && isNullablePhase(value.combatResumePhase)
    && (value.combatSubPhase === null || value.combatSubPhase === 'creatureRoll'
      || value.combatSubPhase === 'weaponSelect' || value.combatSubPhase === 'result')
    && (value.combatCreatureDieRoll === null || typeof value.combatCreatureDieRoll === 'number')
    && isNullableRecord(value.lastCombatResult)
    && isNullableRecord(value.pendingExpeditionCombat)
    && isNullableRecord(value.pendingTrade)
    // Added after schema v5; older saves simply have none pending.
    && (value.pendingToolLoss === undefined || isNullableRecord(value.pendingToolLoss))
    && isNullableRecord(value.pendingEventResolution)
    && isNullablePhase(value.pendingEventResumePhase)
    && isNullableRecord(value.pendingAdventureResolution)
    && typeof value.gameOver === 'boolean'
    && (value.winnerId === null || typeof value.winnerId === 'number')
    && (value.gameOutcome === null || value.gameOutcome === 'victory'
      || value.gameOutcome === 'solitaireEscapeTie'
      || value.gameOutcome === 'solitaireTurnLimitDefeat'
      || value.gameOutcome === 'solitaireVolcanoDefeat'
      || value.gameOutcome === 'solitaireExpeditionKilled')
    && typeof value.solitaire === 'boolean'
    && typeof value.maxTurns === 'number'
    && typeof value.extraTurn === 'number'
    && typeof value.hasDeclaredAttackThisTurn === 'boolean'
    && typeof value.volcanoActive === 'boolean'
    && isStringArray(value.gameLog)
    && isNullableRecord(value.cardNotification)
}

/** Upgrade the unversioned state format used before schema version 1. */
function migrateLegacyState(value: unknown): GameState | null {
  if (!isRecord(value) || !Array.isArray(value.players)) return null
  if (value.players.length < 1 || value.players.length > 4) return null

  const legacyPlayers = value.players
  const defaults = createInitialGameState({
    playerCount: legacyPlayers.length,
    aiPlayers: legacyPlayers.flatMap((player, index) =>
      isRecord(player) && player.isAI === true ? [index] : []),
    playerNames: legacyPlayers.map((player, index) =>
      isRecord(player) && typeof player.name === 'string'
        ? player.name
        : `Expedition ${index + 1}`),
    solitaire: value.solitaire === true,
  }, () => 0.5)

  const players = legacyPlayers.map((legacyPlayer, index) => {
    if (!isRecord(legacyPlayer)) return legacyPlayer
    const defaultPlayer = defaults.players[index]
    const allies: AllyType[] = Array.isArray(legacyPlayer.allies)
      ? [...new Set(legacyPlayer.allies.flatMap((ally) => {
          const allyType = typeof ally === 'string' ? toAllyType(ally) : null
          return allyType ? [allyType] : []
        }))]
      : defaultPlayer.allies
    const legacyUses = isRecord(legacyPlayer.allyUses) ? legacyPlayer.allyUses : {}
    const allyUses: Record<AllyType, number> = {
      indianAlly: typeof legacyUses.indianAlly === 'number'
        ? legacyUses.indianAlly
        : allies.includes('indianAlly') ? 3 : 0,
      apemenAlly: typeof legacyUses.apemenAlly === 'number'
        ? legacyUses.apemenAlly
        : allies.includes('apemenAlly') ? 3 : 0,
    }
    return { ...defaultPlayer, ...legacyPlayer, allies, allyUses }
  })

  const migrated = { ...defaults, ...value, players }
  return isValidGameState(migrated) ? migrated : null
}

function migrateVersionedState(value: unknown, version: 2 | 3 | 4): unknown {
  if (!isRecord(value)) return value
  if (version === 4) return { ...value, pendingTrade: null }
  const players = Array.isArray(value.players)
    ? value.players.map((player) => isRecord(player)
      ? { ...player, adventureMoveRequirement: null }
      : player)
    : value.players
  return {
    ...value,
    players,
    pendingAdventureResolution: null,
    pendingTrade: null,
    gameOutcome: version === 2
      ? value.gameOver === true && typeof value.winnerId === 'number'
        ? 'victory'
        : null
      : value.gameOutcome,
  }
}

/**
 * Re-pair Rifles with their ammunition counters. Before the chase-catch fix a
 * dropped Rifle left its counter behind, giving a "phantom" Rifle that could
 * still be fired; saves from then are repaired on load. The dropped Rifle was
 * the first one, so surplus counters are removed from the front. Empty
 * counters (and their Rifles) and Rifles without a counter are discarded too.
 */
export function repairRifleAmmo(state: GameState): GameState {
  let repaired = false
  const log: string[] = []
  const players = state.players.map((player) => {
    const tools = [...player.tools]
    const removeRifles = (count: number) => {
      for (let i = 0; i < count; i++) {
        const index = tools.lastIndexOf('rifle')
        if (index !== -1) tools.splice(index, 1)
      }
    }
    const emptyCounters = player.rifleAmmo.filter((ammo) => ammo <= 0).length
    let rifleAmmo = player.rifleAmmo.filter((ammo) => ammo > 0)
    removeRifles(emptyCounters)
    const rifles = tools.filter((toolId) => toolId === 'rifle').length
    if (rifleAmmo.length > rifles) {
      rifleAmmo = rifleAmmo.slice(rifleAmmo.length - rifles)
    } else if (rifleAmmo.length < rifles) {
      removeRifles(rifles - rifleAmmo.length)
    }
    if (tools.length === player.tools.length && rifleAmmo.length === player.rifleAmmo.length) {
      return player
    }
    repaired = true
    log.push(`Save repaired: ${player.name}'s Rifles now match their ammunition.`)
    return { ...player, tools, rifleAmmo }
  })
  return repaired ? { ...state, players, gameLog: [...state.gameLog, ...log] } : state
}

/**
 * Before the engine checked plateau destinations, a pawn could be placed on a
 * hex that doesn't exist (e.g. a malformed AI answer), which leaves it unable
 * to move. Such pawns go back to Camp, and Creatures on unknown hexes leave
 * the plateau, so the save stays playable.
 */
export function repairUnknownHexes(state: GameState): GameState {
  const log: string[] = []
  const players = state.players.map((player) => {
    if (getHex(player.pawnHexId)) return player
    log.push(`Save repaired: ${player.name}'s expedition returns to Camp from an unknown hex.`)
    return { ...player, pawnHexId: 'camp', pawnInCamp: true }
  })
  const creaturePositions = Object.fromEntries(
    Object.entries(state.creaturePositions).map(([creatureId, hexId]) =>
      [creatureId, hexId === '' || getHex(hexId) ? hexId : ''],
    ),
  )
  const creatureMoved = Object.keys(creaturePositions)
    .some((creatureId) => creaturePositions[creatureId] !== state.creaturePositions[creatureId])
  if (log.length === 0 && !creatureMoved) return state
  return { ...state, players, creaturePositions, gameLog: [...state.gameLog, ...log] }
}

/**
 * A Lost! (evt_30) card pending in a save made before its die was rolled on
 * draw has no distance or chooser; roll them now so the move can be made.
 */
export function repairPendingLostMove(state: GameState, random: () => number = Math.random): GameState {
  const pending = state.pendingEventResolution
  if (pending?.kind !== 'forcedExpeditionMovement' || pending.distance !== undefined) return state
  const repaired = structuredClone(state)
  repaired.pendingEventResolution = rollLostMovement(repaired, pending.playerIndex, random)
  return repaired
}

function decodeState(value: unknown, version: number | null): LoadGameResult {
  if (version !== null && version !== SAVE_SCHEMA_VERSION && (version < 2 || version > 4)) {
    return {
      state: null,
      error: version > SAVE_SCHEMA_VERSION
        ? 'This save was created by a newer version of the game.'
        : 'This save uses an unsupported format.',
    }
  }

  const state = version === null
    ? migrateLegacyState(value)
    : version === 2 || version === 3 || version === 4
      ? migrateVersionedState(value, version)
      : value
  if (!isValidGameState(state) || (state.pendingDecision !== undefined && !validDecision(state, state.pendingDecision))) {
    return { state: null, error: 'This save is corrupt or incompatible.' }
  }
  const withDefaults = { ...state, pendingToolLoss: state.pendingToolLoss ?? null }
  return { state: repairPendingLostMove(repairUnknownHexes(repairRifleAmmo(withDefaults))), error: null }
}

function parseAutoSave(raw: string): LoadGameResult {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (isRecord(parsed) && typeof parsed.version === 'number') {
      return decodeState(parsed.state, parsed.version)
    }
    return decodeState(parsed, null)
  } catch {
    return { state: null, error: 'This save could not be read.' }
  }
}

function parseSlot(raw: string): LoadGameResult {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || !('state' in parsed)) {
      return { state: null, error: 'This save is corrupt or incompatible.' }
    }
    const version = typeof parsed.version === 'number' ? parsed.version : null
    return decodeState(parsed.state, version)
  } catch {
    return { state: null, error: 'This save could not be read.' }
  }
}

/** Returns false when the browser refuses the write (e.g. storage full). */
export function autoSave(state: GameState, storage: StorageBackend = getDefaultStorage()): boolean {
  const savedGame: SavedGame = { version: SAVE_SCHEMA_VERSION, state }
  try {
    storage.setItem(AUTOSAVE_KEY, JSON.stringify(savedGame))
    return true
  } catch {
    console.error('Failed to auto-save game state')
    return false
  }
}

export function clearAutoSave(storage: StorageBackend = getDefaultStorage()): void {
  try {
    storage.removeItem(AUTOSAVE_KEY)
  } catch {
    console.error('Failed to clear the auto-save')
  }
}

export function loadAutoSaveResult(storage: StorageBackend = getDefaultStorage()): LoadGameResult {
  const raw = storage.getItem(AUTOSAVE_KEY)
  if (!raw) return { state: null, error: null }
  return parseAutoSave(raw)
}

export function loadAutoSave(storage: StorageBackend = getDefaultStorage()): GameState | null {
  return loadAutoSaveResult(storage).state
}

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
): boolean {
  const data: SaveSlotData = {
    version: SAVE_SCHEMA_VERSION,
    info: buildSlotInfo(state, slotNumber, name),
    state,
  }
  try {
    storage.setItem(SAVE_SLOT_PREFIX + slotNumber, JSON.stringify(data))
    return true
  } catch {
    console.error(`Failed to save to slot ${slotNumber}`)
    return false
  }
}

export function loadFromSlotResult(
  slotNumber: number,
  storage: StorageBackend = getDefaultStorage(),
): LoadGameResult {
  const raw = storage.getItem(SAVE_SLOT_PREFIX + slotNumber)
  if (!raw) return { state: null, error: null }
  return parseSlot(raw)
}

export function loadFromSlot(
  slotNumber: number,
  storage: StorageBackend = getDefaultStorage(),
): GameState | null {
  return loadFromSlotResult(slotNumber, storage).state
}

export function deleteSlot(
  slotNumber: number,
  storage: StorageBackend = getDefaultStorage(),
): void {
  storage.removeItem(SAVE_SLOT_PREFIX + slotNumber)
}

function isSaveSlotInfo(value: unknown): value is SaveSlotInfo {
  return isRecord(value)
    && typeof value.slotNumber === 'number'
    && typeof value.name === 'string'
    && typeof value.timestamp === 'number'
    && typeof value.turnNumber === 'number'
    && typeof value.playerCount === 'number'
    && typeof value.currentPlayer === 'string'
    && isNumberArray(value.victoryPoints)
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
      const data: unknown = JSON.parse(raw)
      slots.push(isRecord(data) && isSaveSlotInfo(data.info) ? data.info : null)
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
