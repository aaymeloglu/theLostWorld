/**
 * Exploration system — handles revealing face-down Unexplored Site tiles
 * when a pawn enters a hex on the Lost World plateau.
 */

import type { GameState } from './gameState'
import { getTileById, type UnexploredTile } from './tiles'
import { removeToolOrEndSolitaire } from './losses'
import { CREATURES } from './creatures'
import type { CreatureId } from './creatures'
import { expandToolMarker, groupToolLots, type ToolId } from './tools'

/**
 * Reveals the face-down tile at the given hex and applies its effects.
 * Returns a new GameState with the tile resolved.
 *
 * For hazard tiles that persist (like Lava Pit), call `applyHazardEffect`
 * on re-entry instead.
 */
export function revealTile(state: GameState, hexId: string): GameState {
  const tileId = state.unexploredTileAssignments[hexId]

  // If hex has no unexplored tile assignment, it's not explorable
  if (!tileId) {
    throw new Error(`Hex ${hexId} has no unexplored tile to reveal`)
  }

  // If already revealed, it's a no-op error
  if (state.revealedHexes[hexId]) {
    throw new Error(`Hex ${hexId} has already been explored`)
  }

  const tile = getTileById(tileId)

  // Start building new state — deep clone mutable parts
  let newState: GameState = {
    ...state,
    players: state.players.map((p) => ({ ...p, tools: [...p.tools], escapeItems: [...p.escapeItems], rifleAmmo: [...p.rifleAmmo] })),
    revealedHexes: { ...state.revealedHexes },
    unexploredTileAssignments: { ...state.unexploredTileAssignments },
    creaturePositions: { ...state.creaturePositions },
    toolPile: [...state.toolPile],
    gameLog: [...state.gameLog],
  }

  const currentPlayer = newState.players[state.currentPlayerIndex]

  switch (tile.type) {
    case 'landmark':
      newState = applyLandmark(newState, hexId, tile, currentPlayer)
      break
    case 'hazard':
      newState = applyHazard(newState, hexId, tile, state.currentPlayerIndex)
      break
    case 'discovery':
      newState = applyDiscovery(newState, hexId, tile, currentPlayer)
      break
    case 'shortcut':
      newState = applyShortcut(newState, hexId)
      break
    case 'nothingHere':
      newState = applyNothingHere(newState, hexId)
      break
  }

  return newState
}

function applyLandmark(
  state: GameState,
  hexId: string,
  tile: UnexploredTile,
  player: GameState['players'][number],
): GameState {
  // Tile stays face-up
  state.revealedHexes[hexId] = tile.id
  delete state.unexploredTileAssignments[hexId]

  // Place creature
  if (tile.creatureId) {
    state.creaturePositions[tile.creatureId] = hexId
  }

  // Award VP
  if (tile.vpOnDiscovery > 0) {
    player.victoryPoints += tile.vpOnDiscovery
  }

  // Log
  const creatureName = tile.creatureId ? CREATURES[tile.creatureId as CreatureId]?.name ?? tile.creatureId : null
  const creaturePart = creatureName ? ` ${creatureName} appears.` : ''
  const vpPart = tile.vpOnDiscovery > 0 ? ` +${tile.vpOnDiscovery} VP` : ''
  state.gameLog.push(`Expedition discovers ${tile.name}!${creaturePart}${vpPart}`)

  return state
}

function applyHazard(
  state: GameState,
  hexId: string,
  tile: UnexploredTile,
  playerIndex: number,
): GameState {
  // Hazard tiles stay face-up as a warning
  state.revealedHexes[hexId] = tile.id
  delete state.unexploredTileAssignments[hexId]

  applyHazardEffectToPlayer(tile, state, playerIndex)

  return state
}

/**
 * Apply a hazard effect to a player. Used both on initial reveal
 * and on re-entry to persistent hazards (e.g., Lava Pit).
 */
export function applyHazardReentry(state: GameState, hexId: string): GameState {
  const tileId = state.revealedHexes[hexId]
  if (!tileId) {
    throw new Error(`Hex ${hexId} is not a revealed hazard`)
  }

  const tile = getTileById(tileId)
  if (tile.type !== 'hazard') {
    return state // Not a hazard, no effect on re-entry
  }

  const newState: GameState = {
    ...state,
    players: state.players.map((p) => ({ ...p, tools: [...p.tools], rifleAmmo: [...p.rifleAmmo] })),
    gameLog: [...state.gameLog],
  }

  applyHazardEffectToPlayer(tile, newState, state.currentPlayerIndex)

  return newState
}

