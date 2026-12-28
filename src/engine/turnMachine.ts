/**
 * Turn state machine for Dinosaurs of the Lost World.
 *
 * advanceTurn is a pure function: given current GameState and a TurnAction,
 * it returns a new GameState. It never mutates the input.
 */

import { validDecision, type Decision } from './decision'
import type { GameState, TurnPhase } from './gameState'
import {
  completeAdventure,
  exitAdventure,
  getAvailableAdventureId,
  performAdventureMove,
  resolvePendingAdventure,
  startAdventure,
  type PendingAdventureResolutionAction,
} from './adventures'
import { ADVENTURES } from './adventureData'
import {
  drawEventCardInPlace,
  enforceExperienceHandLimit,
  EVENT_CARD_PLAY_PHASES,
  applyExperienceCardSpecialInPlace,
  getEventCard,
  getExperienceCard,
  playEventCard,
  playExperienceCard,
  resolvePendingEvent,
  settleIndianPrinceRescue,
  type PendingEventResolutionAction,
} from './cards'
import {
  abandonChaseItem,
  advanceChase as advanceChaseEngine,
  assertValidExpeditionWeapons,
  canDeclareExpeditionAttack,
  getExpeditionCombatLootOptions,
  revealCreatureStrength,
  resolveCombat as resolveCombatEngine,
  resolveExpeditionCombat as resolveExpeditionCombatEngine,
  takeExpeditionCombatLoot,
  type ExpeditionCombatLootChoice,
  type WeaponChoice,
} from './combat'
import { applyHazardReentry, revealTile } from './exploration'
import { exitCurrentAdventureInPlace } from './adventureExit'
import { getHex, isWaterHex } from './hexMap'
import { resolveTrackAction as resolveTrackSquare, type TrackActionChoice } from './trackActions'
import type { RandomSource } from './utils'
import { getInteractionPlayerIndex } from './interaction'
import { calculateTrackMovement } from './movement'
import type { ChaseDropChoice, ExperienceSpecialPlay } from './combatTypes'
import { getSquare } from './board'
import {
  getEffectivePlateauMovementAllowance,
  getLostDestinations,
  getValidHexMoves,
} from './hexMovement'
import { removeToolOrEndSolitaire } from './losses'
import { getToolLotAt, getToolMarkerName, type ToolId } from './tools'
import {
  applyTradeInPlace,
  canProposeTrade,
  describeTrade,
  validateTradeOffer,
  type TradeOffer,
} from './trading'
import {
  applySolitaireCreatureMovement,
  checkSolitaireDefeat,
  checkVolcanoDestruction,
  getForcedCreatureChoice,
} from './solitaire'

// --- TurnAction discriminated union ---

export type TurnAction =
  | { type: 'commitDecision'; decision: Decision }
  | { type: 'rollDice'; diceRoll: [number, number]; experienceSpecial?: ExperienceSpecialPlay }
  | {
    type: 'moveOnTrack'
    targetSquare: number
    solitaireCreatureChoice?: 'indians' | 'apemen'
  }
  | { type: 'resolveTrackAction'; choice?: TrackActionChoice }
  | { type: 'moveOnPlateau'; targetHex: string }
  | { type: 'skipToAdventure' }
  | { type: 'rollAdventureDie'; dieRoll: number }
  | { type: 'useAdventureExperienceCard'; cardId: string }
  | { type: 'resolveAdventureChoice'; action: PendingAdventureResolutionAction }
  | { type: 'revealCreatureStrength'; dieRoll: number }
  | {
    type: 'resolveCombat'
    weaponChoices: WeaponChoice[]
    expeditionDieRolls: number[]
    experienceSpecial?: ExperienceSpecialPlay
  }
  | {
    type: 'advanceChase'
    expeditionDieRoll: number
    creatureDieRoll: number
    experienceSpecial?: ExperienceSpecialPlay
  }
  | { type: 'continueCombat' }
  | { type: 'abandonChaseItem'; choice: ChaseDropChoice }
  /** The Tool (named by its lot's index) given up to a Hazard. */
  | { type: 'chooseToolLoss'; toolIndex: number }
  | { type: 'declareExpeditionAttack'; defenderIndex: number }
  | { type: 'selectExpeditionAttackerWeapons'; weaponChoices: WeaponChoice[] }
  | {
    type: 'resolveExpeditionCombat'
    defenderWeapons: WeaponChoice[]
    attackerDice: number[]
    defenderDice: number[]
    attackerExperienceSpecial?: ExperienceSpecialPlay
    defenderExperienceSpecial?: ExperienceSpecialPlay
  }
  | { type: 'chooseExpeditionCombatLoot'; choice: ExpeditionCombatLootChoice }
  | { type: 'continueExpeditionCombat' }
  | { type: 'proposeTrade'; offer: TradeOffer }
  | { type: 'respondToTrade'; accept: boolean; experienceCardIds?: string[] }
  | { type: 'cancelTrade' }
  | { type: 'resolveEvent'; action: PendingEventResolutionAction }
  | { type: 'playEventCard'; cardId: string; playerIndex?: number }
  | { type: 'endAdventure' }
  | { type: 'endTurn' }

