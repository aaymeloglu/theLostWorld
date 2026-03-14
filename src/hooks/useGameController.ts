/**
 * Game controller hook — manages game state and dispatches actions.
 */

import { useState, useCallback } from 'react'
import { createInitialGameState, type GameState, type GameSetupOptions } from '../engine/gameState'
import { advanceTurn, type TurnAction } from '../engine/turnMachine'
import { rollDice as rollDiceEngine } from '../engine/dice'
import { getValidTrackMoves } from '../engine/movement'
import { getValidHexMoves } from '../engine/hexMovement'
import { getSquare } from '../engine/board'

export interface GameController {
  gameState: GameState | null
  startGame: (options: GameSetupOptions) => void
  dispatch: (action: TurnAction) => void
  rollDice: () => void
  validTrackMoves: number[]
  validHexMoves: string[]
}

export function useGameController(): GameController {
  const [gameState, setGameState] = useState<GameState | null>(null)

  const startGame = useCallback((options: GameSetupOptions) => {
    const state = createInitialGameState(options)
    state.gameLog.push('The expedition begins! Welcome to the Lost World.')
    setGameState(state)
  }, [])

  const dispatch = useCallback((action: TurnAction) => {
    setGameState((prev) => {
      if (!prev) return prev
      try {
        const next = advanceTurn(prev, action)
        return next
      } catch (e) {
        console.error('Action failed:', e)
        return prev
      }
    })
  }, [])

  const rollDice = useCallback(() => {
    setGameState((prev) => {
      if (!prev || prev.turnPhase !== 'rollDice') return prev
      const diceRoll = rollDiceEngine()
      try {
        const next = advanceTurn(prev, { type: 'rollDice', diceRoll })
        const player = next.players[next.currentPlayerIndex]
        next.gameLog = [
          ...next.gameLog,
          `${player.name} rolls ${diceRoll[0]} + ${diceRoll[1]} = ${diceRoll[0] + diceRoll[1]}.`,
        ]
        return next
      } catch (e) {
        console.error('Roll failed:', e)
        return prev
      }
    })
  }, [])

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
  }

  return {
    gameState,
    startGame,
    dispatch,
    rollDice,
    validTrackMoves,
    validHexMoves,
  }
}
