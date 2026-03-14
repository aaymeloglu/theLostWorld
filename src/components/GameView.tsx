/**
 * Main in-game layout: top bar, left panel, canvas, right panel, bottom action bar.
 */

import { useState } from 'react'
import type { GameState } from '../engine/gameState'
import type { TurnAction } from '../engine/turnMachine'
import { BoardCanvas } from '../canvas/BoardCanvas'
import { PlayerPanel } from './PlayerPanel'
import { DiceDisplay } from './DiceDisplay'
import { GameLog } from './GameLog'
import { ActionPanel } from './ActionPanel'
import { SaveLoadDialog } from './SaveLoadDialog'
import { COLORS, FONTS, PLAYER_COLOR_MAP } from '../styles/theme'

interface GameViewProps {
  gameState: GameState
  validTrackMoves: number[]
  validHexMoves: string[]
  onRollDice: () => void
  onDispatch: (action: TurnAction) => void
  onLoadGame?: (state: GameState) => void
}

export function GameView({
  gameState,
  validTrackMoves,
  validHexMoves,
  onRollDice,
  onDispatch,
  onLoadGame,
}: GameViewProps) {
  const [showSaveLoad, setShowSaveLoad] = useState<'save' | 'load' | null>(null)
  const currentPlayer = gameState.players[gameState.currentPlayerIndex]
  const playerColor = PLAYER_COLOR_MAP[currentPlayer.color] ?? COLORS.gold

  const handleTrackSquareClick = (index: number) => {
    if (gameState.turnPhase === 'moveOnTrack') {
      onDispatch({ type: 'moveOnTrack', targetSquare: index })
    }
  }

  const handleHexClick = (hexId: string) => {
    if (gameState.turnPhase === 'moveOnPlateau') {
      onDispatch({ type: 'moveOnPlateau', targetHex: hexId })
    }
  }

  const handleResolveTrackAction = () => {
    onDispatch({ type: 'resolveTrackAction' })
  }

  const handleEndTurn = () => {
    onDispatch({ type: 'endTurn' })
  }

  return (
    <div style={styles.container}>
      {/* Top Bar */}
      <div style={styles.topBar}>
        <span style={styles.turnInfo}>Turn {gameState.turnNumber}</span>
        <span style={{ ...styles.currentPlayer, color: playerColor }}>
          {currentPlayer.name}'s Turn
        </span>
        <div style={styles.topBarRight}>
          <span style={styles.phaseInfo}>{formatPhase(gameState.turnPhase)}</span>
          <button
            style={styles.saveLoadButton}
            onClick={() => setShowSaveLoad('save')}
          >
            Save/Load
          </button>
        </div>
      </div>

      {/* Main content area */}
      <div style={styles.mainArea}>
        {/* Left panel: player info */}
        <PlayerPanel players={gameState.players} currentPlayerIndex={gameState.currentPlayerIndex} />

        {/* Center: Canvas board */}
        <BoardCanvas
          gameState={gameState}
          validTrackMoves={validTrackMoves}
          validHexMoves={validHexMoves}
          onTrackSquareClick={handleTrackSquareClick}
          onHexClick={handleHexClick}
        />

        {/* Right panel: dice and log */}
        <div style={styles.rightPanel}>
          <DiceDisplay
            diceRoll={gameState.currentDiceRoll}
            onRoll={onRollDice}
            canRoll={gameState.turnPhase === 'rollDice'}
          />
          <div style={styles.rightDivider} />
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

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    width: '100vw',
    overflow: 'hidden',
    fontFamily: FONTS.body,
    background: COLORS.parchment,
  },
  topBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '8px 24px',
    background: `linear-gradient(to bottom, ${COLORS.darkBrown}, #1a0f00)`,
    borderBottom: `2px solid ${COLORS.gold}`,
    color: COLORS.parchment,
    fontFamily: FONTS.heading,
    flexShrink: 0,
  },
  turnInfo: {
    fontSize: 14,
    opacity: 0.8,
  },
  currentPlayer: {
    fontSize: 18,
    fontWeight: 400,
  },
  topBarRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
  },
  phaseInfo: {
    fontSize: 14,
    opacity: 0.8,
  },
  saveLoadButton: {
    fontFamily: FONTS.heading,
    fontSize: 12,
    padding: '4px 12px',
    background: 'transparent',
    color: COLORS.goldLight,
    border: `1px solid ${COLORS.goldLight}`,
    borderRadius: 3,
    cursor: 'pointer',
    letterSpacing: 1,
  },
  mainArea: {
    display: 'flex',
    flex: 1,
    minHeight: 0,
  },
  rightPanel: {
    width: 250,
    background: `linear-gradient(to bottom, ${COLORS.parchmentLight}, ${COLORS.parchment})`,
    borderLeft: `2px solid ${COLORS.gold}`,
    padding: 16,
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
    overflowY: 'auto',
    boxSizing: 'border-box',
  },
  rightDivider: {
    height: 1,
    background: `linear-gradient(to right, transparent, ${COLORS.goldLight}, transparent)`,
    margin: '8px 0',
    flexShrink: 0,
  },
}
