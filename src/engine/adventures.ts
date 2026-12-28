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
  type AdventureEffect,
  type AdventureFrame,
} from './adventureData'
import { CREATURES, type CreatureId } from './creatures'
import { TOOLS, type ToolId } from './tools'
import { getHex, isWaterHex } from './hexMap'
import {
  drawEventCardInPlace,
  drawExperienceCardInPlace,
  getExperienceCard,
  playExperienceCard,
} from './cards'
import {
  consumeRifleClip,
  drawToolFromPileInPlace,
  loseAmmoOrVP,
  removeToolOrEndSolitaire,
} from './losses'
import { exitCurrentAdventureInPlace } from './adventureExit'
import { summonCreatureToBattle } from './combat'
import type { RandomSource } from './utils'
import {
  ESCAPE_REQUIREMENTS,
  canEscapeFromAdventure,
  isEscapeAdventure,
} from './victory'
import { grantAlly, toAllyType } from './allies'
import { rollSingleDie } from './dice'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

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

/**
 * Resolve which adventure, if any, the player can start from their current hex.
 */
export function getAvailableAdventureId(
  state: GameState,
  playerIndex: number,
): string | null {
  const player = state.players[playerIndex]
  if (
    !player ||
    player.capturedByApemen ||
    (player.mustEndTurnInWater && !isWaterHex(player.pawnHexId))
  ) {
    return null
  }

  for (const adventureId of Object.keys(ADVENTURES)) {
    const alreadyCompleted = player.completedAdventures.includes(adventureId)
    if (
      isPlayerAtAdventureLocation(state, playerIndex, adventureId) &&
      (!alreadyCompleted || REPEATABLE_ESCAPE_ADVENTURES.has(adventureId))
    ) {
      return adventureId
    }
  }

  return null
}

function resolveConditionalEffects(
  effects: AdventureEffect[],
  player: GameState['players'][number],
): AdventureEffect[] {
  const resolved: AdventureEffect[] = []

  for (const effect of effects) {
    if (effect.type === 'conditionalTool') {
      const branch = player.tools.includes(effect.requiredTool)
        ? effect.ifPresent ?? []
        : effect.ifAbsent ?? []
      resolved.push(...resolveConditionalEffects(branch, player))
      continue
    }

    resolved.push(effect)
  }

  return resolved
}

