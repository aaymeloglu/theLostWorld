/**
 * Scrollable game log styled as journal entries.
 */

import { useRef, useEffect } from 'react'
import { COLORS, FONTS } from '../styles/theme'

interface GameLogProps {
  entries: string[]
}

export function GameLog({ entries }: GameLogProps) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [entries.length])

  return (
    <div style={styles.container}>
      <h4 style={styles.title}>Expedition Journal</h4>
      <div style={styles.scrollArea}>
        {entries.length === 0 ? (
          <p style={styles.empty}>No entries yet...</p>
        ) : (
          entries.map((entry, i) => (
            <p key={i} style={styles.entry}>
              {entry}
            </p>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minHeight: 0,
  },
  title: {
    fontFamily: FONTS.heading,
    fontSize: 14,
    color: COLORS.gold,
    margin: '0 0 8px',
    fontWeight: 400,
  },
  scrollArea: {
    flex: 1,
    overflowY: 'auto',
    padding: '0 4px',
    minHeight: 0,
  },
  entry: {
    fontFamily: FONTS.body,
    fontSize: 13,
    color: COLORS.darkBrown,
    margin: '0 0 6px',
    padding: '4px 0',
    borderBottom: `1px solid rgba(139, 105, 20, 0.15)`,
    lineHeight: 1.4,
  },
  empty: {
    fontFamily: FONTS.body,
    fontSize: 13,
    color: '#999',
    fontStyle: 'italic',
    margin: 0,
  },
}
