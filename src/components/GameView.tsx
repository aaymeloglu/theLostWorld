/**
 * Main in-game layout: top bar, left panel, canvas, right panel, bottom action bar.
 */

import { useState, useCallback } from 'react'
import type { GameState } from '../engine/gameState'
import type { TurnAction } from '../engine/turnMachine'
import type { RevealEvent, ChaseResult } from '../hooks/useGameController'
import { getSquare } from '../engine/board'
import { getTileById } from '../engine/tiles'
import { getNeighbors } from '../engine/hexMap'
import { BoardCanvas } from '../canvas/BoardCanvas'
import { PlayerPanel } from './PlayerPanel'
import { DiceDisplay } from './DiceDisplay'
import { GameLog } from './GameLog'
import { ActionPanel, type MoveCreatureSelection } from './ActionPanel'
import { AdventurePanel } from './AdventurePanel'
import { SaveLoadDialog } from './SaveLoadDialog'
import { ChaseOverlay } from './ChaseOverlay'
import type { WeaponChoice } from '../hooks/useGameController'
import { PLAYER_COLOR_MAP } from '../styles/theme'
import { getAdventure } from '../engine/adventureData'
import { TOOLS } from '../engine/tools'
import { getAvailableAdventureId } from '../engine/adventures'
import { getExperienceCard } from '../engine/cards'
import styles from './GameView.module.css'

interface GameViewProps {
  gameState: GameState
  validTrackMoves: number[]
  validHexMoves: string[]
  revealEvent: RevealEvent | null
  onRollDice: () => void
  onRollAdventureDie: () => void
  onRollCombatCreatureDie: () => void
  onFightCombat: (weaponChoices: WeaponChoice[]) => void
  onContinueCombat: () => void
  onRollChaseDice: () => void
  onAutoResolveChase: () => void
  chaseResult: ChaseResult | null
  onDismissChaseResult: () => void
  onDispatch: (action: TurnAction) => void
  onLoadGame?: (state: GameState) => void
}

