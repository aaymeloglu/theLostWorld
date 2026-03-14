/**
 * App shell — state-based view switching between menu, setup, and playing.
 */

import { useState } from 'react'
import { MainMenu } from './components/MainMenu'
import { GameSetup } from './components/GameSetup'
import { GameView } from './components/GameView'
import { useGameController } from './hooks/useGameController'
import type { GameSetupOptions } from './engine/gameState'
import './App.css'

type AppView = 'menu' | 'setup' | 'playing'

function App() {
  const [view, setView] = useState<AppView>('menu')
  const {
    gameState, startGame, dispatch, rollDice, loadGame, hasExistingSave,
    validTrackMoves, validHexMoves,
  } = useGameController()

  const handleNewGame = () => {
    setView('setup')
  }

  const handleStartGame = (options: GameSetupOptions) => {
    startGame(options)
    setView('playing')
  }

  const handleBackToMenu = () => {
    setView('menu')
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
      return <GameSetup onStart={handleStartGame} onBack={handleBackToMenu} />

    case 'playing':
      if (!gameState) {
        setView('menu')
        return null
      }
      return (
        <GameView
          gameState={gameState}
          validTrackMoves={validTrackMoves}
          validHexMoves={validHexMoves}
          onRollDice={rollDice}
          onDispatch={dispatch}
          onLoadGame={loadGame}
        />
      )
  }
}

export default App