// --- Phase validation ---

/** Map from action type to the phase(s) it is valid in. */
const VALID_PHASES: Record<TurnAction['type'], TurnPhase[]> = {
  commitDecision: ['rollDice', 'resolveTrackAction', 'resolveEvent', 'combat', 'chase'],
  rollDice: ['rollDice'],
  moveOnTrack: ['moveOnTrack'],
  resolveTrackAction: ['resolveTrackAction'],
  moveOnPlateau: ['moveOnPlateau'],
  skipToAdventure: ['rollDice'],
  rollAdventureDie: ['adventure'],
  useAdventureExperienceCard: ['adventure'],
  resolveAdventureChoice: ['resolveAdventure'],
  revealCreatureStrength: ['combat'],
  resolveCombat: ['combat'],
  advanceChase: ['chase'],
  abandonChaseItem: ['chase'],
  chooseToolLoss: ['endTurn'],
  continueCombat: ['combat'],
  declareExpeditionAttack: ['endTurn'],
  selectExpeditionAttackerWeapons: ['combat'],
  resolveExpeditionCombat: ['combat'],
  chooseExpeditionCombatLoot: ['combat'],
  continueExpeditionCombat: ['combat'],
  proposeTrade: ['endTurn'],
  respondToTrade: ['endTurn'],
  cancelTrade: ['endTurn'],
  resolveEvent: ['resolveEvent'],
  playEventCard: [...EVENT_CARD_PLAY_PHASES],
  endAdventure: ['adventureEnd'],
  endTurn: ['endTurn'],
}

function validateAction(phase: TurnPhase, action: TurnAction): void {
  const allowed = VALID_PHASES[action.type]
  if (!allowed || !allowed.includes(phase)) {
    throw new Error(
      `Invalid action "${action.type}" during phase "${phase}". ` +
      `Expected one of: ${allowed?.join(', ') ?? 'none'}.`,
    )
  }
}

function isSevenOrDoubles(dice: readonly number[]): boolean {
  for (let first = 0; first < dice.length; first++) {
    for (let second = first + 1; second < dice.length; second++) {
      if (dice[first] === dice[second] || dice[first] + dice[second] === 7) {
        return true
      }
    }
  }
  return false
}

function releaseCapturedPlayers(state: GameState, reason: string): void {
  for (const capturedPlayer of state.players) {
    if (!capturedPlayer.capturedByApemen) continue
    capturedPlayer.capturedByApemen = false
    state.gameLog.push(`${capturedPlayer.name} escapes the Apemen after ${reason}.`)
  }
}

/** Dice come from the caller; the engine still refuses faces a die can't show. */
function assertDieFace(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 1 || value > 6) {
    throw new Error(`${label} must be a whole number from 1 to 6, got ${value}`)
  }
}

// Only the player’s remaining choice (e.g. which die to reroll) can change.
function applyDecision(d: Decision, action: TurnAction): Exclude<TurnAction, { type: 'commitDecision' }> {
  switch (d.kind) {
    case 'movement':
      if (action.type === 'rollDice') return { ...action, diceRoll: d.dice }
      break
    case 'tree':
      if (action.type === 'resolveTrackAction') return { type: 'resolveTrackAction' }
      break
    case 'sites':
      if (action.type === 'resolveEvent') {
        return { type: 'resolveEvent', action: { type: 'resolvePeekUnexploredSites', hexIds: d.hexIds } }
      }
      break
    case 'battle':
      if (action.type === 'resolveCombat') {
        return { ...action, weaponChoices: d.weapons, expeditionDieRolls: d.dice }
      }
      break
    case 'duel':
      if (action.type === 'resolveExpeditionCombat') {
        return { ...action, defenderWeapons: d.weapons, attackerDice: d.attackerDice, defenderDice: d.defenderDice }
      }
      break
    case 'chase':
      if (action.type === 'advanceChase') {
        return { ...action, expeditionDieRoll: d.expeditionDieRoll, creatureDieRoll: d.creatureDieRoll }
      }
  }
  throw new Error('Finish the current choice first.')
}

