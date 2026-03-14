/**
 * Adventure system state machine for Dinosaurs of the Lost World.
 *
 * Manages starting, advancing through, and completing comic-book style
 * adventure sequences. Each adventure has 14-16 frames that players
 * progress through, encountering battles, gaining VP, drawing cards, etc.
 */

import type { GameState } from './gameState'
import {
  ADVENTURES,
  REPEATABLE_ESCAPE_ADVENTURES,
  type AdventureChart,
  type AdventureFrame,
  type FrameAction,
} from './adventureData'
import { getHex } from './hexMap'
import { ALL_TILES } from './tiles'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Find which adventure IDs are available at a given hex.
 * A hex can host an adventure if:
 *   - It's a landmark with an adventureChartId, OR
 *   - It's an unexplored tile that was revealed and has an adventureChartId
 */
function getAdventureIdsAtHex(hexId: string): string[] {
  const ids: string[] = []

  // Check the hex map (visible landmarks)
  const hex = getHex(hexId)
  if (hex?.adventureChartId) {
    ids.push(hex.adventureChartId)
  }

  // Check tiles (revealed unexplored sites that are landmarks)
  for (const tile of ALL_TILES) {
    if (tile.adventureChartId) {
      const adventure = ADVENTURES[tile.adventureChartId]
      if (adventure && adventure.landmarkId === tile.id) {
        // The tile's id matches the adventure's landmarkId
        // We need to check if this tile is at the player's hex
        // This happens when the tile has been revealed at this hex
      }
    }
  }

  // Also check: is the hexId itself a landmarkId for any adventure?
  for (const adventure of Object.values(ADVENTURES)) {
    if (adventure.landmarkId === hexId && !ids.includes(adventure.id)) {
      ids.push(adventure.id)
    }
  }

  return ids
}

/**
 * Check if a player is on a hex that hosts the given adventure.
 */
function isPlayerAtAdventureLocation(
  state: GameState,
  playerIndex: number,
  adventureId: string,
): boolean {
  const player = state.players[playerIndex]
  const adventure = ADVENTURES[adventureId]
  if (!adventure) return false

  const hexId = player.pawnHexId

  // Direct match: player is on the landmark hex
  if (hexId === adventure.landmarkId) return true

  // Check if the hex has been revealed to show a tile whose id matches the adventure's landmarkId
  const revealedTileId = state.revealedHexes[hexId]
  if (revealedTileId === adventure.landmarkId) return true

  // Check hex map adventure chart
  const hex = getHex(hexId)
  if (hex?.adventureChartId === adventureId) return true

  return false
}

// ---------------------------------------------------------------------------
// Start Adventure
// ---------------------------------------------------------------------------

/**
 * Start an adventure for a player.
 *
 * @param state        Current game state
 * @param playerIndex  Index of the player starting the adventure
 * @param adventureId  Adventure chart ID (A-O)
 * @returns Updated game state with the player in adventure mode
 * @throws If player is not at the correct landmark, or adventure already completed
 */
export function startAdventure(
  state: GameState,
  playerIndex: number,
  adventureId: string,
): GameState {
  const adventure = ADVENTURES[adventureId]
  if (!adventure) {
    throw new Error(`Unknown adventure: ${adventureId}`)
  }

  const player = state.players[playerIndex]

  // Check if player has already completed this adventure
  if (player.completedAdventures.includes(adventureId)) {
    // Exception: repeatable escape adventures (Indian Caves, Geyser, Pinnacle)
    if (!REPEATABLE_ESCAPE_ADVENTURES.has(adventureId)) {
      throw new Error(`Adventure ${adventureId} already completed`)
    }
  }

  // Check if player is at the correct location
  if (!isPlayerAtAdventureLocation(state, playerIndex, adventureId)) {
    throw new Error(
      `Player is not at the correct landmark for adventure ${adventureId}`,
    )
  }

  const newState = structuredClone(state)
  const newPlayer = newState.players[playerIndex]

  // Draw bonus Experience Cards for useful tools
  let bonusCards = 0
  for (const toolId of adventure.usefulTools) {
    if (newPlayer.tools.includes(toolId)) {
      bonusCards += adventure.experienceCardBonus[toolId] ?? 0
    }
  }

  // Draw bonus cards from the experience deck
  for (let i = 0; i < bonusCards; i++) {
    if (newState.experienceDeck.length > 0) {
      const card = newState.experienceDeck.shift()!
      newPlayer.experienceCards.push(card)
    }
  }

  // Set adventure state
  newPlayer.currentAdventure = adventureId
  newPlayer.currentAdventureFrame = 0 // will advance on first movement
  newState.turnPhase = 'adventure'

  newState.gameLog.push(
    `${newPlayer.name} begins adventure ${adventureId}: ${adventure.name}` +
      (bonusCards > 0
        ? ` (drew ${bonusCards} bonus Experience Card${bonusCards > 1 ? 's' : ''})`
        : ''),
  )

  return newState
}

