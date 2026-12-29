/**
 * Main in-game layout: top bar, left panel, canvas, right panel, bottom action bar.
 */

import { useState, useCallback, useEffect } from 'react'
import type { GameState } from '../engine/gameState'
import type { TurnAction } from '../engine/turnMachine'
import type { RevealEvent, ChaseResult } from '../hooks/useGameController'
import type { Decision } from '../engine/decision'
import { getTileById } from '../engine/tiles'
import { getSquare } from '../engine/board'
import { BoardCanvas } from '../canvas/BoardCanvas'
import { PlayerPanel } from './PlayerPanel'
import { DiceDisplay } from './DiceDisplay'
import { GameLog } from './GameLog'
import { ActionPanel } from './ActionPanel'
import {
  isClimbTreePhase as computeIsClimbTreePhase,
  isMoveCreaturePhase as computeIsMoveCreaturePhase,
  getEffectiveValidHexMoves,
  getGameOverCopy,
  routeHexClick,
  planResolveTrackAction,
  type ClimbTreePeek,
  type MoveCreatureSelection,
} from './gameViewLogic'
import { AdventurePanel } from './AdventurePanel'
import { SaveLoadDialog } from './SaveLoadDialog'
import { RulesGuide } from './RulesGuide'
import { ChaseOverlay } from './ChaseOverlay'
import type { WeaponChoice } from '../hooks/useGameController'
import { PLAYER_COLOR_MAP } from '../styles/theme'
import { getAdventure } from '../engine/adventureData'
import { TOOLS } from '../engine/tools'
import { getAvailableAdventureId } from '../engine/adventures'
import { canPlayEventCardNow, getExperienceCard } from '../engine/cards'
import { canDeclareExpeditionAttack, isCreatureAtHome } from '../engine/combat'
import { EventResolutionPanel } from './EventResolutionPanel'
import { AdventureResolutionPanel } from './AdventureResolutionPanel'
import { ExpeditionCombatPanel } from './ExpeditionCombatPanel'
import { TradeDialog } from './TradeDialog'
import { TradeResponsePanel } from './TradeResponsePanel'
import { ToolLossPanel } from './ToolLossPanel'
import { getTradePartners } from '../engine/trading'
import { canCreatureAttackExpedition } from '../engine/trackActions'
import { getHexesWithUnexploredTiles } from '../engine/hexMovement'
import { getInteractionPlayerIndex } from '../engine/interaction'
import type { ExperienceSpecialIntent } from '../engine/combatTypes'
import { getForcedCreatureChoice } from '../engine/solitaire'
import styles from './GameView.module.css'

