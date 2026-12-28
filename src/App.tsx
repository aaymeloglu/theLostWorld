/**
 * App shell — state-based view switching between menu, setup, tool selection, and playing.
 */

import { useMemo, useState } from 'react'
import { MainMenu } from './components/MainMenu'
import { GameSetup } from './components/GameSetup'
import { ToolSelection } from './components/ToolSelection'
import { GameView } from './components/GameView'
import { useGameController } from './hooks/useGameController'
import { createDefaultAI } from './ai'
import { AI_DEFAULT_LOADOUT } from './engine/tools'
import { PLAYER_COLOR_MAP } from './styles/theme'
import { PLAYER_COLORS } from './engine/gameState'
import type { GameSetupOptions } from './engine/gameState'
import type { ToolId } from './engine/tools'

type AppView = 'menu' | 'setup' | 'toolSelection' | 'playing'

function App() {
  const [view, setView] = useState<AppView>('menu')
  const ai = useMemo(() => createDefaultAI(), [])
  const {
    gameState, startGame, dispatch, rollDice, rollAdventureDie,
    rollCombatCreatureDie, fightCombat, fightExpeditionCombat, continueCombat, rollChaseDice, autoResolveChase,
    dismissChaseResult, chaseResult,
    loadGame, exitGame, sessionId, hasExistingSave,
    validTrackMoves, validHexMoves, revealEvent,
    isAITurn, aiThinking,
  } = useGameController({ ai })

  const [pendingSetup, setPendingSetup] = useState<GameSetupOptions | null>(null)
  const [toolSelections, setToolSelections] = useState<ToolId[][]>([])
  const [currentSelectingPlayer, setCurrentSelectingPlayer] = useState(0)

  const handleNewGame = () => {
    setPendingSetup(null)
    setView('setup')
  }

  const handleStartGame = (options: GameSetupOptions) => {
    setPendingSetup(options)
    setToolSelections([])

    const aiSet = new Set(options.aiPlayers)
    const firstHuman = Array.from({ length: options.playerCount }, (_, i) => i)
      .find((i) => !aiSet.has(i))

    if (firstHuman === undefined) {
      const allDefaults = Array.from({ length: options.playerCount }, () => [...AI_DEFAULT_LOADOUT])
      startGame({ ...options, toolSelections: allDefaults })
      setView('playing')
    } else {
      setCurrentSelectingPlayer(firstHuman)
      setView('toolSelection')
    }
  }

  const handleToolConfirm = (picks: ToolId[]) => {
    if (!pendingSetup) return
    const aiSet = new Set(pendingSetup.aiPlayers)

    const newSelections = [...toolSelections]
    newSelections[currentSelectingPlayer] = picks

    let nextHuman: number | undefined
    for (let i = currentSelectingPlayer + 1; i < pendingSetup.playerCount; i++) {
      if (!aiSet.has(i)) {
        nextHuman = i
        break
      }
    }

    if (nextHuman !== undefined) {
      setToolSelections(newSelections)
      setCurrentSelectingPlayer(nextHuman)
    } else {
      const finalSelections: ToolId[][] = []
      for (let i = 0; i < pendingSetup.playerCount; i++) {
        finalSelections[i] = aiSet.has(i) ? [...AI_DEFAULT_LOADOUT] : newSelections[i]
      }
      startGame({ ...pendingSetup, toolSelections: finalSelections })
      setView('playing')
    }
  }

  const handleBackToMenu = () => {
    if (exitGame()) setView('menu')
  }

  switch (view) {
    case 'menu':
      return (
        <MainMenu
          onNewGame={handleNewGame}
          onLoadGame={(state) => {
            loadGame(state)
            setView('playing')
          }}
          hasExistingSave={hasExistingSave}
        />
      )

    case 'setup':
      return <GameSetup initial={pendingSetup} onStart={handleStartGame} onBack={handleBackToMenu} />

    case 'toolSelection': {
      if (!pendingSetup) {
        setView('menu')
        return null
      }
      const playerName = pendingSetup.playerNames?.[currentSelectingPlayer] ?? `Expedition ${currentSelectingPlayer + 1}`
      const playerColor = PLAYER_COLOR_MAP[PLAYER_COLORS[currentSelectingPlayer]]
      return (
        <ToolSelection
          key={currentSelectingPlayer}
          onBack={() => setView('setup')}
          playerName={playerName}
          playerColor={playerColor}
          onConfirm={handleToolConfirm}
        />
      )
    }

    case 'playing':
      if (!gameState) {
        setView('menu')
        return null
      }
      return (
        <GameView
          key={sessionId}
          gameState={gameState}
          validTrackMoves={validTrackMoves}
          validHexMoves={validHexMoves}
          revealEvent={revealEvent}
          onRollDice={rollDice}
          onRollAdventureDie={rollAdventureDie}
          onRollCombatCreatureDie={rollCombatCreatureDie}
          onFightCombat={fightCombat}
          onFightExpeditionCombat={fightExpeditionCombat}
          onContinueCombat={continueCombat}
          onRollChaseDice={rollChaseDice}
          onAutoResolveChase={autoResolveChase}
          chaseResult={chaseResult}
          onDismissChaseResult={dismissChaseResult}
          onDispatch={dispatch}
          onLoadGame={loadGame}
          onBackToMenu={handleBackToMenu}
          isAITurn={isAITurn}
          aiThinking={aiThinking}
        />
      )
  }
}

export default App
