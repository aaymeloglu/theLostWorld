/**
 * Dice display with CSS-rendered pips and roll animation.
 */

import { useState, useEffect } from 'react'
import styles from './DiceDisplay.module.css'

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
    <div className={`${styles.die} ${rolling ? styles.dieRolling : ''}`}>
      {[0, 1, 2].map((row) =>
        [0, 1, 2].map((col) => {
          const hasPip = pips.some(([r, c]) => r === row && c === col)
          return (
            <div
              key={`${row}-${col}`}
              className={hasPip ? styles.pip : styles.cell}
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
    <div className={styles.container}>
      <h4 className={styles.title}>Dice</h4>
      {diceRoll ? (
        <>
          <div className={styles.diceRow}>
            <Die value={diceRoll[0]} rolling={rolling} />
            <Die value={diceRoll[1]} rolling={rolling} />
          </div>
          <div className={styles.sum}>
            Sum: {diceRoll[0] + diceRoll[1]}
          </div>
        </>
      ) : (
        <div className={styles.placeholder}>
          {canRoll ? 'Ready to roll' : 'Waiting...'}
        </div>
      )}
    </div>
  )
}