// --- Core turn advancement ---

export function advanceTurn(
  state: GameState,
  action: TurnAction,
  random: RandomSource = Math.random,
): GameState {
  if (state.gameOver) {
    throw new Error('Cannot advance a game that is already over.')
  }
  if (action.type === 'commitDecision') {
    validateAction(state.turnPhase, action)
    if (state.pendingDecision || !validDecision(state, action.decision)) {
      throw new Error('Cannot replace a revealed choice or roll.')
    }
    return { ...state, pendingDecision: structuredClone(action.decision), cardNotification: null }
  }
  if (state.pendingDecision) action = applyDecision(state.pendingDecision, action)
  if (state.pendingEventResolution && action.type !== 'resolveEvent') {
    throw new Error('The pending Event Card must be resolved before taking another action.')
  }
  if (state.pendingToolLoss && action.type !== 'chooseToolLoss') {
    throw new Error('Choose the Tool to lose before taking another action.')
  }
  if (state.pendingAdventureResolution && action.type !== 'resolveAdventureChoice') {
    throw new Error('The pending Adventure choice must be resolved before taking another action.')
  }
  if (state.pendingTrade && action.type !== 'respondToTrade' && action.type !== 'cancelTrade') {
    throw new Error('The open trade offer must be answered or withdrawn first.')
  }
  validateAction(state.turnPhase, action)

  const actingPlayer = state.players[state.currentPlayerIndex]
  if (
    actingPlayer.capturedByApemen &&
    state.turnPhase === 'rollDice' &&
    action.type !== 'rollDice'
  ) {
    throw new Error('A captured expedition must roll the movement dice to attempt escape')
  }

  const next = structuredClone(state)
  delete next.pendingDecision
  // Notifications describe only draws performed by this action. Clearing the
  // previous one prevents unrelated later actions from replaying its banner.
  next.cardNotification = null
  const player = next.players[next.currentPlayerIndex]

  switch (action.type) {
    case 'rollDice': {
      if (!Array.isArray(action.diceRoll) || action.diceRoll.length !== 2) {
        throw new Error('The Movement Track roll is two dice')
      }
      action.diceRoll.forEach((die) => assertDieFace(die, 'A movement die'))
      const { rolls: movementRoll } = applyExperienceCardSpecialInPlace(
        next,
        next.currentPlayerIndex,
        action.experienceSpecial,
        'movement',
        action.diceRoll,
      )
      const movementDice = movementRoll as [number, number]
      next.currentDiceRoll = movementDice
      next.gameLog.push(
        `${player.name} rolls ${movementDice[0]} + ${movementDice[1]} = ${movementDice[0] + movementDice[1]}.`,
      )
      if (
        next.solitaire &&
        checkVolcanoDestruction(next, movementDice[0] + movementDice[1])
      ) {
        next.gameOver = true
        next.winnerId = null
        next.gameOutcome = 'solitaireVolcanoDefeat'
        next.gameLog.push('The volcano erupts and destroys the Lost World plateau.')
        return next
      }
      const escaped = isSevenOrDoubles(movementDice)
      if (escaped) {
        releaseCapturedPlayers(next, 'a movement roll of 7 or doubles')
      }
      next.turnPhase = player.capturedByApemen ? 'endTurn' : 'moveOnTrack'
      if (player.capturedByApemen) {
        next.gameLog.push(`${player.name} remains captured and may take no other action this turn.`)
      }
      break
    }

    case 'moveOnTrack': {
      if (!state.currentDiceRoll) {
        throw new Error('Cannot move on the track without a dice roll')
      }
      const diceSum = state.currentDiceRoll[0] + state.currentDiceRoll[1]
      const movement = calculateTrackMovement(state, state.currentPlayerIndex, diceSum)
      if (action.targetSquare !== movement.destination) {
        throw new Error(
          `Invalid track destination ${action.targetSquare}; expected ${movement.destination}`,
        )
      }
      player.movementTrackPosition = movement.destination
      player.movementTrackDirection = movement.direction
      player.cornersUnlocked.push(...movement.passedCorners)

      if (next.solitaire) {
        const chartResultNeedsChoice = diceSum === 10 && getForcedCreatureChoice(next) === null
        if (chartResultNeedsChoice && !action.solitaireCreatureChoice) {
          throw new Error('Choose whether the Indians or Apemen move for a solitaire roll of 10')
        }
        if (
          action.solitaireCreatureChoice !== undefined &&
          action.solitaireCreatureChoice !== 'indians' &&
          action.solitaireCreatureChoice !== 'apemen'
        ) {
          throw new Error('A solitaire roll of 10 moves the Indians or the Apemen')
        }
        const afterCreatureMovement = applySolitaireCreatureMovement(
          next,
          diceSum,
          getSquare(movement.destination).type === 'moveCreature',
          undefined,
          undefined,
          action.solitaireCreatureChoice,
          random,
        )
        if (afterCreatureMovement.turnPhase !== 'combat') {
          afterCreatureMovement.turnPhase = 'resolveTrackAction'
        }
        return afterCreatureMovement
      }

      next.turnPhase = 'resolveTrackAction'
      break
    }

    case 'resolveTrackAction': {
      return resolveTrackSquare(next, action.choice, random)
    }

    case 'moveOnPlateau': {
      // The same hexes the board highlights: within the square's movement
      // allowance by a legal path (§5.1, §5.4), including staying put.
      const reachable = getValidHexMoves(
        state,
        state.currentPlayerIndex,
        getEffectivePlateauMovementAllowance(
          state,
          state.currentPlayerIndex,
          getSquare(player.movementTrackPosition).movementAllowance,
        ),
      )
      if (!reachable.includes(action.targetHex)) {
        throw new Error(`${player.name} cannot reach ${action.targetHex} this turn`)
      }
      // Staying put is not entering: a revealed Hazard only strikes an
      // expedition that enters its hex (§6.12).
      const stayedPut = action.targetHex === player.pawnHexId
      player.pawnHexId = action.targetHex
      player.pawnInCamp = action.targetHex === 'camp'
      player.protectedFromAttacksIn = player.protectedFromAttacksIn.filter(
        (hexId) => hexId === action.targetHex,
      )
      const afterArrival = resolvePlateauArrival(next, action.targetHex, random, next.currentPlayerIndex, stayedPut)
      if (!afterArrival.pendingEventResolution) {
        afterArrival.turnPhase = 'endTurn'
      }
      return afterArrival
    }

    case 'skipToAdventure': {
      const adventureId = getAvailableAdventureId(state, next.currentPlayerIndex)
      if (!adventureId) {
        throw new Error(
          `Cannot skip to adventure: pawn is on "${player.pawnHexId}" which is not a landmark with an adventure.`,
        )
      }
      return startAdventure(next, next.currentPlayerIndex, adventureId, random)
    }

    case 'rollAdventureDie': {
      if (action.dieRoll < 1 || action.dieRoll > 6) {
        throw new Error(`Adventure die roll must be between 1 and 6, got ${action.dieRoll}`)
      }
      const result = performAdventureMove(
        next,
        next.currentPlayerIndex,
        action.dieRoll,
        'die',
        random,
      )
      result.state.gameLog.push(
        `${player.name} rolls ${action.dieRoll} on the adventure die.`,
      )
      return result.state
    }

    case 'useAdventureExperienceCard': {
      const movement = getExperienceCard(action.cardId).movementValue
      const stateAfterCard = playExperienceCard(
        next,
        next.currentPlayerIndex,
        action.cardId,
        'movement',
      )
      const result = performAdventureMove(
        stateAfterCard,
        next.currentPlayerIndex,
        movement,
        'experienceCard',
        random,
      )
      return result.state
    }

    case 'resolveAdventureChoice':
      return resolvePendingAdventure(next, action.action, random)

    case 'resolveCombat': {
      const attack = next.pendingCreatureAttack
      if (!attack) throw new Error('No pending creature attack')
      // A second Fight (e.g. a double-click) must not re-roll a resolved battle,
      // and the creature's strength roll has to come first.
      if (next.combatSubPhase !== 'weaponSelect' || next.combatCreatureDieRoll === null) {
        throw new Error('Creature combat is not awaiting weapons')
      }
      const combatState = structuredClone(next)
      const expeditionSpecial = applyExperienceCardSpecialInPlace(
        combatState,
        attack.playerIndex,
        action.experienceSpecial,
        'battle',
        action.expeditionDieRolls,
      )
      const result = resolveCombatEngine(
        combatState,
        attack.creatureId,
        attack.playerIndex,
        action.weaponChoices,
        next.combatCreatureDieRoll,
        expeditionSpecial.rolls,
        expeditionSpecial.bonus,
      )
      const afterCombat = result.state
      if (isSevenOrDoubles(expeditionSpecial.rolls)) {
        releaseCapturedPlayers(afterCombat, 'a battle roll of 7 or doubles')
      }
      afterCombat.combatSubPhase = 'result'
      afterCombat.lastCombatResult = {
        outcome: result.outcome,
        creatureStrength: result.creatureStrength,
        expeditionStrength: result.expeditionStrength,
      }
      // Stay in combat phase to show result (even if chase was initialized)
      afterCombat.turnPhase = 'combat'
      // Preserve pendingCreatureAttack so we know the creature for result display
      afterCombat.pendingCreatureAttack = attack
      return afterCombat
    }

    case 'revealCreatureStrength': {
      const afterReveal = revealCreatureStrength(next, action.dieRoll)
      const attackedPlayer = afterReveal.pendingCreatureAttack
        ? afterReveal.players[afterReveal.pendingCreatureAttack.playerIndex]
        : null
      if (attackedPlayer?.capturedByApemen) {
        attackedPlayer.capturedByApemen = false
        afterReveal.gameLog.push(
          `${attackedPlayer.name} escapes the Apemen when a creature attacks.`,
        )
      }
      return afterReveal
    }

    case 'continueCombat': {
      // Player has seen the combat result, now transition appropriately
      if (
        !next.pendingCreatureAttack ||
        next.combatSubPhase !== 'result' ||
        next.pendingExpeditionCombat
      ) {
        throw new Error('Creature combat result is not ready')
      }
      const fightingPlayerIndex = next.pendingCreatureAttack?.playerIndex ?? next.currentPlayerIndex
      const fightingPlayer = next.players[fightingPlayerIndex]
      if (next.lastCombatResult?.outcome === 'lose') {
        // Rule 8.41: a lost battle sends the Expedition to the Chase Track. If it
        // was in an Adventure, the exit (and Experience-card return) happens when
        // the chase ends, not now (rule 14.3) — handled in endChase (#51).
        // Chase was already initialized by resolveCombat engine.
        next.turnPhase = 'chase'
      } else if (next.combatResumePhase) {
        next.turnPhase = next.combatResumePhase
      } else if (fightingPlayer.currentAdventure) {
        // Win or draw during an adventure. If the battle was on a completion or
        // exit frame, pause for acknowledgement so endAdventure can finish it
        // (#55); otherwise continue the adventure.
        const adventure = ADVENTURES[fightingPlayer.currentAdventure]
        const frame = adventure?.frames[fightingPlayer.currentAdventureFrame - 1]
        next.turnPhase = frame?.isComplete || frame?.isExit ? 'adventureEnd' : 'adventure'
      } else {
        // Win or draw outside an adventure — end the turn.
        next.turnPhase = 'endTurn'
      }
      if (next.pendingCreatureAttack.rescueCardId) {
        settleIndianPrinceRescue(next, fightingPlayerIndex, next.lastCombatResult?.outcome === 'win')
      }
      next.combatSubPhase = null
      // After a loss the chase decides where play resumes (see endChase).
      if (next.lastCombatResult?.outcome !== 'lose') next.combatResumePhase = null
      next.combatCreatureDieRoll = null
      next.lastCombatResult = null
      next.pendingCreatureAttack = null
      return next
    }

    case 'declareExpeditionAttack': {
      const attackerIndex = next.currentPlayerIndex
      if (!canDeclareExpeditionAttack(next, attackerIndex, action.defenderIndex)) {
        throw new Error('Expedition combat requires a rival expedition in the same non-Camp hex')
      }
      next.pendingExpeditionCombat = {
        attackerIndex,
        defenderIndex: action.defenderIndex,
        subPhase: 'attackerWeapons',
        attackerWeapons: [],
        result: null,
      }
      next.hasDeclaredAttackThisTurn = true
      next.turnPhase = 'combat'
      next.gameLog.push(
        `${next.players[attackerIndex].name} attacks ${next.players[action.defenderIndex].name}.`,
      )
      return next
    }

    case 'selectExpeditionAttackerWeapons': {
      const combat = next.pendingExpeditionCombat
      if (!combat || combat.subPhase !== 'attackerWeapons') {
        throw new Error('Expedition combat is not awaiting attacker weapons')
      }
      assertValidExpeditionWeapons(
        next.players[combat.attackerIndex],
        action.weaponChoices,
      )
      combat.attackerWeapons = structuredClone(action.weaponChoices)
      combat.subPhase = 'defenderWeapons'
      next.gameLog.push(`${next.players[combat.attackerIndex].name} announces weapons.`)
      return next
    }

    case 'resolveExpeditionCombat': {
      const combat = next.pendingExpeditionCombat
      if (!combat || combat.subPhase !== 'defenderWeapons') {
        throw new Error('Expedition combat is not awaiting defender weapons')
      }
      const combatState = structuredClone(next)
      const attackerSpecial = applyExperienceCardSpecialInPlace(
        combatState,
        combat.attackerIndex,
        action.attackerExperienceSpecial,
        'battle',
        action.attackerDice,
      )
      const defenderSpecial = applyExperienceCardSpecialInPlace(
        combatState,
        combat.defenderIndex,
        action.defenderExperienceSpecial,
        'battle',
        action.defenderDice,
      )
      const resolution = resolveExpeditionCombatEngine(
        combatState,
        combat.attackerIndex,
        combat.defenderIndex,
        combat.attackerWeapons,
        action.defenderWeapons,
        attackerSpecial.rolls,
        defenderSpecial.rolls,
        attackerSpecial.bonus,
        defenderSpecial.bonus,
      )
      const resolvedState = resolution.state
      if (
        isSevenOrDoubles(attackerSpecial.rolls) ||
        isSevenOrDoubles(defenderSpecial.rolls)
      ) {
        releaseCapturedPlayers(resolvedState, 'a battle roll of 7 or doubles')
      }
      const pending = resolvedState.pendingExpeditionCombat!
      const winnerIndex = resolution.outcome === 'attackerWins'
        ? combat.attackerIndex
        : resolution.outcome === 'defenderWins'
          ? combat.defenderIndex
          : null
      const loserIndex = resolution.outcome === 'attackerWins'
        ? combat.defenderIndex
        : resolution.outcome === 'defenderWins'
          ? combat.attackerIndex
          : null
      pending.result = {
        outcome: resolution.outcome,
        attackerStrength: resolution.attackerStrength,
        defenderStrength: resolution.defenderStrength,
        winnerIndex,
        loserIndex,
      }
      pending.subPhase = loserIndex !== null &&
        getExpeditionCombatLootOptions(resolvedState, loserIndex).length > 0
        ? 'loot'
        : 'result'
      resolvedState.gameLog.push(
        resolution.outcome === 'draw'
          ? 'The expedition battle ends in a draw.'
          : `${resolvedState.players[winnerIndex!].name} wins the expedition battle.`,
      )
      return resolvedState
    }

    case 'chooseExpeditionCombatLoot': {
      const combat = next.pendingExpeditionCombat
      const winnerIndex = combat?.result?.winnerIndex
      const loserIndex = combat?.result?.loserIndex
      if (
        !combat ||
        combat.subPhase !== 'loot' ||
        winnerIndex == null ||
        loserIndex == null
      ) {
        throw new Error('Expedition combat is not awaiting loot selection')
      }
      const looted = takeExpeditionCombatLoot(
        next,
        winnerIndex,
        loserIndex,
        action.choice,
        random,
      )
      // §14.4: a sixth card goes back straight away.
      enforceExperienceHandLimit(looted, looted.players[winnerIndex])
      looted.pendingExpeditionCombat!.subPhase = 'result'
      const taken = action.choice.type === 'experienceCard'
        ? 'an Experience Card'
        : action.choice.type === 'nonWeaponTool'
          ? `the ${getToolMarkerName(action.choice.itemId as ToolId)}`
          : getEventCard(action.choice.itemId).name
      looted.gameLog.push(`${looted.players[winnerIndex].name} takes ${taken}.`)
      return looted
    }

    case 'continueExpeditionCombat': {
      if (!next.pendingExpeditionCombat || next.pendingExpeditionCombat.subPhase !== 'result') {
        throw new Error('Expedition combat result is not ready')
      }
      const loserIndex = next.pendingExpeditionCombat.result?.loserIndex
      if (loserIndex != null) {
        exitCurrentAdventureInPlace(next, loserIndex)
      }
      next.pendingExpeditionCombat = null
      next.turnPhase = 'endTurn'
      return next
    }

    case 'proposeTrade': {
      if (!canProposeTrade(next)) {
        throw new Error(next.hasDeclaredAttackThisTurn
          ? 'Trading closes once an attack is declared.'
          : 'Trading is not available right now.')
      }
      const { partnerIndex, give, request } = action.offer
      const error = validateTradeOffer(next, next.currentPlayerIndex, action.offer)
      if (error) throw new Error(error)
      next.pendingTrade = structuredClone({
        proposerIndex: next.currentPlayerIndex,
        partnerIndex,
        give,
        request,
      })
      next.gameLog.push(
        `${player.name} offers a trade to ${next.players[partnerIndex].name}: ` +
        `${describeTrade(next, next.pendingTrade)}.`,
      )
      return next
    }

    case 'respondToTrade': {
      const trade = next.pendingTrade
      if (!trade) throw new Error('There is no trade offer to answer.')
      if (action.accept) {
        applyTradeInPlace(next, trade, action.experienceCardIds ?? [])
      }
      next.pendingTrade = null
      next.gameLog.push(
        `${next.players[trade.partnerIndex].name} ${action.accept ? 'accepts' : 'declines'} the trade.`,
      )
      return next
    }

    case 'cancelTrade': {
      if (!next.pendingTrade) throw new Error('There is no trade offer to withdraw.')
      next.pendingTrade = null
      next.gameLog.push(`${player.name} withdraws the trade offer.`)
      return next
    }

    case 'resolveEvent': {
      const resolution = next.pendingEventResolution
      if (resolution?.kind === 'chooseAdventureMove') {
        if (action.action.type !== 'resolveChooseAdventureMove') {
          throw new Error(`Action ${action.action.type} does not match pending event ${resolution.cardId}`)
        }
        if (
          !Number.isInteger(action.action.frames) ||
          action.action.frames < 1 ||
          action.action.frames > resolution.maxFrames
        ) {
          throw new Error(`Adventure movement must be from 1 to ${resolution.maxFrames} frames`)
        }
        const resumed = structuredClone(next)
        resumed.pendingEventResolution = null
        resumed.pendingEventResumePhase = null
        resumed.turnPhase = 'adventure'
        resumed.gameLog.push(
          `${resumed.players[resolution.playerIndex].name} uses Expert Geologist to move ${action.action.frames} adventure frames.`,
        )
        return performAdventureMove(
          resumed,
          resolution.playerIndex,
          action.action.frames,
          'eventCard',
          random,
        ).state
      }
      if (resolution?.kind === 'forcedExpeditionMovement') {
        return resolveLostMovement(next, action.action, random)
      }
      return resolvePendingEvent(next, action.action, random)
    }

    case 'playEventCard': {
      const playerIndex = action.playerIndex ?? next.currentPlayerIndex
      if (getInteractionPlayerIndex(next) !== playerIndex) {
        throw new Error('Only the current interaction player may play an Event Card')
      }
      return playEventCard(next, playerIndex, action.cardId)
    }

    case 'advanceChase': {
      assertDieFace(action.expeditionDieRoll, 'The expedition\'s chase die')
      assertDieFace(action.creatureDieRoll, 'The creature\'s chase die')
      const chaseState = structuredClone(next)
      const fleeingPlayerIndex = chaseState.chaseState?.fleeingPlayerId
      if (fleeingPlayerIndex == null) {
        throw new Error('No active chase')
      }
      const expeditionSpecial = applyExperienceCardSpecialInPlace(
        chaseState,
        fleeingPlayerIndex,
        action.experienceSpecial,
        'chase',
        [action.expeditionDieRoll],
      )
      const afterChase = advanceChaseEngine(
        chaseState,
        expeditionSpecial.rolls[0] + expeditionSpecial.bonus,
        action.creatureDieRoll,
      )
      afterChase.gameLog.push(
        `Expedition rolls ${expeditionSpecial.rolls[0]}${expeditionSpecial.bonus > 0 ? ` + ${expeditionSpecial.bonus}` : ''}, creature rolls ${action.creatureDieRoll}.`,
      )
      return afterChase
    }

    case 'abandonChaseItem':
      return abandonChaseItem(next, action.choice)

    case 'chooseToolLoss': {
      const pending = next.pendingToolLoss
      if (!pending) throw new Error('No Tool loss is pending')
      const loser = next.players[pending.playerIndex]
      if (getToolLotAt(loser.tools, action.toolIndex)?.anchorIndex !== action.toolIndex) {
        throw new Error('Choose one of your Tools to lose')
      }
      const lost = removeToolOrEndSolitaire(next, pending.playerIndex, undefined, action.toolIndex)
      next.pendingToolLoss = null
      if (lost.kind === 'tool') next.gameLog.push(`${loser.name} loses the ${lost.label} to the ${pending.source}.`)
      return next
    }

    case 'endAdventure': {
      const adventureId = player.currentAdventure
      if (!adventureId) {
        throw new Error('Player is not in an adventure')
      }
      const adventure = ADVENTURES[adventureId]
      const frame = adventure.frames[player.currentAdventureFrame - 1]
      if (frame?.isComplete) {
        return completeAdventure(next, next.currentPlayerIndex, random)
      }
      return exitAdventure(next, next.currentPlayerIndex, 'Adventure ended').state
    }


    case 'endTurn': {
      // A pending bonus turn is the next turn lost to a hazard (§16.4).
      if (next.extraTurn > 0 && player.lostTurn) {
        next.extraTurn -= 1
        player.lostTurn = false
        next.gameLog.push(`${player.name} skips their extra turn.`)
      }
      if (next.extraTurn > 0) {
        next.extraTurn -= 1
        next.hasDeclaredAttackThisTurn = false
        next.currentDiceRoll = null
        next.turnPhase = 'rollDice'
        break
      }
      advanceToNextPlayer(next)
      if (next.solitaire && checkSolitaireDefeat(next)) {
        next.gameOver = true
        next.winnerId = null
        next.gameOutcome = 'solitaireTurnLimitDefeat'
        next.gameLog.push(
          `${next.maxTurns} turns have elapsed. The expedition is lost with the plateau.`,
        )
      }
      break
    }
  }

  return next
}