// ---------------------------------------------------------------------------
// Advance Adventure
// ---------------------------------------------------------------------------

export interface AdvanceAdventureResult {
  state: GameState
  frame: AdventureFrame | null
  exitedAdventure: boolean
  startedCombat: boolean
}

/**
 * Advance a player through an adventure by a number of frames.
 *
 * @param state        Current game state
 * @param playerIndex  Index of the player
 * @param movement     Number of frames to advance (positive = forward, negative = backward)
 * @returns Updated game state and the frame landed on
 */
export function advanceAdventure(
  state: GameState,
  playerIndex: number,
  movement: number,
): AdvanceAdventureResult {
  const player = state.players[playerIndex]
  const adventureId = player.currentAdventure

  if (!adventureId) {
    throw new Error('Player is not in an adventure')
  }

  const adventure = ADVENTURES[adventureId]
  const newState = structuredClone(state)
  const newPlayer = newState.players[playerIndex]

  // Calculate new frame position
  let newFrame = newPlayer.currentAdventureFrame + movement

  // Task 6.4: Beyond First Frame — if moving backward past frame 1, exit
  if (newFrame < 1) {
    return exitAdventure(newState, playerIndex, 'Forced backward past the start')
  }

  // Task 6.3: Beyond Final Frame — stop at last frame
  if (newFrame > adventure.totalFrames) {
    newFrame = adventure.totalFrames
  }

  newPlayer.currentAdventureFrame = newFrame

  // Get the frame at the new position
  const frame = adventure.frames[newFrame - 1] // frames are 1-indexed

  newState.gameLog.push(
    `${newPlayer.name} advances to frame ${newFrame} of adventure ${adventureId}: ${frame.description}`,
  )

  // Resolve frame action
  const result = resolveFrameAction(newState, playerIndex, frame, adventure)

  return result
}

/**
 * Resolve the action on a frame.
 */
