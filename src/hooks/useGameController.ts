/**
 * Game controller hook — manages game state and dispatches actions.
 */

import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import { createInitialGameState, type GameState, type GameSetupOptions } from '../engine/gameState'
import { advanceTurn, type TurnAction } from '../engine/turnMachine'
import { rollDice as rollDiceEngine } from '../engine/dice'
import { getValidTrackMoves } from '../engine/movement'
import {
  getEffectivePlateauMovementAllowance,
  getValidHexMoves,
  getHexesWithUnexploredTiles,
  getLostDestinations,
} from '../engine/hexMovement'
import { getSquare } from '../engine/board'
import { getInteractionPlayerIndex } from '../engine/interaction'
import { autoSave, saveToSlot, hasSaveData } from '../engine/saveLoad'
import { getTileById } from '../engine/tiles'
import {
  getChaseEndReason,
  getExpeditionCombatDiceCount,
  type WeaponChoice,
} from '../engine/combat'
import { rollSingleDie } from '../engine/dice'
import { getExperienceCard } from '../engine/cards'
import type { ExperienceSpecialIntent, ExperienceSpecialPlay } from '../engine/combatTypes'
import {
  chooseAIAction,
  chooseFallbackAIAction,
  getAIActionRejection,
  isInteractionPlayerAI,
  RandomAI,
  type AIDecision,
} from '../ai/aiPlayer'

export const AI_ACTION_DELAY_MS = 400

export type { WeaponChoice } from '../engine/combat'

export interface RevealEvent {
  id: number
  title: string
  description: string
  eyebrow?: string
  variant?: 'discovery' | 'event-bad' | 'event-good' | 'card'
  imageUrl?: string
}

export interface ChaseResult {
  reason: 'dinosaurEncounter' | 'camp'
  creatureId: string
}

export interface GameController {
  gameState: GameState | null
  startGame: (options: GameSetupOptions) => void
  /** Apply one engine action; `logLines` are appended to the journal on success. */
  dispatch: (action: TurnAction, logLines?: string[]) => void
  rollDice: (
    experienceSpecial?: ExperienceSpecialIntent,
    preparedRoll?: [number, number],
  ) => void
  rollAdventureDie: () => void
  rollCombatCreatureDie: () => void
  fightCombat: (
    weaponChoices: WeaponChoice[],
    experienceSpecial?: ExperienceSpecialIntent,
    preparedRolls?: number[],
  ) => void
  fightExpeditionCombat: (
    defenderWeapons: WeaponChoice[],
    attackerExperienceSpecial?: ExperienceSpecialIntent,
    defenderExperienceSpecial?: ExperienceSpecialIntent,
    preparedRolls?: { attackerDice: number[]; defenderDice: number[] },
  ) => void
  continueCombat: () => void
  rollChaseDice: (
    experienceSpecial?: ExperienceSpecialIntent,
    preparedRolls?: { expeditionDieRoll: number; creatureDieRoll: number },
  ) => void
  autoResolveChase: () => void
  dismissChaseResult: () => void
  loadGame: (state: GameState) => void
  /** Leave the current game; it stays in the auto-save. */
  exitGame: () => boolean
  /** Changes whenever a game is started, loaded, or left. */
  sessionId: number
  saveGame: (slot: number, name?: string) => void
  hasExistingSave: boolean
  validTrackMoves: number[]
  validHexMoves: string[]
  revealEvent: RevealEvent | null
  chaseResult: ChaseResult | null
  /** True while the next decision belongs to an AI-controlled player. */
  isAITurn: boolean
  /** True while an AI decision is in flight (e.g. waiting on Jev). */
  aiThinking: boolean
}

export interface GameControllerOptions {
  /** Decision-maker for AI-controlled seats. Default: RandomAI. */
  ai?: AIDecision
  /** Pause before each AI action so a human can follow along. */
  aiActionDelayMs?: number
}

