/**
 * Dice display with CSS-rendered pips and roll animation.
 */

import { useState, useEffect } from 'react'
import { COLORS, FONTS } from '../styles/theme'

interface DiceDisplayProps {
  diceRoll: [number, number] | null
  onRoll: () => void
  canRoll: boolean
}

const PIP_POSITIONS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 2], [2, 0]],
  3: [[0, 2], [1, 1], [2, 0]],
  4: [[0, 0], [0, 2], [2, 0], [2, 2]],
  5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
  6: [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [2, 2]],
}

function Die({ value, rolling }: { value: number; rolling: boolean }) {
  const pips = PIP_POSITIONS[value] ?? []

  return (
    <div
      style={{
        ...dieStyles.die,
        ...(rolling ? dieStyles.rolling : {}),
      }}
    >
      {[0, 1, 2].map((row) =>
        [0, 1, 2].map((col) => {
          const hasPip = pips.some(([r, c]) => r === row && c === col)
          return (
            <div
              key={`${row}-${col}`}
              style={{
                ...dieStyles.cell,
                ...(hasPip ? dieStyles.pip : {}),
              }}
            />
          )
        }),
      )}
    </div>
  )
}

export function DiceDisplay({ diceRoll, onRoll, canRoll }: DiceDisplayProps) {
  const [rolling, setRolling] = useState(false)

  useEffect(() => {
    if (diceRoll) {
      setRolling(true)
      const timer = setTimeout(() => setRolling(false), 400)
      return () => clearTimeout(timer)
    }
  }, [diceRoll])

  return (
    <div style={styles.container}>
      <h4 style={styles.title}>Dice</h4>
      {diceRoll ? (
        <>
          <div style={styles.diceRow}>
            <Die value={diceRoll[0]} rolling={rolling} />
            <Die value={diceRoll[1]} rolling={rolling} />
          </div>
          <div style={styles.sum}>
            Sum: {diceRoll[0] + diceRoll[1]}
          </div>
        </>
      ) : (
        <div style={styles.placeholder}>
          {canRoll ? 'Ready to roll' : 'Waiting...'}
        </div>
      )}
    </div>
  )
}

const dieStyles: Record<string, React.CSSProperties> = {
  die: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gridTemplateRows: 'repeat(3, 1fr)',
    width: 52,
    height: 52,
    background: COLORS.parchmentLight,
    border: `2px solid ${COLORS.darkBrown}`,
    borderRadius: 6,
    padding: 4,
    boxShadow: `2px 2px 6px ${COLORS.shadow}`,
    transition: 'transform 0.4s',
    boxSizing: 'border-box',
  },
  rolling: {
    animation: 'none', // CSS animations need @keyframes; we simulate via state
    transform: 'rotate(360deg)',
  },
  cell: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
  },
  pip: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
}

// Add pseudo-element via a wrapper approach — use background for pip
Object.assign(dieStyles.pip, {
  background: `radial-gradient(circle, ${COLORS.darkBrown} 35%, transparent 36%)`,
  borderRadius: '50%',
})

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: '12px 0',
    textAlign: 'center',
  },
  title: {
    fontFamily: FONTS.heading,
    fontSize: 14,
    color: COLORS.gold,
    margin: '0 0 10px',
    fontWeight: 400,
  },
  diceRow: {
    display: 'flex',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 8,
  },
  sum: {
    fontFamily: FONTS.heading,
    fontSize: 18,
    color: COLORS.darkBrown,
  },
  placeholder: {
    fontFamily: FONTS.body,
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
    padding: 16,
  },
}