/**
 * evt_30 Lost!: move the expedition to a hex the rolled distance away, as the
 * player on its right chooses, exiting any Adventure; it arrives as if it had
 * moved there (tile reveal, hazard, Watering Place). Its own plateau move is
 * forfeited, so the turn then ends.
 */
function resolveLostMovement(
  state: GameState,
  action: PendingEventResolutionAction,
  random: RandomSource,
): GameState {
  const resolution = state.pendingEventResolution
  if (resolution?.kind !== 'forcedExpeditionMovement') throw new Error('No Lost! move is pending')
  if (action.type !== 'resolveForcedExpeditionMovement') {
    throw new Error(`Action ${action.type} does not match pending event ${resolution.cardId}`)
  }
  const destinations = getLostDestinations(state)
  if (!destinations.includes(action.targetHex)) {
    throw new Error(`The lost expedition must be moved ${resolution.distance} hexes`)
  }

  const next = structuredClone(state)
  const player = next.players[resolution.playerIndex]
  next.pendingEventResolution = null
  next.pendingEventResumePhase = null
  exitCurrentAdventureInPlace(next, resolution.playerIndex)
  player.pawnHexId = action.targetHex
  player.pawnInCamp = action.targetHex === 'camp'
  player.protectedFromAttacksIn = player.protectedFromAttacksIn.filter(
    (hexId) => hexId === action.targetHex,
  )
  next.turnPhase = 'endTurn'
  next.gameLog.push(`${player.name}'s lost expedition is moved ${resolution.distance} ${resolution.distance === 1 ? 'hex' : 'hexes'}.`)
  const arrived = resolvePlateauArrival(next, action.targetHex, random, resolution.playerIndex)
  if (!arrived.pendingEventResolution) arrived.turnPhase = 'endTurn'
  return arrived
}

