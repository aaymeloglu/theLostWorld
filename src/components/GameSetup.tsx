/**
 * Game setup screen — select player count, names, human/AI.
 */

import { useState } from 'react'
import type { GameSetupOptions, PlayerColor } from '../engine/gameState'
import { COLORS, FONTS, PLAYER_COLOR_MAP } from '../styles/theme'

const PLAYER_COLORS: PlayerColor[] = ['red', 'blue', 'green', 'yellow']
const COLOR_LABELS: Record<PlayerColor, string> = {
  red: 'Red',
  blue: 'Blue',
  green: 'Green',
  yellow: 'Yellow',
}

interface GameSetupProps {
  onStart: (options: GameSetupOptions) => void
  onBack: () => void
}

export function GameSetup({ onStart, onBack }: GameSetupProps) {
  const [playerCount, setPlayerCount] = useState(2)
  const [names, setNames] = useState(['Explorer 1', 'Explorer 2', 'Explorer 3', 'Explorer 4'])
  const [aiFlags, setAiFlags] = useState([false, true, true, true])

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
    })
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h2 style={styles.title}>Prepare Your Expedition</h2>

        <div style={styles.section}>
          <label style={styles.label}>Number of Expeditions</label>
          <div style={styles.countSelector}>
            {[1, 2, 3, 4].map((n) => (
              <button
                key={n}
                style={{
                  ...styles.countButton,
                  ...(playerCount === n ? styles.countButtonActive : {}),
                }}
                onClick={() => setPlayerCount(n)}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div style={styles.playerList}>
          {Array.from({ length: playerCount }, (_, i) => (
            <div key={i} style={styles.playerRow}>
              <div
                style={{
                  ...styles.colorDot,
                  background: PLAYER_COLOR_MAP[PLAYER_COLORS[i]],
                }}
              />
              <input
                style={styles.nameInput}
                value={names[i]}
                onChange={(e) => handleNameChange(i, e.target.value)}
                placeholder={`Expedition ${i + 1}`}
              />
              <span style={styles.colorLabel}>{COLOR_LABELS[PLAYER_COLORS[i]]}</span>
              <button
                style={{
                  ...styles.aiToggle,
                  ...(aiFlags[i] ? styles.aiToggleActive : {}),
                  ...(i === 0 ? { opacity: 0.4, cursor: 'not-allowed' } : {}),
                }}
                onClick={() => handleAiToggle(i)}
                disabled={i === 0}
              >
                {aiFlags[i] ? 'AI' : 'Human'}
              </button>
            </div>
          ))}
        </div>

        <div style={styles.buttonRow}>
          <button style={styles.backButton} onClick={onBack}>
            Back
          </button>
          <button style={styles.startButton} onClick={handleStart}>
            Start Expedition
          </button>
        </div>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    background: `linear-gradient(135deg, ${COLORS.darkBrown} 0%, #3d2b10 50%, ${COLORS.darkBrown} 100%)`,
    fontFamily: FONTS.body,
  },
  card: {
    background: `linear-gradient(to bottom, ${COLORS.parchmentLight}, ${COLORS.parchment})`,
    borderRadius: 8,
    padding: '48px 56px',
    maxWidth: 520,
    width: '90%',
    boxShadow: `0 8px 32px ${COLORS.shadow}`,
    border: `3px double ${COLORS.gold}`,
  },
  title: {
    fontFamily: FONTS.heading,
    fontSize: 28,
    color: COLORS.darkBrown,
    margin: '0 0 32px',
    textAlign: 'center',
    fontWeight: 400,
  },
  section: {
    marginBottom: 28,
  },
  label: {
    fontFamily: FONTS.heading,
    fontSize: 16,
    color: COLORS.gold,
    display: 'block',
    marginBottom: 10,
    textAlign: 'center',
  },
  countSelector: {
    display: 'flex',
    justifyContent: 'center',
    gap: 12,
  },
  countButton: {
    width: 48,
    height: 48,
    fontSize: 20,
    fontFamily: FONTS.heading,
    background: COLORS.parchmentDark,
    border: `2px solid ${COLORS.gold}`,
    borderRadius: 4,
    color: COLORS.darkBrown,
    cursor: 'pointer',
  },
  countButtonActive: {
    background: COLORS.darkBrown,
    color: COLORS.parchment,
  },
  playerList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    marginBottom: 32,
  },
  playerRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '8px 12px',
    background: 'rgba(255,255,255,0.3)',
    borderRadius: 4,
    border: `1px solid ${COLORS.goldLight}`,
  },
  colorDot: {
    width: 20,
    height: 20,
    borderRadius: '50%',
    flexShrink: 0,
    border: '2px solid rgba(0,0,0,0.2)',
  },
  nameInput: {
    flex: 1,
    fontFamily: FONTS.body,
    fontSize: 16,
    padding: '6px 10px',
    border: `1px solid ${COLORS.goldLight}`,
    borderRadius: 3,
    background: COLORS.parchmentLight,
    color: COLORS.darkBrown,
    outline: 'none',
  },
  colorLabel: {
    fontFamily: FONTS.body,
    fontSize: 14,
    color: COLORS.gold,
    width: 50,
    textAlign: 'center',
  },
  aiToggle: {
    fontFamily: FONTS.heading,
    fontSize: 13,
    padding: '4px 12px',
    border: `1px solid ${COLORS.gold}`,
    borderRadius: 3,
    background: COLORS.parchment,
    color: COLORS.darkBrown,
    cursor: 'pointer',
    minWidth: 60,
  },
  aiToggleActive: {
    background: COLORS.jungleGreen,
    color: COLORS.white,
    borderColor: COLORS.jungleGreen,
  },
  buttonRow: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 16,
  },
  backButton: {
    fontFamily: FONTS.heading,
    fontSize: 16,
    padding: '12px 28px',
    background: 'transparent',
    border: `2px solid ${COLORS.gold}`,
    borderRadius: 4,
    color: COLORS.darkBrown,
    cursor: 'pointer',
  },
  startButton: {
    fontFamily: FONTS.heading,
    fontSize: 16,
    padding: '12px 32px',
    background: `linear-gradient(to bottom, ${COLORS.darkBrown}, #1a0f00)`,
    color: COLORS.parchment,
    border: `2px solid ${COLORS.gold}`,
    borderRadius: 4,
    cursor: 'pointer',
    letterSpacing: 1,
    flex: 1,
  },
}