function resolveFrameAction(
  state: GameState,
  playerIndex: number,
  frame: AdventureFrame,
  adventure: AdventureChart,
): AdvanceAdventureResult {
  const player = state.players[playerIndex]
  let startedCombat = false

  // Handle camera bonus VP
  if (frame.hasCamera && player.tools.includes('camera')) {
    const filmAction = frame.action as { type: 'filming'; vpAmount: number }
    if (frame.action.type === 'filming') {
      player.victoryPoints += filmAction.vpAmount
      state.gameLog.push(
        `${player.name} films the scene for ${filmAction.vpAmount} VP!`,
      )
    }
  }

  // Resolve main action
  switch (frame.action.type) {
    case 'nothing':
      break

    case 'gainVP':
      player.victoryPoints += frame.action.amount
      state.gameLog.push(
        `${player.name} gains ${frame.action.amount} VP`,
      )
      break

    case 'drawExperienceCard':
      for (let i = 0; i < frame.action.count; i++) {
        if (state.experienceDeck.length > 0) {
          const card = state.experienceDeck.shift()!
          player.experienceCards.push(card)
        }
      }
      state.gameLog.push(
        `${player.name} draws ${frame.action.count} Experience Card(s)`,
      )
      break

    case 'drawEventCard':
      if (state.eventDeck.length > 0) {
        const card = state.eventDeck.shift()!
        player.eventCards.push(card)
      }
      state.gameLog.push(`${player.name} draws an Event Card`)
      break

    case 'battle':
      // Set up combat — the turn phase changes to 'combat'
      state.turnPhase = 'combat'
      startedCombat = true
      state.gameLog.push(
        `${player.name} encounters a ${frame.action.creatureId}! Battle begins!`,
      )
      break

    case 'loseItem':
      if (frame.action.itemType === 'tool' && player.tools.length > 0) {
        const lost = player.tools.shift()!
        state.gameLog.push(`${player.name} loses tool: ${lost}`)
      } else if (
        frame.action.itemType === 'experienceCard' &&
        player.experienceCards.length > 0
      ) {
        const lost = player.experienceCards.shift()!
        state.experienceDiscard.push(lost)
        state.gameLog.push(`${player.name} loses an Experience Card`)
      } else if (frame.action.itemType === 'vp') {
        player.victoryPoints = Math.max(0, player.victoryPoints - 1)
        state.gameLog.push(`${player.name} loses 1 VP`)
      }
      break

    case 'exit':
      // Frame forces an exit — handled below via isExit flag
      break

    case 'moveBackward':
      // This action is resolved as part of the frame landing
      // The actual backward movement will be handled by the caller
      // or could trigger recursion. For simplicity, we just note it.
      state.gameLog.push(
        `${player.name} must move backward ${frame.action.frames} frames`,
      )
      break

    case 'gainAlly':
      player.allies.push(frame.action.allyType)
      state.gameLog.push(
        `${player.name} gains an ally: ${frame.action.allyType}`,
      )
      break

    case 'filming':
      // Camera VP was handled above. If player doesn't have camera, nothing happens.
      if (!player.tools.includes('camera')) {
        state.gameLog.push(
          `${player.name} misses a filming opportunity (no camera)`,
        )
      }
      break
  }

  // Check for forced exit
  if (frame.isExit) {
    return exitAdventure(state, playerIndex, 'Forced to exit by adventure event')
  }

  // Check for adventure completion
  if (frame.isComplete) {
    const completedState = completeAdventure(state, playerIndex)
    return {
      state: completedState,
      frame,
      exitedAdventure: true,
      startedCombat: false,
    }
  }

  return {
    state,
    frame,
    exitedAdventure: false,
    startedCombat,
  }
}

// ---------------------------------------------------------------------------
// Exit Adventure (abandoned, not completed)
// ---------------------------------------------------------------------------

/**
 * Exit an adventure without completing it.
 * The player returns to the landmark hex but does NOT add it to completedAdventures,
 * so they can return to it later.
 */
function exitAdventure(
  state: GameState,
  playerIndex: number,
  reason: string,
): AdvanceAdventureResult {
  const player = state.players[playerIndex]
  const adventureId = player.currentAdventure

  player.currentAdventure = null
  player.currentAdventureFrame = 0
  state.turnPhase = 'endTurn'

  state.gameLog.push(
    `${player.name} exits adventure ${adventureId}: ${reason}`,
  )

  return {
    state,
    frame: null,
    exitedAdventure: true,
    startedCombat: false,
  }
}

// ---------------------------------------------------------------------------
// Complete Adventure
// ---------------------------------------------------------------------------

/**
 * Complete an adventure successfully.
 *
 * Per the rules:
 * - Return pawn to landmark hex (already there conceptually)
 * - Return ALL Experience Cards to the discard pile
 * - Draw one new Experience Card for completing
 * - Add adventure to completedAdventures
 * - Clear adventure state
 */
export function completeAdventure(
  state: GameState,
  playerIndex: number,
): GameState {
  const newState = structuredClone(state)
  const player = newState.players[playerIndex]
  const adventureId = player.currentAdventure

  if (!adventureId) {
    throw new Error('Player is not in an adventure')
  }

  // Return all Experience Cards to discard
  newState.experienceDiscard.push(...player.experienceCards)
  player.experienceCards = []

  // Draw one new Experience Card for completing
  if (newState.experienceDeck.length > 0) {
    const card = newState.experienceDeck.shift()!
    player.experienceCards.push(card)
  }

  // Record completion
  if (!player.completedAdventures.includes(adventureId)) {
    player.completedAdventures.push(adventureId)
  }

  // Clear adventure state
  player.currentAdventure = null
  player.currentAdventureFrame = 0
  newState.turnPhase = 'endTurn'

  newState.gameLog.push(
    `${player.name} completes adventure ${adventureId}!`,
  )

  return newState
}