function isRepeatEscapeAttempt(
  player: GameState['players'][number],
): boolean {
  const adventureId = player.currentAdventure
  return Boolean(
    adventureId &&
      REPEATABLE_ESCAPE_ADVENTURES.has(adventureId) &&
      player.completedAdventures.includes(adventureId),
  )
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
  random: RandomSource = Math.random,
): GameState {
  const adventure = ADVENTURES[adventureId]
  if (!adventure) {
    throw new Error(`Unknown adventure: ${adventureId}`)
  }

  const player = state.players[playerIndex]

  if (player.capturedByApemen) {
    throw new Error('A captured expedition cannot start an adventure')
  }

  if (player.mustEndTurnInWater && !isWaterHex(player.pawnHexId)) {
    throw new Error('Player must end a turn in water before starting an adventure')
  }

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

  // Draw bonus cards through the shared draw so the hand limit / reshuffle apply (#65)
  for (let i = 0; i < bonusCards; i++) {
    drawExperienceCardInPlace(newState, playerIndex, random)
  }

  // Set adventure state
  newPlayer.currentAdventure = adventureId
  newPlayer.currentAdventureFrame = 0 // will advance on first movement
  newPlayer.adventureMoveRequirement = null
  newState.pendingAdventureResolution = null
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

export type AdventureMoveSource = 'die' | 'experienceCard' | 'eventCard'

export type PendingAdventureResolutionAction =
  | {
    type: 'resolveAdventureItemLoss'
    itemType: 'tool' | 'experienceCard'
    itemId: string
    itemIndex?: number
  }
  | {
    /** One round from the Rifle at `itemIndex`. */
    type: 'resolveAdventureItemLoss'
    itemType: 'ammo'
    itemIndex: number
  }
  | {
    type: 'resolveAmmoOrExit'
    choice: 'loseAmmo'
    /** Which Rifle loses the round; omitted when there is no ammunition (a VP is lost instead, §16.3). */
    rifleIndex?: number
  }
  | {
    type: 'resolveAmmoOrExit'
    choice: 'exit'
  }
  | {
    type: 'resolveForwardMove'
    frames: number
  }
  | {
    type: 'resolveAdventureCardOrCamp'
    choice: 'playExperienceCard'
    cardId: string
  }
  | {
    type: 'resolveAdventureCardOrCamp'
    choice: 'returnToCamp'
  }

/**
 * Apply a player-selected Adventure move while honoring the instruction left
 * by the current frame. The requirement is consumed exactly once.
 */
export function performAdventureMove(
  state: GameState,
  playerIndex: number,
  movement: number,
  source: AdventureMoveSource,
  random: RandomSource = Math.random,
): AdvanceAdventureResult {
  const prepared = structuredClone(state)
  const player = prepared.players[playerIndex]
  let signedMovement = movement

  if (player.adventureMoveRequirement === 'backward') {
    signedMovement = -movement
    player.adventureMoveRequirement = null
    prepared.gameLog.push(`${player.name}'s next Adventure move is backward.`)
  } else if (player.adventureMoveRequirement === 'experienceCard') {
    if (source !== 'experienceCard') {
      if (player.experienceCards.length > 0) {
        throw new Error('An Experience Card must be played for this Adventure move')
      }
      const previousVP = player.victoryPoints
      player.victoryPoints = Math.max(0, previousVP - 1)
      prepared.gameLog.push(
        previousVP > 0
          ? `${player.name} has no Experience Card to play and loses 1 VP.`
          : `${player.name} has no Experience Card or VP to lose.`,
      )
    }
    player.adventureMoveRequirement = null
  }

  return advanceAdventure(prepared, playerIndex, signedMovement, random)
}

/** Resolve the explicit choice imposed by an Adventure frame. */
export function resolvePendingAdventure(
  state: GameState,
  action: PendingAdventureResolutionAction,
  random: RandomSource = Math.random,
): GameState {
  const resolution = state.pendingAdventureResolution
  if (!resolution) throw new Error('No pending Adventure resolution to resolve')

  const next = structuredClone(state)
  const player = next.players[resolution.playerIndex]

  if (resolution.kind === 'loseAdventureItem') {
    if (action.type !== 'resolveAdventureItemLoss') {
      throw new Error(`Action ${action.type} does not match the pending Adventure item loss`)
    }
    if (!resolution.itemTypes.includes(action.itemType)) {
      throw new Error(`Cannot lose ${action.itemType} for this Adventure instruction`)
    }
    if (action.itemType === 'ammo') {
      consumeRifleClip(player, action.itemIndex)
      next.gameLog.push(`${player.name} chooses to lose a round of ammunition.`)
    } else if (action.itemType === 'tool') {
      const itemIndex = action.itemIndex ?? player.tools.indexOf(action.itemId)
      if (player.tools[itemIndex] !== action.itemId) {
        throw new Error(`Player does not have tool ${action.itemId}`)
      }
      const lost = removeToolOrEndSolitaire(next, resolution.playerIndex, action.itemId, itemIndex)
      next.gameLog.push(`${player.name} chooses to lose ${lost.kind === 'tool' ? `the ${lost.label}` : action.itemId}.`)
    } else {
      const cardIndex = action.itemIndex ?? player.experienceCards.indexOf(action.itemId)
      if (cardIndex === -1) {
        throw new Error(`Player does not have Experience Card ${action.itemId}`)
      }
      const [cardId] = player.experienceCards.splice(cardIndex, 1)
      next.experienceDiscard.push(cardId)
      next.gameLog.push(`${player.name} chooses to lose ${getExperienceCard(cardId).name}.`)
    }
    next.pendingAdventureResolution = null
    if (!next.gameOver) next.turnPhase = resolution.resumePhase
    return next
  }

  if (resolution.kind === 'loseAmmoOrExit') {
    if (action.type !== 'resolveAmmoOrExit') {
      throw new Error(`Action ${action.type} does not match the pending Adventure choice`)
    }
    next.pendingAdventureResolution = null
    if (action.choice === 'exit') {
      // The End Adventure step then exits (the frame is not a completion frame).
      next.turnPhase = 'adventureEnd'
      next.gameLog.push(`${player.name} withdraws from the Adventure.`)
      return next
    }
    if (player.rifleAmmo.some((ammo) => ammo > 0)) {
      if (action.rifleIndex === undefined) throw new Error('Choose which Rifle loses the round')
      consumeRifleClip(player, action.rifleIndex)
      next.gameLog.push(`${player.name} spends a round of ammunition.`)
    } else {
      // §16.3: ordered to lose ammunition it does not have, it loses a VP instead.
      const { vpLost } = loseAmmoOrVP(player, 1)
      next.gameLog.push(vpLost > 0
        ? `${player.name} has no ammunition and loses 1 VP.`
        : `${player.name} has no ammunition or VP to lose.`)
    }
    next.turnPhase = 'adventure'
    return next
  }

  if (resolution.kind === 'chooseForwardMove') {
    if (action.type !== 'resolveForwardMove') {
      throw new Error(`Action ${action.type} does not match the pending Adventure choice`)
    }
    if (!resolution.options.includes(action.frames)) {
      throw new Error(`Move forward ${resolution.options.join(' or ')} Frames`)
    }
    next.pendingAdventureResolution = null
    next.turnPhase = 'adventure'
    next.gameLog.push(`${player.name} moves ahead ${action.frames} adventure frames`)
    return advanceAdventure(next, resolution.playerIndex, action.frames, random).state
  }

  if (action.type !== 'resolveAdventureCardOrCamp') {
    throw new Error(`Action ${action.type} does not match the pending Adventure choice`)
  }
  if (action.choice === 'returnToCamp') {
    next.pendingAdventureResolution = null
    exitCurrentAdventureInPlace(next, resolution.playerIndex)
    player.pawnHexId = 'camp'
    player.pawnInCamp = true
    next.turnPhase = 'endTurn'
    next.gameLog.push(`${player.name} returns to Camp rather than play an Experience Card.`)
    return next
  }

  if (!player.experienceCards.includes(action.cardId)) {
    throw new Error(`Player does not have Experience Card ${action.cardId}`)
  }
  next.pendingAdventureResolution = null
  next.turnPhase = 'adventure'
  const movement = getExperienceCard(action.cardId).movementValue
  const afterCard = playExperienceCard(
    next,
    resolution.playerIndex,
    action.cardId,
    'movement',
  )
  return performAdventureMove(
    afterCard,
    resolution.playerIndex,
    movement,
    'experienceCard',
    random,
  ).state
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
  random: RandomSource = Math.random,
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
  if (
    movement > 0 &&
    newPlayer.nextAdventureMoveBonus?.adventureId === adventureId
  ) {
    newPlayer.nextAdventureMoveBonus = null
  }

  // Get the frame at the new position
  const frame = adventure.frames[newFrame - 1] // frames are 1-indexed

  newState.gameLog.push(
    `${newPlayer.name} advances to frame ${newFrame} of adventure ${adventureId}: ${frame.description}`,
  )

  // Resolve frame action
  const result = resolveFrameAction(newState, playerIndex, frame, random)

  return result
}

function queueAdventureItemLoss(
  state: GameState,
  playerIndex: number,
  frameNumber: number,
  itemTypes: Array<'tool' | 'experienceCard' | 'ammo'>,
): void {
  const player = state.players[playerIndex]
  const hasEligibleItem = itemTypes.some((itemType) =>
    itemType === 'tool'
      ? player.tools.length > 0
      : itemType === 'ammo'
        ? player.rifleAmmo.some((ammo) => ammo > 0)
        : player.experienceCards.length > 0,
  )

  if (hasEligibleItem) {
    state.pendingAdventureResolution = {
      kind: 'loseAdventureItem',
      adventureId: player.currentAdventure!,
      frameNumber,
      playerIndex,
      itemTypes,
      resumePhase: 'adventure',
    }
    state.turnPhase = 'resolveAdventure'
    return
  }

  if (itemTypes.length === 1 && itemTypes[0] === 'tool') {
    const result = removeToolOrEndSolitaire(state, playerIndex)
    state.gameLog.push(
      result.kind === 'vp'
        ? `${player.name} has no Tool to lose and loses 1 VP`
        : result.kind === 'killed'
          ? `${player.name}'s adventure ends in disaster`
          : `${player.name} has no Tool or VP to lose`,
    )
    return
  }

  const previousVP = player.victoryPoints
  player.victoryPoints = Math.max(0, previousVP - 1)
  state.gameLog.push(
    previousVP > 0
      ? `${player.name} has no eligible item to lose and loses 1 VP`
      : `${player.name} has no eligible item or VP to lose`,
  )
}

/**
 * Resolve the action on a frame.
 */
function resolveFrameAction(
  state: GameState,
  playerIndex: number,
  frame: AdventureFrame,
  random: RandomSource,
): AdvanceAdventureResult {
  const player = state.players[playerIndex]
  let startedCombat = false
  let shouldExit = Boolean(frame.isExit)
  let shouldComplete = Boolean(frame.isComplete)
  let forcedMovement = 0
  const effects = resolveConditionalEffects(frame.effects, player)

  for (const effect of effects) {
    switch (effect.type) {
      case 'nothing':
        break

      case 'gainVP':
        if (isRepeatEscapeAttempt(player)) {
          state.gameLog.push(
            `${player.name} earns no VP during a repeated escape Adventure`,
          )
        } else {
          player.victoryPoints += effect.amount
          state.gameLog.push(`${player.name} gains ${effect.amount} VP`)
        }
        break

      case 'drawExperienceCard':
        for (let i = 0; i < effect.count; i++) {
          drawExperienceCardInPlace(state, playerIndex, random)
        }
        state.gameLog.push(
          `${player.name} draws ${effect.count} Experience Card${effect.count === 1 ? '' : 's'}.`,
        )
        break

      case 'drawEventCard':
        drawEventCardInPlace(state, playerIndex, random, 'adventure')
        break

      case 'battle':
        summonCreatureToBattle(state, effect.target, playerIndex)
        state.turnPhase = 'combat'
        state.combatSubPhase = 'creatureRoll'
        state.pendingCreatureAttack = {
          creatureId: effect.target,
          playerIndex,
        }
        startedCombat = true
        state.gameLog.push(
          `${player.name} faces ${CREATURES[effect.target as CreatureId]?.name ?? effect.target} in battle.`,
        )
        break

      case 'loseItem':
        if (effect.itemType === 'vp') {
          player.victoryPoints = Math.max(0, player.victoryPoints - 1)
          state.gameLog.push(`${player.name} loses 1 VP`)
        } else {
          queueAdventureItemLoss(state, playerIndex, frame.number, [effect.itemType])
        }
        break

      case 'loseAmmo': {
        const { consumed, vpLost } = loseAmmoOrVP(player, effect.amount)
        state.gameLog.push(
          `${player.name} loses ${consumed} round${consumed === 1 ? '' : 's'} of ammo` +
            (vpLost > 0 ? ` and ${vpLost} VP (insufficient ammo)` : ''),
        )
        break
      }

      case 'exitAdventure':
        shouldExit = true
        break

      case 'moveBackward':
        player.adventureMoveRequirement = 'backward'
        state.gameLog.push(`${player.name} must move backward on the next Adventure move`)
        break

      case 'requireExperienceCard':
        player.adventureMoveRequirement = 'experienceCard'
        state.gameLog.push(`${player.name} must play an Experience Card on the next Adventure move`)
        break

      case 'chooseLoseItem':
        queueAdventureItemLoss(state, playerIndex, frame.number, effect.itemTypes)
        break

      case 'playExperienceCardOrReturnToCamp':
        state.pendingAdventureResolution = {
          kind: 'playExperienceOrReturnToCamp',
          adventureId: player.currentAdventure!,
          frameNumber: frame.number,
          playerIndex,
        }
        state.turnPhase = 'resolveAdventure'
        break

      case 'chooseForwardMove':
        state.pendingAdventureResolution = {
          kind: 'chooseForwardMove',
          adventureId: player.currentAdventure!,
          frameNumber: frame.number,
          playerIndex,
          options: effect.options,
        }
        state.turnPhase = 'resolveAdventure'
        break

      case 'loseAmmoOrExit':
        state.pendingAdventureResolution = {
          kind: 'loseAmmoOrExit',
          adventureId: player.currentAdventure!,
          frameNumber: frame.number,
          playerIndex,
        }
        state.turnPhase = 'resolveAdventure'
        break

      case 'drawTool':
        if (!drawToolFromPileInPlace(state, playerIndex)) {
          state.gameLog.push('The Tool pile is empty.')
        }
        break

      case 'loseTool': {
        const lost = removeToolOrEndSolitaire(state, playerIndex, effect.toolId)
        state.gameLog.push(
          lost.kind === 'tool'
            ? `${player.name} loses the ${lost.label}`
            : lost.kind === 'vp'
              ? `${player.name} has no ${TOOLS[effect.toolId as ToolId]?.name ?? effect.toolId} to lose and loses 1 VP`
              : `${player.name} has no ${TOOLS[effect.toolId as ToolId]?.name ?? effect.toolId} or VP to lose`,
        )
        break
      }

      case 'gainTool':
        for (let i = 0; i < effect.count; i++) player.tools.push(effect.toolId)
        state.gameLog.push(`${player.name} gains ${TOOLS[effect.toolId as ToolId]?.name ?? effect.toolId}${effect.count > 1 ? ` × ${effect.count}` : ''}.`)
        break

      case 'moveForward':
        forcedMovement += effect.frames
        state.gameLog.push(
          `${player.name} moves ahead ${effect.frames} adventure frames`,
        )
        break

      case 'loseRandomVP': {
        const vpLoss = rollSingleDie(random)
        player.victoryPoints = Math.max(0, player.victoryPoints - vpLoss)
        state.gameLog.push(`${player.name} rolls ${vpLoss} and loses ${vpLoss} VP`)
        break
      }

      case 'gainAlly':
        {
          const allyType = toAllyType(effect.ally)
          if (!allyType) {
            throw new Error(`Unknown adventure ally: ${effect.ally}`)
          }
          const group = allyType === 'indianAlly' ? 'Indians' : 'Apemen'
          if (grantAlly(player, allyType)) {
            state.gameLog.push(`${player.name} forms an alliance with the ${group}.`)
          } else if (player.blockedAllies.includes(allyType)) {
            state.gameLog.push(`${player.name} cannot renew the alliance with the ${group}.`)
          }
        }
        break

      case 'filming':
        if (isRepeatEscapeAttempt(player)) {
          state.gameLog.push(
            `${player.name} earns no filming VP during a repeated escape Adventure`,
          )
        } else if (player.tools.includes('camera')) {
          player.victoryPoints += effect.vpAmount
          state.gameLog.push(
            `${player.name} films the scene for ${effect.vpAmount} VP!`,
          )
        } else {
          state.gameLog.push(
            `${player.name} misses a filming opportunity (no camera)`,
          )
        }
        break

      case 'completeAdventure':
        shouldComplete = true
        break

      case 'conditionalTool':
        break

      default:
        console.warn(
          `Unknown adventure effect type: ${(effect as { type: string }).type}`,
        )
        break
    }
  }

  // Issue #56: an Event Card drawn on this frame can eject the player from the
  // adventure (sent to Camp, forced movement, exit, water requirement) without
  // touching turnPhase. That would leave us stuck in 'adventure' with no legal
  // action. If the adventure is gone, end the turn instead of dangling.
  if (state.turnPhase === 'adventure' && !player.currentAdventure) {
    state.turnPhase = 'endTurn'
    return {
      state,
      frame,
      exitedAdventure: true,
      startedCombat,
    }
  }

  if (state.pendingEventResolution) {
    return {
      state,
      frame,
      exitedAdventure: false,
      startedCombat,
    }
  }

  if (state.pendingAdventureResolution) {
    if (
      state.pendingAdventureResolution.kind === 'loseAdventureItem' &&
      (shouldExit || shouldComplete) &&
      !startedCombat
    ) {
      state.pendingAdventureResolution.resumePhase = 'adventureEnd'
    }
    return {
      state,
      frame,
      exitedAdventure: false,
      startedCombat,
    }
  }

  if (forcedMovement > 0 && !startedCombat) {
    return advanceAdventure(state, playerIndex, forcedMovement, random)
  }

  // Check for exit or completion — pause at the frame for player acknowledgement.
  // Issue #55: a "battle then complete/exit" frame must resolve the battle first.
  // The battle effect already set turnPhase='combat'; do not overwrite it. The
  // completion/exit is honoured after combat (see continueCombat in turnMachine).
  if ((shouldExit || shouldComplete) && !startedCombat) {
    state.turnPhase = 'adventureEnd'
    return {
      state,
      frame,
      exitedAdventure: false,
      startedCombat,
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
export function exitAdventure(
  state: GameState,
  playerIndex: number,
  reason: string,
): AdvanceAdventureResult {
  const player = state.players[playerIndex]
  const adventureId = player.currentAdventure

  exitCurrentAdventureInPlace(state, playerIndex)
  state.turnPhase = 'endTurn'

  // Defensively clear combat sub-state (#55).
  state.pendingCreatureAttack = null
  state.combatSubPhase = null
  state.combatCreatureDieRoll = null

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
 * - Draw one new Experience Card for a first-time completion
 * - Award no VP or completion card for a repeated escape attempt
 * - Add adventure to completedAdventures
 * - Clear adventure state
 */
export function completeAdventure(
  state: GameState,
  playerIndex: number,
  random: RandomSource = Math.random,
): GameState {
  const newState = structuredClone(state)
  const player = newState.players[playerIndex]
  const adventureId = player.currentAdventure

  if (!adventureId) {
    throw new Error('Player is not in an adventure')
  }

  const adventure = ADVENTURES[adventureId]
  const completedFrame = adventure.frames[player.currentAdventureFrame - 1]
  const isEscapeCompletion = Boolean(completedFrame?.isEscapeFrame) && isEscapeAdventure(adventureId)
  const hasEscapeItem = isEscapeCompletion && isEscapeAdventure(adventureId) &&
    ESCAPE_REQUIREMENTS[adventureId].itemIds.some((itemId) => player.escapeItems.includes(itemId))
  const escapedWithLife = Boolean(
    isEscapeCompletion &&
    newState.solitaire &&
    newState.volcanoActive &&
    player.victoryPoints < 25 &&
    hasEscapeItem,
  )
  const escaped = isEscapeCompletion && (
    canEscapeFromAdventure(player, adventureId) || escapedWithLife
  )

  const repeatedEscapeAttempt = isRepeatEscapeAttempt(player)

  // Return all Experience Cards to discard
  newState.experienceDiscard.push(...player.experienceCards)
  player.experienceCards = []

  // Repeated escape Adventures award neither VP nor another completion card
  // (rule 7.7). First-time completions still draw through the shared path (#65).
  if (!repeatedEscapeAttempt) {
    drawExperienceCardInPlace(newState, playerIndex, random)
  }

  // Record completion
  if (!player.completedAdventures.includes(adventureId)) {
    player.completedAdventures.push(adventureId)
  }

  // Clear adventure state
  player.currentAdventure = null
  player.currentAdventureFrame = 0
  player.adventureMoveRequirement = null
  newState.pendingAdventureResolution = null
  if (completedFrame?.returnToCampOnComplete) {
    player.pawnHexId = 'camp'
    player.pawnInCamp = true
  }
  newState.turnPhase = 'endTurn'

  // Defensively clear any combat sub-state so a resolved final-frame battle
  // cannot leak into later turns (#55).
  newState.pendingCreatureAttack = null
  newState.combatSubPhase = null
  newState.combatCreatureDieRoll = null

  newState.gameLog.push(
    repeatedEscapeAttempt
      ? `${player.name} finishes ${adventure.name} again for 0 VP.`
      : `${player.name} completes ${adventure.name}.`,
  )

  if (escaped) {
    newState.gameOver = true
    newState.winnerId = escapedWithLife ? null : player.id
    newState.gameOutcome = escapedWithLife ? 'solitaireEscapeTie' : 'victory'
    newState.gameLog.push(escapedWithLife
      ? `${player.name} escapes the eruption with ${player.victoryPoints} VP. The game ends in a tie.`
      : `${player.name} escapes the Lost World from ${adventure.name} with ${player.victoryPoints} VP!`)
  } else if (isEscapeCompletion) {
    const requirement = ESCAPE_REQUIREMENTS[adventureId]
    const missing: string[] = []
    if (player.victoryPoints < 25) missing.push('25 VP')
    if (!requirement.itemIds.some((itemId) => player.escapeItems.includes(itemId))) {
      missing.push('the matching escape item')
    }
    newState.gameLog.push(
      `${player.name} needs ${missing.join(' and ')} to escape from ${requirement.landmarkName}. Try again next turn.`,
    )
  }

  return newState
}
