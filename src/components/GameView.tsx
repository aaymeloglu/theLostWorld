/**
 * Main in-game layout: top bar, left panel, canvas, right panel, bottom action bar.
 */

import { useState, useCallback } from 'react'
import type { GameState } from '../engine/gameState'
import type { TurnAction } from '../engine/turnMachine'
import type { RevealEvent } from '../hooks/useGameController'
import { getSquare } from '../engine/board'
import { getTileById } from '../engine/tiles'
import { BoardCanvas } from '../canvas/BoardCanvas'
import { PlayerPanel } from './PlayerPanel'
import { DiceDisplay } from './DiceDisplay'
import { GameLog } from './GameLog'
import { ActionPanel } from './ActionPanel'
import { SaveLoadDialog } from './SaveLoadDialog'
import { PLAYER_COLOR_MAP } from '../styles/theme'
import styles from './GameView.module.css'

interface GameViewProps {
  gameState: GameState
  validTrackMoves: number[]
  validHexMoves: string[]
  revealEvent: RevealEvent | null
  onRollDice: () => void
  onDispatch: (action: TurnAction) => void
  onLoadGame?: (state: GameState) => void
}

export function GameView({
  gameState,
  validTrackMoves,
  validHexMoves,
  revealEvent,
  onRollDice,
  onDispatch,
  onLoadGame,
}: GameViewProps) {
  const [showSaveLoad, setShowSaveLoad] = useState<'save' | 'load' | null>(null)
  const [climbTreePeek, setClimbTreePeek] = useState<{ hexId: string; tileName: string; tileType: string } | null>(null)
  const currentPlayer = gameState.players[gameState.currentPlayerIndex]
  const playerColor = PLAYER_COLOR_MAP[currentPlayer.color]

  // Detect if the current resolveTrackAction is a climbTree
  const isClimbTreePhase =
    gameState.turnPhase === 'resolveTrackAction' &&
    !currentPlayer.pawnInCamp &&
    getSquare(currentPlayer.movementTrackPosition).type === 'climbTree'

  const handleTrackSquareClick = (index: number) => {
    if (gameState.turnPhase === 'moveOnTrack') {
      onDispatch({ type: 'moveOnTrack', targetSquare: index })
    }
  }

  const handleHexClick = useCallback((hexId: string) => {
    if (gameState.turnPhase === 'moveOnPlateau') {
      onDispatch({ type: 'moveOnPlateau', targetHex: hexId })
    } else if (isClimbTreePhase && !climbTreePeek) {
      // Peek at the unexplored tile
      const tileId = gameState.unexploredTileAssignments[hexId]
      if (tileId && !gameState.revealedHexes[hexId]) {
        const tile = getTileById(tileId)
        setClimbTreePeek({ hexId, tileName: tile.name, tileType: tile.type })
      }
    }
  }, [gameState, isClimbTreePhase, climbTreePeek, onDispatch])

  const handleResolveTrackAction = () => {
    if (isClimbTreePhase && climbTreePeek) {
      setClimbTreePeek(null)
    }
    onDispatch({ type: 'resolveTrackAction' })
  }

  const handleEndTurn = () => {
    onDispatch({ type: 'endTurn' })
  }

  return (
    <div className={styles.container}>
      {/* Top Bar */}
      <div className={styles.topBar}>
        <span className={styles.turnInfo}>Turn {gameState.turnNumber}</span>
        <span className={styles.currentPlayer} style={{ color: playerColor }}>
          {currentPlayer.name}'s Turn
        </span>
        <div className={styles.topBarRight}>
          <span className={styles.phaseInfo}>{formatPhase(gameState.turnPhase)}</span>
          <button
            className={styles.saveLoadButton}
            onClick={() => setShowSaveLoad('save')}
          >
            Save/Load
          </button>
        </div>
      </div>

      {revealEvent && (
        <div
          className={`${styles.revealBanner} ${revealEvent.variant === 'event-bad' ? styles.revealBannerBad : revealEvent.variant === 'event-good' ? styles.revealBannerGood : ''}`}
          role="status"
          aria-live="polite"
        >
          <span className={styles.revealEyebrow}>{revealEvent.eyebrow ?? 'New Discovery'}</span>
          <strong className={styles.revealTitle}>{revealEvent.title}</strong>
          <span className={styles.revealDescription}>{revealEvent.description}</span>
        </div>
      )}

      {/* Main content area */}
      <div className={styles.mainArea}>
        {/* Left panel: player info */}
        <PlayerPanel players={gameState.players} currentPlayerIndex={gameState.currentPlayerIndex} />

        {/* Center: Canvas board */}
        <BoardCanvas
          gameState={gameState}
          validTrackMoves={validTrackMoves}
          validHexMoves={validHexMoves}
          peekedHexId={climbTreePeek?.hexId}
          onTrackSquareClick={handleTrackSquareClick}
          onHexClick={handleHexClick}
        />

        {/* Right panel: dice and log */}
        <div className={styles.rightPanel}>
          <DiceDisplay
            diceRoll={gameState.currentDiceRoll}
            canRoll={gameState.turnPhase === 'rollDice'}
          />
          <div className={styles.rightDivider} />
          <GameLog entries={gameState.gameLog} />
        </div>
      </div>

      {/* Bottom action bar */}
      <ActionPanel
        phase={gameState.turnPhase}
        onRollDice={onRollDice}
        onResolveTrackAction={handleResolveTrackAction}
        onEndTurn={handleEndTurn}
        diceRoll={gameState.currentDiceRoll}
        isClimbTree={isClimbTreePhase}
        climbTreePeek={climbTreePeek}
      />

      {showSaveLoad && (
        <SaveLoadDialog
          mode={showSaveLoad}
          currentState={gameState}
          onLoad={(state) => {
            setShowSaveLoad(null)
            if (onLoadGame) onLoadGame(state)
          }}
          onClose={() => setShowSaveLoad(null)}
        />
      )}
    </div>
  )
}

function formatPhase(phase: string): string {
  const labels: Record<string, string> = {
    rollDice: 'Roll Dice',
    moveOnTrack: 'Move on Track',
    resolveTrackAction: 'Resolve Action',
    moveOnPlateau: 'Move on Plateau',
    resolveEncounter: 'Encounter',
    combat: 'Combat',
    chase: 'Chase',
    adventure: 'Adventure',
    endTurn: 'End Turn',
  }
  return labels[phase] ?? phase
}
