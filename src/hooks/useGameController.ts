/**
 * Game controller hook — manages game state and dispatches actions.
 */

import { useState, useCallback, useRef } from 'react'
import { createInitialGameState, type GameState, type GameSetupOptions } from '../engine/gameState'
import { advanceTurn, type TurnAction } from '../engine/turnMachine'
import { rollDice as rollDiceEngine } from '../engine/dice'
import { getValidTrackMoves } from '../engine/movement'
import { getValidHexMoves, getHexesWithUnexploredTiles } from '../engine/hexMovement'
import { HEX_MAP } from '../engine/hexMap'
import { getSquare } from '../engine/board'
import { autoSave, saveToSlot, hasSaveData } from '../engine/saveLoad'
import { getTileById } from '../engine/tiles'
import { CREATURES, type CreatureId } from '../engine/creatures'
import {
  calculateCreatureStrength,
  getChaseEndReason,
  getExpeditionCombatDiceCount,
  isCreatureAtHome,
  type WeaponChoice,
} from '../engine/combat'
import { rollSingleDie } from '../engine/dice'

export type { WeaponChoice } from '../engine/combat'

export interface RevealEvent {
  id: number
  title: string
  description: string
  eyebrow?: string
  variant?: 'discovery' | 'event-bad' | 'event-good' | 'card'
}

export interface ChaseResult {
  reason: 'dinosaurEncounter' | 'camp'
  creatureId: string
}

export interface GameController {
  gameState: GameState | null
  startGame: (options: GameSetupOptions) => void
  dispatch: (action: TurnAction) => void
  rollDice: () => void
  rollAdventureDie: () => void
  rollCombatCreatureDie: () => void
  fightCombat: (weaponChoices: WeaponChoice[]) => void
  fightExpeditionCombat: (defenderWeapons: WeaponChoice[]) => void
  continueCombat: () => void
  rollChaseDice: () => void
  autoResolveChase: () => void
  dismissChaseResult: () => void
  loadGame: (state: GameState) => void
  saveGame: (slot: number, name?: string) => void
  hasExistingSave: boolean
  validTrackMoves: number[]
  validHexMoves: string[]
  revealEvent: RevealEvent | null
  chaseResult: ChaseResult | null
}