function applyHazardEffectToPlayer(
  tile: UnexploredTile,
  state: GameState,
  playerIndex: number,
): void {
  const player = state.players[playerIndex]
  switch (tile.hazardEffect) {
    case 'loseTurn':
    case 'loseTurnAndTool':
      player.lostTurn = true
      state.gameLog.push(`${player.name} enters the ${tile.name} and loses their next turn.`)
      if (tile.hazardEffect === 'loseTurnAndTool') loseHazardTool(state, playerIndex, tile.name)
      break
    case 'loseTool':
      state.gameLog.push(`${player.name} stumbles into the ${tile.name}!`)
      loseHazardTool(state, playerIndex, tile.name)
      break
  }
}

/**
 * A Hazard takes "a Tool of its choice" (§6.12): with more than one Tool the
 * expedition picks (`pendingToolLoss`); with one it goes, and with none the
 * usual VP / solitaire rule applies (§16.3).
 */
function loseHazardTool(state: GameState, playerIndex: number, source: string): void {
  const player = state.players[playerIndex]
  if (groupToolLots(player.tools).length > 1) {
    state.pendingToolLoss = { playerIndex, source }
    state.gameLog.push(`${player.name} must choose a Tool to lose to the ${source}.`)
    return
  }
  const lost = removeToolOrEndSolitaire(state, playerIndex)
  if (lost.kind === 'tool') state.gameLog.push(`${player.name} loses the ${lost.label} to the ${source}.`)
  else if (lost.kind === 'vp') state.gameLog.push(`${player.name} has no Tool to lose and loses 1 VP.`)
}

function applyDiscovery(
  state: GameState,
  hexId: string,
  tile: UnexploredTile,
  player: GameState['players'][number],
): GameState {
  // Discovery tiles are removed from play
  delete state.unexploredTileAssignments[hexId]

  switch (tile.id) {
    case 'discovery-tarpaulin':
      player.escapeItems.push('tarpaulin')
      state.gameLog.push(`Expedition discovers ${tile.name}!`)
      break
    case 'discovery-map':
      player.escapeItems.push('lostMap')
      state.gameLog.push(`Expedition discovers ${tile.name}!`)
      break
    case 'discovery-rope':
      player.escapeItems.push('rope')
      state.gameLog.push(`Expedition discovers ${tile.name}!`)
      break
    case 'discovery-camp': {
      // Draw top 3 tools from toolPile
      const drawCount = Math.min(3, state.toolPile.length)
      const drawn = state.toolPile.splice(0, drawCount)
      for (const rawToolId of drawn) {
        const toolId = rawToolId as ToolId
        if (toolId === 'rifle') {
          player.tools.push(...expandToolMarker(toolId))
          player.rifleAmmo.push(5)
        } else {
          player.tools.push(...expandToolMarker(toolId))
        }
      }
      state.gameLog.push(`Expedition discovers ${tile.name}!`)
      break
    }
  }

  return state
}

function applyShortcut(
  state: GameState,
  hexId: string,
): GameState {
  // Shortcut tiles are removed from play
  delete state.unexploredTileAssignments[hexId]

  state.extraTurn += 1
  state.gameLog.push('Expedition finds a shortcut!')

  return state
}

function applyNothingHere(
  state: GameState,
  hexId: string,
): GameState {
  // Nothing Here tiles are removed — hex becomes empty/traversable
  delete state.unexploredTileAssignments[hexId]
  // Do NOT add to revealedHexes

  state.gameLog.push('Nothing here... the expedition moves on.')

  return state
}

/**
 * Returns true if the hex has already been revealed or was never an unexplored site.
 */
export function isHexExplored(state: GameState, hexId: string): boolean {
  // If it's in revealedHexes, it's been explored
  if (state.revealedHexes[hexId]) {
    return true
  }
  // If it's NOT in unexploredTileAssignments, it was never unexplored (or was a Nothing Here / discovery / shortcut that got removed)
  if (!state.unexploredTileAssignments[hexId]) {
    return true
  }
  return false
}

/**
 * Returns hex IDs of all revealed landmark hexes.
 */
export function getRevealedLandmarks(state: GameState): string[] {
  return Object.entries(state.revealedHexes)
    .filter(([, tileId]) => {
      const tile = getTileById(tileId)
      return tile.type === 'landmark'
    })
    .map(([hexId]) => hexId)
}