function resolvePlateauArrival(
  state: GameState,
  targetHex: string,
  random: RandomSource,
  playerIndex = state.currentPlayerIndex,
  stayedPut = false,
): GameState {
  const player = state.players[playerIndex]
  if (isWaterHex(targetHex)) {
    player.mustEndTurnInWater = false
  }

  if (state.unexploredTileAssignments[targetHex] && !state.revealedHexes[targetHex]) {
    return revealTile(state, targetHex)
  }

  if (!stayedPut && state.revealedHexes[targetHex]?.startsWith('hazard')) {
    return applyHazardReentry(state, targetHex)
  }

  // Rule 15.1 (#68): a player must draw an Event Card whenever he ends his turn
  // at the Watering Place Landmark.
  if (getHex(targetHex)?.landmarkId === 'wateringPlace') {
    drawEventCardInPlace(state, playerIndex, random, 'endTurn')
  }

  return state
}

// --- End turn: advance to next player ---

function advanceToNextPlayer(state: GameState): void {
  const playerCount = state.players.length
  let index = state.currentPlayerIndex
  let turnsAdvanced = 0

  // Advance at least one player. Keep skipping (and clearing) players who have a
  // lost turn until we land on one who plays. A single `if` (the old bug, #54)
  // only skipped one player, so two consecutive flagged players broke both the
  // skip and the flag. Counting every wrap past index 0 also makes turnNumber
  // advance in a solitaire game, where next === current (0 < 0 was always false).
  let landed = false
  while (!landed) {
    const prev = index
    index = (index + 1) % playerCount
    if (index <= prev) turnsAdvanced++ // wrapped past the last player (or solo)
    if (state.players[index].lostTurn) {
      state.players[index].lostTurn = false
      state.gameLog.push(`${state.players[index].name} skips this turn.`)
    } else {
      landed = true
    }
  }

  state.turnNumber += turnsAdvanced
  state.currentPlayerIndex = index
  state.currentDiceRoll = null
  state.hasDeclaredAttackThisTurn = false
  state.turnPhase = 'rollDice'
}
