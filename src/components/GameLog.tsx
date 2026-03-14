/**
 * Scrollable game log styled as journal entries.
 */

import { useRef, useEffect } from 'react'
import styles from './GameLog.module.css'

interface GameLogProps {
  entries: string[]
}

export function GameLog({ entries }: GameLogProps) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [entries.length])

  return (
    <div className={styles.container}>
      <h4 className={styles.title}>Expedition Journal</h4>
      <div className={styles.scrollArea}>
        {entries.length === 0 ? (
          <p className={styles.empty}>No entries yet...</p>
        ) : (
          entries.map((entry, i) => (
            <p key={i} className={styles.entry}>
              {entry}
            </p>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