interface GameViewProps {
  gameState: GameState
  validTrackMoves: number[]
  validHexMoves: string[]
  revealEvent: RevealEvent | null
  onRollDice: (
    experienceSpecial?: ExperienceSpecialIntent,
    preparedRoll?: [number, number],
  ) => void
  onRollAdventureDie: () => void
  onRollCombatCreatureDie: () => void
  onFightCombat: (
    weaponChoices: WeaponChoice[],
    experienceSpecial?: ExperienceSpecialIntent,
    preparedRolls?: number[],
  ) => void
  onFightExpeditionCombat: (
    defenderWeapons: WeaponChoice[],
    attackerExperienceSpecial?: ExperienceSpecialIntent,
    defenderExperienceSpecial?: ExperienceSpecialIntent,
    preparedRolls?: { attackerDice: number[]; defenderDice: number[] },
  ) => void
  onContinueCombat: () => void
  onRollChaseDice: (
    experienceSpecial?: ExperienceSpecialIntent,
    preparedRolls?: { expeditionDieRoll: number; creatureDieRoll: number },
  ) => void
  onAutoResolveChase: () => void
  chaseResult: ChaseResult | null
  onDismissChaseResult: () => void
  onDispatch: (action: TurnAction) => void
  onLoadGame?: (state: GameState) => void
  onBackToMenu: () => void
  isAITurn?: boolean
  aiThinking?: boolean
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
  onFightExpeditionCombat,
  onContinueCombat,
  onRollChaseDice,
  onAutoResolveChase,
  chaseResult,
  onDismissChaseResult,
  onDispatch,
  onLoadGame,
  onBackToMenu,
  isAITurn = false,
  aiThinking = false,
}: GameViewProps) {
  const [showSaveLoad, setShowSaveLoad] = useState<'save' | 'load' | null>(null)
  const pending = gameState.pendingDecision
  const commit = (decision: Decision) => onDispatch({ type: 'commitDecision', decision })
  const [climbTreePeek, setClimbTreePeek] = useState<ClimbTreePeek | null>(() => {
    if (pending?.kind !== 'tree') return null
    const tile = getTileById(gameState.unexploredTileAssignments[pending.hexId])
    return { hexId: pending.hexId, tileName: tile.name, tileType: tile.type }
  })
  const [moveCreatureSelection, setMoveCreatureSelection] = useState<MoveCreatureSelection | null>(null)
  const [creatureChoices, setCreatureChoices] = useState<{ hexId: string; creatureIds: string[] } | null>(null)
  const [tradePartnerIndex, setTradePartnerIndex] = useState<number | null>(null)
  const [movementDiceShown, setMovementDiceShown] = useState(pending?.kind === 'movement')
  const currentPlayer = gameState.players[gameState.currentPlayerIndex]
  const playerColor = PLAYER_COLOR_MAP[currentPlayer.color]
  const activeAdventureId = currentPlayer.currentAdventure
  const inAdventurePhase = gameState.turnPhase === 'adventure'
  const inAdventureEnd = gameState.turnPhase === 'adventureEnd'
  const inAdventureResolution = gameState.turnPhase === 'resolveAdventure'
  const inAdventureCombat = gameState.turnPhase === 'combat' && activeAdventureId != null
  const showAdventurePanel = inAdventurePhase || inAdventureEnd || inAdventureResolution || inAdventureCombat
  const availableAdventureId = gameState.turnPhase === 'rollDice'
    ? getAvailableAdventureId(gameState, gameState.currentPlayerIndex)
    : null
  const visibleAdventureId = showAdventurePanel ? activeAdventureId : availableAdventureId
  const visibleAdventure = visibleAdventureId ? getAdventure(visibleAdventureId) : null
  const currentFrame = (inAdventurePhase || inAdventureEnd || inAdventureResolution || inAdventureCombat) && activeAdventureId && currentPlayer.currentAdventureFrame > 0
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
  const combatPlayer = gameState.pendingCreatureAttack
    ? gameState.players[gameState.pendingCreatureAttack.playerIndex] ?? currentPlayer
    : currentPlayer
  const interactionPlayerIndex = getInteractionPlayerIndex(gameState)
  const aiStatus = isAITurn
    ? { playerName: gameState.players[interactionPlayerIndex].name, thinking: aiThinking }
    : null
  // The expedition whose details this screen shows in full: the seat making the
  // current decision, or while a computer seat decides, the next human seat, so
  // the AI's hidden cards are never on show and never playable from here.
  const viewerIndex = getViewerIndex(gameState, interactionPlayerIndex)
  const viewerIsHuman = !gameState.players[viewerIndex].isAI
  const moveCreatureFinalHex = moveCreatureSelection?.targetHex ?? moveCreatureSelection?.fromHex
  // Another player's expedition in the Creature's final hex, not allied with
  // the Indians or Apemen doing the attacking (§8.1B, §8.53).
  const moveCreatureAttackTargets = moveCreatureSelection && moveCreatureFinalHex
    ? gameState.players
        .filter((_, candidateIndex) => canCreatureAttackExpedition(
          gameState,
          moveCreatureSelection.creatureId,
          candidateIndex,
          gameState.currentPlayerIndex,
          moveCreatureFinalHex,
        ))
        .map((candidate) => ({ playerId: candidate.id, name: candidate.name }))
    : []
  const expeditionAttackTargets = gameState.turnPhase === 'endTurn'
    ? gameState.players.flatMap((candidate, candidateIndex) =>
        canDeclareExpeditionAttack(gameState, gameState.currentPlayerIndex, candidateIndex)
          ? [{ playerIndex: candidateIndex, name: candidate.name }]
          : [],
      )
    : []
  const tradePartners = getTradePartners(gameState).map((partnerIndex) => ({
    playerIndex: partnerIndex,
    name: gameState.players[partnerIndex].name,
  }))
  const requiresSolitaireCreatureChoice = Boolean(
    gameState.solitaire &&
    gameState.turnPhase === 'moveOnTrack' &&
    gameState.currentDiceRoll &&
    gameState.currentDiceRoll[0] + gameState.currentDiceRoll[1] === 10 &&
    getForcedCreatureChoice(gameState) === null,
  )

  // Leave a brief view of the roll and destination, but only wait for input
  // when a human can make a decision. Never advance a computer seat here.
  const canAdvance = !isAITurn && !currentPlayer.isAI && !gameState.gameOver &&
    !gameState.pendingEventResolution && !gameState.pendingToolLoss &&
    !gameState.pendingTrade && !gameState.pendingAdventureResolution
  const automaticSquare = canAdvance && gameState.turnPhase === 'moveOnTrack' &&
    validTrackMoves.length === 1 && !requiresSolitaireCreatureChoice &&
    !currentPlayer.eventCards.some((id) => canPlayEventCardNow(gameState, gameState.currentPlayerIndex, id))
    ? validTrackMoves[0] : undefined
  const skipCampAction = canAdvance && gameState.turnPhase === 'resolveTrackAction' && currentPlayer.pawnInCamp
  useEffect(() => {
    if (showSaveLoad || (automaticSquare === undefined && !skipCampAction)) return
    const timer = window.setTimeout(() => {
      if (automaticSquare !== undefined) onDispatch({ type: 'moveOnTrack', targetSquare: automaticSquare })
      else onDispatch({ type: 'resolveTrackAction' })
    }, skipCampAction ? 450 : 350)
    return () => window.clearTimeout(timer)
  }, [automaticSquare, skipCampAction, showSaveLoad, onDispatch])

  const isClimbTreePhase = computeIsClimbTreePhase(gameState, currentPlayer)
  const isMoveCreaturePhase = computeIsMoveCreaturePhase(gameState, currentPlayer)
  const effectiveValidHexMoves = getEffectiveValidHexMoves(
    isMoveCreaturePhase,
    moveCreatureSelection,
    validHexMoves,
  )

  const handleTrackSquareClick = (index: number) => {
    if (isAITurn) return
    if (gameState.turnPhase === 'moveOnTrack' && automaticSquare === undefined &&
        !requiresSolitaireCreatureChoice && validTrackMoves.includes(index)) {
      onDispatch({ type: 'moveOnTrack', targetSquare: index })
    }
  }

  const handleSolitaireCreatureChoice = (choice: 'indians' | 'apemen') => {
    const targetSquare = validTrackMoves[0]
    if (targetSquare === undefined) return
    onDispatch({ type: 'moveOnTrack', targetSquare, solitaireCreatureChoice: choice })
  }

  const handleHexClick = useCallback((hexId: string) => {
    if (isAITurn) return
    if (gameState.pendingEventResolution?.kind === 'forcedExpeditionMovement') {
      onDispatch({
        type: 'resolveEvent',
        action: { type: 'resolveForcedExpeditionMovement', targetHex: hexId },
      })
      return
    }
    const action = routeHexClick(
      {
        gameState,
        isClimbTreePhase,
        isMoveCreaturePhase,
        climbTreePeek,
        moveCreatureSelection,
      },
      hexId,
    )
    switch (action.kind) {
      case 'moveOnPlateau':
        onDispatch({ type: 'moveOnPlateau', targetHex: action.targetHex })
        return
      case 'setClimbTreePeek':
        onDispatch({ type: 'commitDecision', decision: { kind: 'tree', hexId } })
        setClimbTreePeek(action.peek)
        return
      case 'setMoveCreatureSelection':
        setCreatureChoices(null)
        setMoveCreatureSelection(action.selection)
        return
      case 'chooseCreatureInHex':
        setCreatureChoices({ hexId: action.hexId, creatureIds: action.creatureIds })
        return
      case 'none':
        return
    }
  }, [gameState, isAITurn, isClimbTreePhase, climbTreePeek, isMoveCreaturePhase, moveCreatureSelection, onDispatch])

  const handleResolveTrackAction = () => {
    const steps = planResolveTrackAction(
      isClimbTreePhase,
      climbTreePeek,
      isMoveCreaturePhase,
      moveCreatureSelection,
    )
    for (const step of steps) {
      switch (step.kind) {
        case 'clearClimbTreePeek':
          setClimbTreePeek(null)
          break
        case 'confirmCreatureMove':
          onDispatch({
            type: 'resolveTrackAction',
            choice: {
              type: 'moveCreature',
              creatureId: step.creatureId,
              targetHex: step.targetHex,
            },
          })
          setMoveCreatureSelection(null)
          break
        case 'defaultResolve':
          onDispatch({ type: 'resolveTrackAction' })
          break
      }
    }
  }

  const handleEndTurn = () => {
    onDispatch({ type: 'endTurn' })
  }

  const handleMoveCreatureAttack = (playerId: number, moveToTarget: boolean) => {
    if (!moveCreatureSelection) return
    onDispatch({
      type: 'resolveTrackAction',
      choice: {
        type: 'moveCreature',
        creatureId: moveCreatureSelection.creatureId,
        targetHex: moveToTarget ? moveCreatureSelection.targetHex : undefined,
        attackExpeditionId: playerId,
      },
    })
    setMoveCreatureSelection(null)
  }

  if (gameState.gameOver) {
    const outcomeCopy = getGameOverCopy(gameState)

    return (
      <main className={styles.gameOverView} aria-labelledby="game-over-title">
        <section className={styles.gameOverCard}>
          <span className={styles.gameOverEyebrow}>{outcomeCopy.eyebrow}</span>
          <h1 id="game-over-title">{outcomeCopy.title}</h1>
          <p className={styles.gameOverSummary}>{outcomeCopy.summary}</p>
          <table className={styles.finalScores}>
            <caption>Final scores</caption>
            <thead>
              <tr>
                <th scope="col">Expedition</th>
                <th scope="col">Victory Points</th>
              </tr>
            </thead>
            <tbody>
              {gameState.players.map((player) => (
                <tr key={player.id} className={player.id === gameState.winnerId ? styles.winner : undefined}>
                  <th scope="row">{player.name}</th>
                  <td>{player.victoryPoints}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button className={styles.backToMenuButton} onClick={onBackToMenu}>
            Back to Main Menu
          </button>
        </section>
      </main>
    )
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
          <button className={styles.saveLoadButton} onClick={onBackToMenu}>Menu</button>
          <RulesGuide className={styles.saveLoadButton} />
          <button
            className={styles.saveLoadButton}
            onClick={() => setShowSaveLoad('save')}
          >
            Save Game
          </button>
          <button
            className={styles.saveLoadButton}
            onClick={() => setShowSaveLoad('load')}
          >
            Load Game
          </button>
        </div>
      </div>

      {revealEvent && (
        <div
          className={`${styles.revealBanner} ${revealEvent.variant === 'event-bad' ? styles.revealBannerBad : revealEvent.variant === 'event-good' ? styles.revealBannerGood : ''}`}
          role="status"
          aria-live="polite"
        >
          {revealEvent.imageUrl && (
            <img className={styles.revealImage} src={revealEvent.imageUrl} alt="" />
          )}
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
                ?? (gameState.turnPhase !== 'rollDice' || isAITurn || movementDiceShown
                  ? `${currentPlayer.name} is at ${visibleAdventure.name}.`
                  : 'Take this adventure instead of rolling for the track.')
            }
            isActive={inAdventurePhase && !isAITurn}
            isEnding={inAdventureEnd && !isAITurn}
            canStartAdventure={gameState.turnPhase === 'rollDice' && !isAITurn && !movementDiceShown}
            pauseForCombat={inAdventureCombat}
            pauseForChoice={inAdventureResolution}
            experienceCards={adventureCards}
            moveRequirement={currentPlayer.adventureMoveRequirement}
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
                ? `/assets/adventures/${visibleAdventure.id}-${String(currentPlayer.currentAdventureFrame).padStart(2, '0')}.webp`
                : undefined
            }
          />
        )}
        {/* Left panel: player info */}
        <PlayerPanel
          key={interactionPlayerIndex}
          players={gameState.players}
          currentPlayerIndex={viewerIndex}
          canInspectCards={viewerIsHuman}
          canPlayEventCard={(cardId) =>
            !pending && canPlayEventCardNow(gameState, viewerIndex, cardId)}
          onPlayEventCard={isAITurn ? undefined : (cardId) => onDispatch({
            type: 'playEventCard',
            cardId,
            playerIndex: viewerIndex,
          })}
        />

        {/* Center: Canvas board */}
        <BoardCanvas
          gameState={gameState}
          validTrackMoves={validTrackMoves}
          validHexMoves={effectiveValidHexMoves}
          peekedHexId={isClimbTreePhase ? climbTreePeek?.hexId : undefined}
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
      {gameState.pendingToolLoss && !isAITurn ? (
        <ToolLossPanel
          player={gameState.players[gameState.pendingToolLoss.playerIndex]}
          source={gameState.pendingToolLoss.source}
          onChoose={(toolIndex) => onDispatch({ type: 'chooseToolLoss', toolIndex })}
        />
      ) : gameState.pendingExpeditionCombat ? (
        <ExpeditionCombatPanel
          gameState={gameState}
          onCommit={commit}
          onSelectAttackerWeapons={(weaponChoices) =>
            onDispatch({
              type: 'selectExpeditionAttackerWeapons',
              weaponChoices,
            })}
          onResolveCombat={onFightExpeditionCombat}
          onChooseLoot={(choice) =>
            onDispatch({ type: 'chooseExpeditionCombatLoot', choice })}
          onContinue={() => onDispatch({ type: 'continueExpeditionCombat' })}
          waitingFor={aiStatus}
        />
      ) : gameState.pendingTrade && !isAITurn ? (
        <TradeResponsePanel
          gameState={gameState}
          onRespond={(accept, experienceCardIds) =>
            onDispatch({ type: 'respondToTrade', accept, experienceCardIds })}
          onWithdraw={() => onDispatch({ type: 'cancelTrade' })}
        />
      ) : gameState.turnPhase === 'resolveEvent' && !isAITurn ? null : <ActionPanel
        pending={pending}
        onCommit={commit}
        phase={gameState.turnPhase}
        onRollDice={onRollDice}
        onResolveTrackAction={handleResolveTrackAction}
        onEndTurn={handleEndTurn}
        diceRoll={gameState.currentDiceRoll}
        automaticTrackMove={automaticSquare !== undefined}
        requiresSolitaireCreatureChoice={requiresSolitaireCreatureChoice}
        onSolitaireCreatureChoice={handleSolitaireCreatureChoice}
        isClimbTree={isClimbTreePhase}
        climbTreePeek={climbTreePeek}
        climbTreeHasTargets={isClimbTreePhase && getHexesWithUnexploredTiles(gameState).length > 0}
        trackSquareType={getSquare(currentPlayer.movementTrackPosition).type}
        pawnInCamp={currentPlayer.pawnInCamp}
        isMoveCreature={isMoveCreaturePhase}
        moveCreatureSelection={moveCreatureSelection}
        moveCreatureAttackTargets={moveCreatureAttackTargets}
        onCancelMoveCreature={() => {
          setMoveCreatureSelection(null)
          setCreatureChoices(null)
        }}
        moveCreatureChoices={isMoveCreaturePhase && !moveCreatureSelection ? creatureChoices?.creatureIds ?? null : null}
        onChooseCreature={(creatureId) => {
          if (!creatureChoices) return
          setMoveCreatureSelection({ creatureId, fromHex: creatureChoices.hexId })
          setCreatureChoices(null)
        }}
        onMoveCreatureAttack={handleMoveCreatureAttack}
        expeditionAttackTargets={expeditionAttackTargets}
        onDeclareExpeditionAttack={(defenderIndex) =>
          onDispatch({ type: 'declareExpeditionAttack', defenderIndex })}
        tradePartners={tradePartners}
        onOpenTrade={setTradePartnerIndex}
        combatSubPhase={gameState.combatSubPhase}
        combatCreatureDieRoll={gameState.combatCreatureDieRoll}
        pendingCreatureAttack={gameState.pendingCreatureAttack}
        combatCreatureIsHome={
          gameState.pendingCreatureAttack
            ? isCreatureAtHome(gameState, gameState.pendingCreatureAttack.creatureId)
            : false
        }
        lastCombatResult={gameState.lastCombatResult}
        currentPlayer={combatPlayer}
        onRollCombatCreatureDie={onRollCombatCreatureDie}
        onFightCombat={onFightCombat}
        onContinueCombat={onContinueCombat}
        aiTurn={aiStatus}
        onMovementDiceShownChange={setMovementDiceShown}
      />}

      {!isAITurn && ((gameState.turnPhase === 'chase' && gameState.chaseState) || chaseResult) && (
        <ChaseOverlay
          pending={pending}
          onCommit={commit}
          chaseState={gameState.turnPhase === 'chase' ? gameState.chaseState : null}
          chaseResult={chaseResult}
          fleeingPlayer={gameState.chaseState
            ? gameState.players[gameState.chaseState.fleeingPlayerId] ?? null
            : null}
          onRollChaseDice={onRollChaseDice}
          onAutoResolve={onAutoResolveChase}
          onDismissResult={onDismissChaseResult}
          onAbandonItem={(choice) => onDispatch({ type: 'abandonChaseItem', choice })}
        />
      )}

      {tradePartnerIndex !== null && tradePartners.some((partner) => partner.playerIndex === tradePartnerIndex) && !isAITurn && (
        <TradeDialog
          gameState={gameState}
          partnerIndex={tradePartnerIndex}
          onPropose={(offer) => {
            setTradePartnerIndex(null)
            onDispatch({ type: 'proposeTrade', offer })
          }}
          onClose={() => setTradePartnerIndex(null)}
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

      {/* A computer seat resolves its own cards; its choices (and, for Tallest
          Tree, the tiles it sees) stay off this screen. */}
      {gameState.pendingEventResolution && !isAITurn && (
        <EventResolutionPanel
          key={gameState.pendingEventResolution.cardId}
          gameState={gameState}
          onCommit={commit}
          onResolve={(action) => onDispatch({ type: 'resolveEvent', action })}
        />
      )}

      {gameState.pendingAdventureResolution && !isAITurn && (
        <AdventureResolutionPanel
          key={`${gameState.pendingAdventureResolution.adventureId}-${gameState.pendingAdventureResolution.frameNumber}`}
          gameState={gameState}
          onResolve={(action) => onDispatch({ type: 'resolveAdventureChoice', action })}
        />
      )}
    </div>
  )
}

/**
 * The seat whose full details this screen shows: the deciding seat if it is
 * human, otherwise the next human seat in turn order. With no human seats the
 * deciding seat is shown, with its cards kept closed.
 */
function getViewerIndex(state: GameState, interactionPlayerIndex: number): number {
  const count = state.players.length
  for (let offset = 0; offset < count; offset++) {
    const index = (interactionPlayerIndex + offset) % count
    if (!state.players[index].isAI) return index
  }
  return interactionPlayerIndex
}

function formatPhase(phase: string): string {
  const labels: Record<string, string> = {
    rollDice: 'Roll Dice',
    moveOnTrack: 'Move on Track',
    resolveTrackAction: 'Track Action',
    moveOnPlateau: 'Move on Plateau',
    combat: 'Combat',
    chase: 'Chase',
    adventure: 'Adventure',
    adventureEnd: 'End of Adventure',
    resolveAdventure: 'Adventure',
    resolveEvent: 'Event Card',
    endTurn: 'End Turn',
  }
  return labels[phase] ?? phase
}