export function useGameController(): GameController {
  const [gameState, setGameState] = useState<GameState | null>(null)
  const [revealEvent, setRevealEvent] = useState<RevealEvent | null>(null)
  const [chaseResult, setChaseResult] = useState<ChaseResult | null>(null)
  const revealEventId = useRef(1)
  const revealEventTimer = useRef<number | null>(null)

  const startGame = useCallback((options: GameSetupOptions) => {
    const state = createInitialGameState(options)
    state.gameLog.push('The expedition begins! Welcome to the Lost World.')
    if (revealEventTimer.current !== null) {
      window.clearTimeout(revealEventTimer.current)
      revealEventTimer.current = null
    }
    setRevealEvent(null)
    setChaseResult(null)
    setGameState(state)
  }, [])

  const dispatch = useCallback((action: TurnAction) => {
    setGameState((prev) => {
      if (!prev || prev.gameOver) return prev
      try {
        const next = advanceTurn(prev, action)

        // Show banner for card draws (track action resolution)
        if (action.type === 'resolveTrackAction' && next.cardNotification) {
          const notif = next.cardNotification
          const variant = notif.cardType === 'event' && notif.immediate
            ? 'event-bad'
            : notif.cardType === 'event'
              ? 'event-good'
              : 'card'
          const eyebrow = notif.cardType === 'event'
            ? (notif.immediate ? 'Event Card — Immediate!' : 'Event Card')
            : notif.cardType === 'experience'
              ? 'Experience Card'
              : 'Tool Found'
          const event: RevealEvent = {
            id: revealEventId.current,
            title: notif.name,
            description: notif.description,
            eyebrow,
            variant,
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
        autoSave(next)
        return next
      } catch (e) {
        console.error('Action failed:', e)
        return prev
      }
    })
  }, [])

  const rollDice = useCallback(() => {
    setGameState((prev) => {
      if (!prev || prev.gameOver || prev.turnPhase !== 'rollDice') return prev
      const diceRoll = rollDiceEngine()
      try {
        const next = advanceTurn(prev, { type: 'rollDice', diceRoll })
        const player = next.players[next.currentPlayerIndex]
        next.gameLog = [
          ...next.gameLog,
          `${player.name} rolls ${diceRoll[0]} + ${diceRoll[1]} = ${diceRoll[0] + diceRoll[1]}.`,
        ]
        autoSave(next)
        return next
      } catch (e) {
        console.error('Roll failed:', e)
        return prev
      }
    })
  }, [])

  const rollAdventureDie = useCallback(() => {
    setGameState((prev) => {
      if (!prev || prev.gameOver || prev.turnPhase !== 'adventure') return prev
      const dieRoll = rollSingleDie()
      try {
        const next = advanceTurn(prev, { type: 'rollAdventureDie', dieRoll })
        const player = next.players[next.currentPlayerIndex]
        next.gameLog = [
          ...next.gameLog,
          `${player.name} rolls ${dieRoll} on the adventure die.`,
        ]
        autoSave(next)
        return next
      } catch (e) {
        console.error('Adventure roll failed:', e)
        return prev
      }
    })
  }, [])

  const rollCombatCreatureDie = useCallback(() => {
    setGameState((prev) => {
      if (!prev || prev.gameOver || prev.turnPhase !== 'combat' || prev.combatSubPhase !== 'creatureRoll') return prev
      const attack = prev.pendingCreatureAttack
      if (!attack) return prev
      const next = structuredClone(prev)
      const dieRoll = rollSingleDie()
      next.combatCreatureDieRoll = dieRoll
      next.combatSubPhase = 'weaponSelect'
      const creature = CREATURES[attack.creatureId as CreatureId]
      const isHome = isCreatureAtHome(next, attack.creatureId)
      const baseStrength = calculateCreatureStrength(creature, 0, isHome)
      const totalStrength = calculateCreatureStrength(creature, dieRoll, isHome)
      next.gameLog = [
        ...next.gameLog,
        `${creature.name} rolls ${dieRoll} (strength: ${baseStrength}${isHome ? ' at home' : ''} + ${dieRoll} = ${totalStrength}).`,
      ]
      autoSave(next)
      return next
    })
  }, [])

  const fightCombat = useCallback((weaponChoices: WeaponChoice[]) => {
    setGameState((prev) => {
      if (!prev || prev.gameOver || prev.turnPhase !== 'combat' || prev.combatSubPhase !== 'weaponSelect') return prev
      let rifleCount = 0
      const validCount = weaponChoices.filter((w) => {
        if (w.type === 'rifle') {
          if (rifleCount >= 2) return false
          rifleCount++
        }
        return true
      }).length
      const totalDice = 1 + validCount
      const expeditionDieRolls = Array.from({ length: totalDice }, () => rollSingleDie())
      try {
        const next = advanceTurn(prev, {
          type: 'resolveCombat',
          weaponChoices,
          expeditionDieRolls,
        })
        autoSave(next)
        return next
      } catch (e) {
        console.error('Combat resolution failed:', e)
        return prev
      }
    })
  }, [])

  const fightExpeditionCombat = useCallback((defenderWeapons: WeaponChoice[]) => {
    setGameState((prev) => {
      const combat = prev?.pendingExpeditionCombat
      if (
        !prev ||
        prev.gameOver ||
        prev.turnPhase !== 'combat' ||
        combat?.subPhase !== 'defenderWeapons'
      ) return prev

      const attackerDice = Array.from(
        { length: getExpeditionCombatDiceCount(combat.attackerWeapons) },
        () => rollSingleDie(),
      )
      const defenderDice = Array.from(
        { length: getExpeditionCombatDiceCount(defenderWeapons) },
        () => rollSingleDie(),
      )
      try {
        const next = advanceTurn(prev, {
          type: 'resolveExpeditionCombat',
          defenderWeapons,
          attackerDice,
          defenderDice,
        })
        autoSave(next)
        return next
      } catch (e) {
        console.error('Expedition combat resolution failed:', e)
        return prev
      }
    })
  }, [])

  const continueCombat = useCallback(() => {
    dispatch({ type: 'continueCombat' })
  }, [dispatch])

  const rollChaseDice = useCallback(() => {
    setGameState((prev) => {
      if (!prev || prev.gameOver || prev.turnPhase !== 'chase' || !prev.chaseState) return prev
      const expeditionDieRoll = rollSingleDie()
      const creatureDieRoll = rollSingleDie()
      const prevChase = prev.chaseState
      try {
        const next = advanceTurn(prev, {
          type: 'advanceChase',
          expeditionDieRoll,
          creatureDieRoll,
        })
        const chaseLog = [`Expedition rolls ${expeditionDieRoll}, creature rolls ${creatureDieRoll}.`]
        if (!next.chaseState) {
          const reason = getChaseEndReason(prevChase.expeditionPosition, expeditionDieRoll) ?? 'camp'
          chaseLog.push('Chase ends! Expedition returns to camp.')
          setChaseResult({ reason, creatureId: prevChase.pursuingCreatureId })
        }
        next.gameLog = [...next.gameLog, ...chaseLog]
        autoSave(next)
        return next
      } catch (e) {
        console.error('Chase advance failed:', e)
        return prev
      }
    })
  }, [])

  const autoResolveChase = useCallback(() => {
    setGameState((prev) => {
      if (!prev || prev.gameOver || prev.turnPhase !== 'chase' || !prev.chaseState) return prev
      let current = prev
      let rounds = 0
      const maxRounds = 30
      let endingExpeditionRoll = 0
      let endingPrevPosition = prev.chaseState.expeditionPosition
      const pursuingCreatureId = prev.chaseState.pursuingCreatureId
      while (current.turnPhase === 'chase' && current.chaseState && rounds < maxRounds) {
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
        current.gameLog = [...current.gameLog, `Chase auto-resolved after ${rounds} round(s). Expedition returns to camp.`]
        setChaseResult({ reason, creatureId: pursuingCreatureId })
      }
      autoSave(current)
      return current
    })
  }, [])

  const dismissChaseResult = useCallback(() => {
    setChaseResult(null)
  }, [])

  const loadGame = useCallback((state: GameState) => {
    if (revealEventTimer.current !== null) {
      window.clearTimeout(revealEventTimer.current)
      revealEventTimer.current = null
    }
    setRevealEvent(null)
    setChaseResult(null)
    setGameState(state)
  }, [])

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
        square.movementAllowance,
      )
    }

    // Climb a Tree: highlight unexplored hexes as peekable targets
    // Move a Creature: highlight hexes with creatures
    if (gameState.turnPhase === 'resolveTrackAction') {
      const player = gameState.players[gameState.currentPlayerIndex]
      if (!player.pawnInCamp) {
        const square = getSquare(player.movementTrackPosition)
        if (square.type === 'climbTree') {
          validHexMoves = getHexesWithUnexploredTiles(gameState)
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
      validHexMoves = Object.keys(HEX_MAP)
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
    saveGame,
    hasExistingSave,
    validTrackMoves,
    validHexMoves,
    revealEvent,
    chaseResult,
  }
}

function buildRevealEvent(
  previous: GameState,
  next: GameState,
  targetHex: string,
  eventId: number,
): RevealEvent | null {
  const unexploredTileId = previous.unexploredTileAssignments[targetHex]
  if (unexploredTileId) {
    const tile = getTileById(unexploredTileId)
    return {
      id: eventId,
      title: tile.name,
      description: next.gameLog.at(-1) ?? `Expedition discovers ${tile.name}.`,
    }
  }

  const revealedTileId = next.revealedHexes[targetHex]
  if (revealedTileId?.startsWith('hazard') && next.gameLog.length > previous.gameLog.length) {
    const tile = getTileById(revealedTileId)
    return {
      id: eventId,
      title: tile.name,
      description: next.gameLog.at(-1) ?? `Expedition enters ${tile.name}.`,
    }
  }

  return null
}
