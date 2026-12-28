/**
 * Game setup screen — select player count, names, human/AI.
 */

import { useState } from 'react'
import type { GameSetupOptions, PlayerColor } from '../engine/gameState'
import { PLAYER_COLOR_MAP } from '../styles/theme'
import styles from './GameSetup.module.css'

const PLAYER_COLORS: PlayerColor[] = ['red', 'blue', 'green', 'yellow']
const COLOR_LABELS: Record<PlayerColor, string> = {
  red: 'Red',
  blue: 'Blue',
  green: 'Green',
  yellow: 'Yellow',
}

interface GameSetupProps {
  initial?: GameSetupOptions | null
  onStart: (options: GameSetupOptions) => void
  onBack: () => void
}

export function GameSetup({ initial, onStart, onBack }: GameSetupProps) {
  const [playerCount, setPlayerCount] = useState(initial?.playerCount ?? 2)
  const [names, setNames] = useState(() => Array.from({ length: 4 }, (_, i) => initial?.playerNames?.[i] ?? `Explorer ${i + 1}`))
  const [aiFlags, setAiFlags] = useState(() => Array.from({ length: 4 }, (_, i) =>
    initial && i < initial.playerCount ? initial.aiPlayers.includes(i) : i !== 0))

  const handleNameChange = (index: number, name: string) => {
    setNames((prev) => {
      const next = [...prev]
      next[index] = name
      return next
    })
  }

  const handleAiToggle = (index: number) => {
    if (index === 0) return // Player 1 is always human
    setAiFlags((prev) => {
      const next = [...prev]
      next[index] = !next[index]
      return next
    })
  }

  const handleStart = () => {
    const aiPlayers = aiFlags
      .slice(0, playerCount)
      .map((isAI, i) => (isAI ? i : -1))
      .filter((i) => i >= 0)

    onStart({
      playerCount,
      aiPlayers,
      playerNames: names.slice(0, playerCount),
      solitaire: playerCount === 1,
    })
  }

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <h2 className={styles.title}>Prepare Your Expedition</h2>

        <div className={styles.section}>
          <label className={styles.label}>Number of Expeditions</label>
          <div className={styles.countSelector}>
            {[1, 2, 3, 4].map((n) => (
              <button
                key={n}
                className={`${styles.countButton} ${playerCount === n ? styles.countButtonActive : ''}`}
                onClick={() => setPlayerCount(n)}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.playerList}>
          {Array.from({ length: playerCount }, (_, i) => (
            <div key={i} className={styles.playerRow}>
              <div
                className={styles.colorDot}
                style={{ background: PLAYER_COLOR_MAP[PLAYER_COLORS[i]] }}
              />
              <input
                className={styles.nameInput}
                value={names[i]}
                onChange={(e) => handleNameChange(i, e.target.value)}
                placeholder={`Expedition ${i + 1}`}
              />
              <span className={styles.colorLabel}>{COLOR_LABELS[PLAYER_COLORS[i]]}</span>
              <button
                className={`${styles.aiToggle} ${aiFlags[i] ? styles.aiToggleActive : ''} ${i === 0 ? styles.aiToggleDisabled : ''}`}
                onClick={() => handleAiToggle(i)}
                disabled={i === 0}
              >
                {aiFlags[i] ? 'AI' : 'Human'}
              </button>
            </div>
          ))}
        </div>

        <div className={styles.buttonRow}>
          <button className={styles.backButton} onClick={onBack}>
            Back
          </button>
          <button className={styles.startButton} onClick={handleStart}>
            Start Expedition
          </button>
        </div>
      </div>
    </div>
  )
}