export function GameView({
  gameState,
  validTrackMoves,
  validHexMoves,
  revealEvent,
  onRollDice,
  onRollAdventureDie,
  onRollCombatCreatureDie,
  onFightCombat,
  onContinueCombat,
  onRollChaseDice,
  onAutoResolveChase,
  chaseResult,
  onDismissChaseResult,
  onDispatch,
  onLoadGame,
}: GameViewProps) {
  const [showSaveLoad, setShowSaveLoad] = useState<'save' | 'load' | null>(null)
  const [climbTreePeek, setClimbTreePeek] = useState<{ hexId: string; tileName: string; tileType: string } | null>(null)
  const [moveCreatureSelection, setMoveCreatureSelection] = useState<MoveCreatureSelection | null>(null)
  const currentPlayer = gameState.players[gameState.currentPlayerIndex]
  const playerColor = PLAYER_COLOR_MAP[currentPlayer.color]
  const activeAdventureId = currentPlayer.currentAdventure
  const inAdventurePhase = gameState.turnPhase === 'adventure'
  const inAdventureEnd = gameState.turnPhase === 'adventureEnd'
  const inAdventureCombat = gameState.turnPhase === 'combat' && activeAdventureId != null
  const showAdventurePanel = inAdventurePhase || inAdventureEnd || inAdventureCombat
  const availableAdventureId = gameState.turnPhase === 'rollDice'
    ? getAvailableAdventureId(gameState, gameState.currentPlayerIndex)
    : null
  const visibleAdventureId = showAdventurePanel ? activeAdventureId : availableAdventureId
  const visibleAdventure = visibleAdventureId ? getAdventure(visibleAdventureId) : null
  const currentFrame = (inAdventurePhase || inAdventureEnd || inAdventureCombat) && activeAdventureId && currentPlayer.currentAdventureFrame > 0
    ? visibleAdventure?.frames[currentPlayer.currentAdventureFrame - 1] ?? null
    : null
  const adventureCards = currentPlayer.experienceCards.map((cardId) => {
    const card = getExperienceCard(cardId)
    return {
      id: card.id,
      name: card.name,
      movementValue: card.movementValue,
    }
  })

  // Detect if the current resolveTrackAction is a climbTree
  const isClimbTreePhase =
    gameState.turnPhase === 'resolveTrackAction' &&
    !currentPlayer.pawnInCamp &&
    getSquare(currentPlayer.movementTrackPosition).type === 'climbTree'

  // Detect if the current resolveTrackAction is a moveCreature
  const isMoveCreaturePhase =
    gameState.turnPhase === 'resolveTrackAction' &&
    !currentPlayer.pawnInCamp &&
    getSquare(currentPlayer.movementTrackPosition).type === 'moveCreature'

  // Override validHexMoves when a creature is selected (show adjacent hexes as targets)
  const effectiveValidHexMoves = isMoveCreaturePhase && moveCreatureSelection && !moveCreatureSelection.targetHex
    ? getNeighbors(moveCreatureSelection.fromHex)
    : validHexMoves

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
    } else if (isMoveCreaturePhase) {
      if (!moveCreatureSelection) {
        // Step 1: select a creature
        const entry = Object.entries(gameState.creaturePositions).find(
          ([, pos]) => pos === hexId,
        )
        if (entry) {
          setMoveCreatureSelection({ creatureId: entry[0], fromHex: hexId })
        }
      } else if (!moveCreatureSelection.targetHex) {
        // Step 2: select target hex
        const neighbors = getNeighbors(moveCreatureSelection.fromHex)
        if (neighbors.includes(hexId)) {
          setMoveCreatureSelection({ ...moveCreatureSelection, targetHex: hexId })
        }
      }
    }
  }, [gameState, isClimbTreePhase, climbTreePeek, isMoveCreaturePhase, moveCreatureSelection, onDispatch])

  const handleResolveTrackAction = () => {
    if (isClimbTreePhase && climbTreePeek) {
      setClimbTreePeek(null)
    }
    if (isMoveCreaturePhase && moveCreatureSelection?.targetHex) {
      onDispatch({
        type: 'resolveTrackAction',
        choice: {
          type: 'moveCreature',
          creatureId: moveCreatureSelection.creatureId,
          targetHex: moveCreatureSelection.targetHex,
        },
      })
      setMoveCreatureSelection(null)
      return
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
        {visibleAdventure && (
          <AdventurePanel
            adventureId={visibleAdventure.id}
            title={visibleAdventure.name}
            frameNumber={currentPlayer.currentAdventureFrame}
            description={
              currentFrame?.description
                ?? `Your expedition is poised to enter ${visibleAdventure.name}.`
            }
            isActive={inAdventurePhase}
            isEnding={inAdventureEnd}
            pauseForCombat={inAdventureCombat}
            experienceCards={adventureCards}
            frames={visibleAdventure.frames}
            usefulTools={(visibleAdventure.usefulTools ?? []).map((toolId) => {
              const tool = TOOLS[toolId as keyof typeof TOOLS]
              return {
                name: tool?.name ?? toolId,
                owned: currentPlayer.tools.includes(toolId),
              }
            })}
            onStartAdventure={() => onDispatch({ type: 'skipToAdventure' })}
            onRollAdventureDie={onRollAdventureDie}
            onUseExperienceCard={(cardId) =>
              onDispatch({ type: 'useAdventureExperienceCard', cardId })}
            onEndAdventure={() => onDispatch({ type: 'endAdventure' })}
            artImageSrc={
              (inAdventurePhase || inAdventureEnd || inAdventureCombat) && currentPlayer.currentAdventureFrame > 0
                ? `/assets/adventures/${visibleAdventure.id}-${String(currentPlayer.currentAdventureFrame).padStart(2, '0')}.png`
                : undefined
            }
          />
        )}
        {/* Left panel: player info */}
        <PlayerPanel players={gameState.players} currentPlayerIndex={gameState.currentPlayerIndex} />

        {/* Center: Canvas board */}
        <BoardCanvas
          gameState={gameState}
          validTrackMoves={validTrackMoves}
          validHexMoves={effectiveValidHexMoves}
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
        trackSquareType={getSquare(currentPlayer.movementTrackPosition).type}
        pawnInCamp={currentPlayer.pawnInCamp}
        isMoveCreature={isMoveCreaturePhase}
        moveCreatureSelection={moveCreatureSelection}
        onCancelMoveCreature={() => setMoveCreatureSelection(null)}
        combatSubPhase={gameState.combatSubPhase}
        combatCreatureDieRoll={gameState.combatCreatureDieRoll}
        pendingCreatureAttack={gameState.pendingCreatureAttack}
        lastCombatResult={gameState.lastCombatResult}
        currentPlayer={currentPlayer}
        onRollCombatCreatureDie={onRollCombatCreatureDie}
        onFightCombat={onFightCombat}
        onContinueCombat={onContinueCombat}
      />

      {((gameState.turnPhase === 'chase' && gameState.chaseState) || chaseResult) && (
        <ChaseOverlay
          chaseState={gameState.turnPhase === 'chase' ? gameState.chaseState : null}
          chaseResult={chaseResult}
          onRollChaseDice={onRollChaseDice}
          onAutoResolve={onAutoResolveChase}
          onDismissResult={onDismissChaseResult}
        />
      )}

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
    adventureEnd: 'Adventure End',
    endTurn: 'End Turn',
  }
  return labels[phase] ?? phase
}