export function useGameController(options: GameControllerOptions = {}): GameController {
  const { aiActionDelayMs = AI_ACTION_DELAY_MS } = options
  const ai = useMemo<AIDecision>(() => options.ai ?? new RandomAI(), [options.ai])
  // Plays for an AI seat whose own decision is missing or rejected by the engine.
  const fallbackAI = useMemo(() => new RandomAI(), [])
  const [gameState, setGameState] = useState<GameState | null>(null)
  const [aiThinking, setAiThinking] = useState(false)
  const [revealEvent, setRevealEvent] = useState<RevealEvent | null>(null)
  const [chaseResult, setChaseResult] = useState<ChaseResult | null>(null)
  const revealEventId = useRef(1)
  const revealEventTimer = useRef<number | null>(null)
  const aiActionTimer = useRef<number | null>(null)
  const aiGeneration = useRef(0)
  const autoSaveFailed = useRef(false)
  const [sessionId, setSessionId] = useState(0)

  /**
   * Start a fresh session around `state` (null leaves the game): stop any AI
   * turn in flight, drop its queued notes and "thinking" flag, and clear the
   * transient banners. The session id changes so the game screen remounts
   * without UI state (peeks, selections) from the previous game.
   */
  const resetSession = useCallback((state: GameState | null) => {
    if (revealEventTimer.current !== null) {
      window.clearTimeout(revealEventTimer.current)
      revealEventTimer.current = null
    }
    if (aiActionTimer.current !== null) {
      window.clearTimeout(aiActionTimer.current)
      aiActionTimer.current = null
    }
    aiGeneration.current += 1
    ai.drainNotes?.()
    autoSaveFailed.current = false
    setAiThinking(false)
    setRevealEvent(null)
    setChaseResult(null)
    setSessionId((id) => id + 1)
    setGameState(state)
  }, [ai])

  const showRulesError = useCallback((
    description: string,
    title = 'Action failed',
    eyebrow = 'Rules Error',
  ) => {
    const event: RevealEvent = {
      id: revealEventId.current,
      title,
      description,
      eyebrow,
      variant: 'event-bad',
    }
    revealEventId.current += 1
    setRevealEvent(event)
    if (revealEventTimer.current !== null) {
      window.clearTimeout(revealEventTimer.current)
    }
    revealEventTimer.current = window.setTimeout(() => {
      setRevealEvent((current) => (current?.id === event.id ? null : current))
      revealEventTimer.current = null
    }, 5000)
  }, [])

  /** Warn once when the auto-save starts failing (e.g. storage full), not on every action. */
  const reportAutoSave = useCallback((saved: boolean) => {
    if (saved) {
      autoSaveFailed.current = false
    } else if (!autoSaveFailed.current) {
      autoSaveFailed.current = true
      showRulesError(
        'Browser storage is full or unavailable, so progress is not being saved.',
        'Auto-save failed',
        'Save Warning',
      )
    }
  }, [showRulesError])

  const startGame = useCallback((options: GameSetupOptions) => {
    const state = createInitialGameState(options)
    state.gameLog.push('The expedition begins! Welcome to the Lost World.')
    resetSession(state)
    reportAutoSave(autoSave(state))
  }, [resetSession, reportAutoSave])

  /** Leave the current game (e.g. Back to Menu); it stays in the auto-save. */
  const exitGame = useCallback(() => {
    if (gameState && !gameState.gameOver && !autoSave(gameState)) {
      showRulesError('Could not save. Your game is still open.', 'Save failed')
      return false
    }
    resetSession(null)
    return true
  }, [gameState, resetSession, showRulesError])

  const dispatch = useCallback((action: TurnAction, logLines?: string[]) => {
    setGameState((prev) => {
      if (!prev || prev.gameOver) return prev
      try {
        const next = advanceTurn(prev, action)
        if (logLines?.length) next.gameLog = [...next.gameLog, ...logLines]

        if (getInteractionPlayerIndex(prev) !== getInteractionPlayerIndex(next)) {
          if (revealEventTimer.current !== null) window.clearTimeout(revealEventTimer.current)
          revealEventTimer.current = null
          setRevealEvent(null)
        }

        // Show a banner for every card draw, including draws from Adventure
        // frames and landmarks as well as Movement Track actions.
        if (next.cardNotification) {
          const notif = next.cardNotification
          const variant = notif.cardType === 'event' && notif.immediate
            ? 'event-bad'
            : notif.cardType === 'event'
              ? 'event-good'
              : 'card'
          const eyebrow = notif.cardType === 'event'
            ? (notif.immediate ? 'Immediate Event' : 'Event Card')
            : notif.cardType === 'experience'
              ? 'Experience Card'
              : 'Tool Found'
          // Experience Cards and optional Event Cards are held face down: a
          // computer seat's draw is announced without showing the card.
          const drawer = next.players[notif.playerIndex]
          const faceDown = notif.cardType === 'experience' || (notif.cardType === 'event' && !notif.immediate)
          const event: RevealEvent = faceDown && (drawer?.isAI || notif.playerIndex !== getInteractionPlayerIndex(next))
            ? {
              id: revealEventId.current,
              title: `${drawer.name} draws a card`,
              description: 'It is kept face down.',
              eyebrow,
              variant: 'card',
            }
            : {
              id: revealEventId.current,
              title: notif.name,
              description: notif.description,
              eyebrow,
              variant,
              imageUrl: notif.cardType === 'tool'
                ? `/assets/tools/${notif.cardId}.webp`
                : `/assets/cards/${notif.cardType}/${notif.cardId}.webp`,
            }
          revealEventId.current += 1
          setRevealEvent(event)
          if (revealEventTimer.current !== null) {
            window.clearTimeout(revealEventTimer.current)
          }
          revealEventTimer.current = window.setTimeout(() => {
            setRevealEvent((current) => (current?.id === event.id ? null : current))
            revealEventTimer.current = null
          }, 3500)
        }

        // Show banner for hex tile reveals
        if (action.type === 'moveOnPlateau') {
          const event = buildRevealEvent(prev, next, action.targetHex, revealEventId.current)
          if (event) {
            revealEventId.current += 1
            setRevealEvent(event)
            if (revealEventTimer.current !== null) {
              window.clearTimeout(revealEventTimer.current)
            }
            revealEventTimer.current = window.setTimeout(() => {
              setRevealEvent((current) => (current?.id === event.id ? null : current))
              revealEventTimer.current = null
            }, 2800)
          }
        }

        // The escape screen speaks to the fleeing expedition ("your expedition
        // ... will lose your next turn"), so only a human's chase shows it.
        if (
          action.type === 'advanceChase' && prev.chaseState && !next.chaseState &&
          !prev.players[prev.chaseState.fleeingPlayerId]?.isAI
        ) {
          const specialCard = action.experienceSpecial
            ? getExperienceCard(action.experienceSpecial.cardId)
            : null
          const effectiveExpeditionRoll = specialCard?.canAddToBattle
            ? action.expeditionDieRoll + (specialCard.addValue ?? 0)
            : specialCard?.specialAbility === 'reroll'
              ? (action.experienceSpecial?.replacementRoll ?? action.expeditionDieRoll)
              : action.expeditionDieRoll
          const reason = getChaseEndReason(
            prev.chaseState.expeditionPosition,
            effectiveExpeditionRoll,
          ) ?? 'camp'
          setChaseResult({
            reason,
            creatureId: prev.chaseState.pursuingCreatureId,
          })
        }
        reportAutoSave(autoSave(next))
        return next
      } catch (e) {
        console.error('Action failed:', e)
        showRulesError(e instanceof Error ? e.message : 'The action could not be completed.')
        return prev
      }
    })
  }, [reportAutoSave, showRulesError])

  useEffect(() => {
    const generation = ++aiGeneration.current
    if (aiActionTimer.current !== null) {
      window.clearTimeout(aiActionTimer.current)
      aiActionTimer.current = null
    }
    if (!gameState || gameState.gameOver || !isInteractionPlayerAI(gameState)) {
      return
    }

    aiActionTimer.current = window.setTimeout(() => {
      aiActionTimer.current = null
      if (aiGeneration.current !== generation) return

      const random = Math.random
      const apply = (action: TurnAction | null) => {
        if (aiGeneration.current !== generation) return
        const notes = ai.drainNotes?.() ?? []
        const rejection = action ? getAIActionRejection(gameState, action) : 'no action chosen'
        if (rejection === null) {
          dispatch(action!, notes)
          return
        }
        // A rejected or missing AI action must never leave the seat idle: the
        // game would wait on it forever. Discard its notes (they describe the
        // rejected plan) and play a legal fallback move instead.
        console.warn('AI action rejected, using fallback:', rejection, action)
        const fallback = chooseFallbackAIAction(gameState, fallbackAI, random)
        if (fallback) {
          dispatch(fallback)
          return
        }
        console.error('AI has no legal action in phase', gameState.turnPhase)
        showRulesError('The computer player could not find a legal move.')
      }
      let planned: ReturnType<typeof chooseAIAction>
      try {
        planned = chooseAIAction(gameState, ai, random)
      } catch (e) {
        console.error('AI decision failed:', e)
        planned = null
      }
      if (planned instanceof Promise) {
        // Async AI (e.g. Jev): show the thinking indicator while it decides.
        setAiThinking(true)
        planned
          .then(apply, (e: unknown) => {
            console.error('AI decision failed:', e)
            apply(null)
          })
          .finally(() => {
            if (aiGeneration.current === generation) setAiThinking(false)
          })
      } else {
        apply(planned)
      }
    }, aiActionDelayMs)

    return () => {
      if (aiActionTimer.current !== null) {
        window.clearTimeout(aiActionTimer.current)
        aiActionTimer.current = null
      }
    }
  }, [ai, fallbackAI, dispatch, gameState, aiActionDelayMs, showRulesError])

  const materializeExperienceSpecial = useCallback((
    intent?: ExperienceSpecialIntent | null,
  ): ExperienceSpecialPlay | undefined => {
    if (!intent) return undefined
    const card = getExperienceCard(intent.cardId)
    return card.specialAbility === 'reroll'
      ? { ...intent, replacementRoll: rollSingleDie() }
      : { ...intent }
  }, [])

  const rollDice = useCallback((
    experienceSpecial?: ExperienceSpecialIntent,
    preparedRoll?: [number, number],
  ) => {
    dispatch({
      type: 'rollDice',
      diceRoll: preparedRoll ?? rollDiceEngine(),
      experienceSpecial: materializeExperienceSpecial(experienceSpecial),
    })
  }, [dispatch, materializeExperienceSpecial])

  const rollAdventureDie = useCallback(() => {
    dispatch({ type: 'rollAdventureDie', dieRoll: rollSingleDie() })
  }, [dispatch])

  const rollCombatCreatureDie = useCallback(() => {
    dispatch({ type: 'revealCreatureStrength', dieRoll: rollSingleDie() })
  }, [dispatch])

  const fightCombat = useCallback((
    weaponChoices: WeaponChoice[],
    experienceSpecial?: ExperienceSpecialIntent,
    preparedRolls?: number[],
  ) => {
    const expeditionDieRolls = preparedRolls ?? Array.from(
      { length: getExpeditionCombatDiceCount(weaponChoices) },
      () => rollSingleDie(),
    )
    dispatch({
      type: 'resolveCombat',
      weaponChoices,
      expeditionDieRolls,
      experienceSpecial: materializeExperienceSpecial(experienceSpecial),
    })
  }, [dispatch, materializeExperienceSpecial])

  const fightExpeditionCombat = useCallback((
    defenderWeapons: WeaponChoice[],
    attackerExperienceSpecial?: ExperienceSpecialIntent,
    defenderExperienceSpecial?: ExperienceSpecialIntent,
    preparedRolls?: { attackerDice: number[]; defenderDice: number[] },
  ) => {
    const combat = gameState?.pendingExpeditionCombat
    if (combat?.subPhase !== 'defenderWeapons') return

    const attackerDice = preparedRolls?.attackerDice ?? Array.from(
      { length: getExpeditionCombatDiceCount(combat.attackerWeapons) },
      () => rollSingleDie(),
    )
    const defenderDice = preparedRolls?.defenderDice ?? Array.from(
      { length: getExpeditionCombatDiceCount(defenderWeapons) },
      () => rollSingleDie(),
    )
    dispatch({
      type: 'resolveExpeditionCombat',
      defenderWeapons,
      attackerDice,
      defenderDice,
      attackerExperienceSpecial: materializeExperienceSpecial(
        attackerExperienceSpecial,
      ),
      defenderExperienceSpecial: materializeExperienceSpecial(
        defenderExperienceSpecial,
      ),
    })
  }, [dispatch, gameState, materializeExperienceSpecial])

  const continueCombat = useCallback(() => {
    dispatch({ type: 'continueCombat' })
  }, [dispatch])

  const rollChaseDice = useCallback((
    experienceSpecial?: ExperienceSpecialIntent,
    preparedRolls?: { expeditionDieRoll: number; creatureDieRoll: number },
  ) => {
    dispatch({
      type: 'advanceChase',
      expeditionDieRoll: preparedRolls?.expeditionDieRoll ?? rollSingleDie(),
      creatureDieRoll: preparedRolls?.creatureDieRoll ?? rollSingleDie(),
      experienceSpecial: materializeExperienceSpecial(experienceSpecial),
    })
  }, [dispatch, materializeExperienceSpecial])

  const autoResolveChase = useCallback(() => {
    setGameState((prev) => {
      if (
        !prev || prev.gameOver || prev.turnPhase !== 'chase' ||
        !prev.chaseState || prev.chaseState.awaitingDrop
      ) return prev
      let current = prev
      let rounds = 0
      const maxRounds = 30
      let endingExpeditionRoll = 0
      let endingPrevPosition = prev.chaseState.expeditionPosition
      const pursuingCreatureId = prev.chaseState.pursuingCreatureId
      // Stops early when the expedition is caught with a choice of what to
      // abandon (§9.2); the player picks, then can roll on or auto-resolve again.
      while (
        current.turnPhase === 'chase' &&
        current.chaseState &&
        !current.chaseState.awaitingDrop &&
        rounds < maxRounds
      ) {
        const expeditionDieRoll = rollSingleDie()
        const creatureDieRoll = rollSingleDie()
        endingPrevPosition = current.chaseState.expeditionPosition
        endingExpeditionRoll = expeditionDieRoll
        try {
          current = advanceTurn(current, { type: 'advanceChase', expeditionDieRoll, creatureDieRoll })
          rounds++
        } catch {
          break
        }
      }
      if (!current.chaseState) {
        const reason = getChaseEndReason(endingPrevPosition, endingExpeditionRoll) ?? 'camp'
        current.gameLog = [...current.gameLog, `The expedition returns to Camp after ${rounds} ${rounds === 1 ? 'round' : 'rounds'}.`]
        setChaseResult({ reason, creatureId: pursuingCreatureId })
      }
      reportAutoSave(autoSave(current))
      return current
    })
  }, [reportAutoSave])

  const dismissChaseResult = useCallback(() => {
    setChaseResult(null)
  }, [])

  const loadGame = useCallback((state: GameState) => resetSession(state), [resetSession])

  const saveGame = useCallback((slot: number, name?: string) => {
    setGameState((prev) => {
      if (prev) saveToSlot(prev, slot, name)
      return prev
    })
  }, [])

  const hasExistingSave = hasSaveData()

  // Compute valid moves based on current phase
  let validTrackMoves: number[] = []
  let validHexMoves: string[] = []

  if (gameState) {
    if (gameState.turnPhase === 'moveOnTrack' && gameState.currentDiceRoll) {
      const sum = gameState.currentDiceRoll[0] + gameState.currentDiceRoll[1]
      validTrackMoves = getValidTrackMoves(
        gameState,
        gameState.currentPlayerIndex,
        sum,
      )
    }

    if (gameState.turnPhase === 'moveOnPlateau') {
      const player = gameState.players[gameState.currentPlayerIndex]
      const square = getSquare(player.movementTrackPosition)
      validHexMoves = getValidHexMoves(
        gameState,
        gameState.currentPlayerIndex,
        getEffectivePlateauMovementAllowance(
          gameState,
          gameState.currentPlayerIndex,
          square.movementAllowance,
        ),
      )
    }

    // Climb a Tree: highlight unexplored hexes as peekable targets
    // Move a Creature: highlight hexes with creatures
    if (gameState.turnPhase === 'resolveTrackAction') {
      const player = gameState.players[gameState.currentPlayerIndex]
      if (!player.pawnInCamp) {
        const square = getSquare(player.movementTrackPosition)
        if (square.type === 'climbTree') {
          validHexMoves = gameState.pendingDecision?.kind === 'tree'
            ? [gameState.pendingDecision.hexId]
            : getHexesWithUnexploredTiles(gameState)
        } else if (square.type === 'moveCreature') {
          validHexMoves = Object.values(gameState.creaturePositions).filter(
            (hexId) => hexId !== '',
          )
        }
      }
    }

    if (
      gameState.turnPhase === 'resolveEvent' &&
      gameState.pendingEventResolution?.kind === 'forcedExpeditionMovement'
    ) {
      validHexMoves = getLostDestinations(gameState)
    }
  }

  return {
    gameState,
    startGame,
    dispatch,
    rollDice,
    rollAdventureDie,
    rollCombatCreatureDie,
    fightCombat,
    fightExpeditionCombat,
    continueCombat,
    rollChaseDice,
    autoResolveChase,
    dismissChaseResult,
    loadGame,
    exitGame,
    sessionId,
    saveGame,
    hasExistingSave,
    validTrackMoves,
    validHexMoves,
    revealEvent,
    chaseResult,
    isAITurn: !!gameState && !gameState.gameOver && isInteractionPlayerAI(gameState),
    aiThinking,
  }
}

function buildRevealEvent(
  previous: GameState,
  next: GameState,
  targetHex: string,
  eventId: number,
): RevealEvent | null {
  const unexploredTileId = previous.unexploredTileAssignments[targetHex]
  const revealedTileId = next.revealedHexes[targetHex]
  if (revealedTileId?.startsWith('hazard') && previous.players[previous.currentPlayerIndex].pawnHexId !== targetHex) {
    const tile = getTileById(revealedTileId)
    const player = next.players[previous.currentPlayerIndex]
    const penalty = tile.hazardEffect === 'loseTool' ? '' : `${player.name} misses their next turn.`
    const toolLoss = tile.hazardEffect === 'loseTurn' ? '' : next.gameLog.at(-1)
    return {
      id: eventId,
      eyebrow: 'Hazard',
      variant: 'event-bad',
      title: tile.name,
      description: [penalty, toolLoss].filter(Boolean).join(' '),
    }
  }
  if (unexploredTileId) {
    const tile = getTileById(unexploredTileId)
    return {
      id: eventId,
      title: tile.name,
      description: next.gameLog.at(-1) ?? `Expedition discovers ${tile.name}.`,
    }
  }
  return null
}
