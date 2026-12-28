import { useState } from 'react'
import { getToolMarkerName, TOOLS, SELECTABLE_TOOLS, type ToolId } from '../engine/tools'
import styles from './ToolSelection.module.css'

interface ToolSelectionProps {
  onBack: () => void
  playerName: string
  playerColor: string
  onConfirm: (picks: ToolId[]) => void
}

function getDisplayTools() {
  const display: { id: ToolId; name: string; category: string; isSet: boolean }[] = []

  for (const id of SELECTABLE_TOOLS) {
    const tool = TOOLS[id]
    display.push({
      id,
      name: getToolMarkerName(id),
      category: tool.category,
      isSet: Boolean(tool.setWith),
    })
  }

  return display
}

const DISPLAY_TOOLS = getDisplayTools()

export function ToolSelection({ onBack, playerName, playerColor, onConfirm }: ToolSelectionProps) {
  const [counts, setCounts] = useState<Partial<Record<ToolId, number>>>({})
  const displayTools = DISPLAY_TOOLS

  const totalPicks = Object.values(counts).reduce((sum, c) => sum + (c ?? 0), 0)

  const setCount = (toolId: ToolId, count: number) => {
    setCounts((prev) => ({ ...prev, [toolId]: count }))
  }

  const handleConfirm = () => {
    const picks: ToolId[] = []
    for (const [id, count] of Object.entries(counts)) {
      for (let i = 0; i < (count ?? 0); i++) {
        picks.push(id as ToolId)
      }
    }
    onConfirm(picks)
  }

  const isFull = totalPicks === 8
  const isOver = totalPicks > 8

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <h2 className={styles.title}>
          Outfit Your Expedition
        </h2>
        <p className={styles.subtitle} style={{ borderLeftColor: playerColor }}>
          {`${playerName}, choose 8 tools (up to 2 of each).`}
        </p>

        <div className={styles.toolGrid}>
          {displayTools.map((dt) => (
            <div key={dt.id} className={styles.toolRow}>
              <span className={styles.toolName}>
                {dt.name}
              </span>
              <span className={`${styles.toolCategory} ${dt.category === 'weapon' ? styles.toolCategoryWeapon : ''}`}>
                {dt.category}
              </span>
              <div className={styles.countSelector}>
                {[0, 1, 2].map((n) => (
                  <button
                    key={n}
                    className={`${styles.countBtn} ${(counts[dt.id] ?? 0) === n ? styles.countBtnActive : ''}`}
                    onClick={() => setCount(dt.id, n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className={styles.footer}>
          <button className={styles.backButton} onClick={onBack}>Back</button>
          <span className={`${styles.pickCount} ${isFull ? styles.pickCountFull : ''} ${isOver ? styles.pickCountOver : ''}`}>
            {totalPicks} / 8 tools
          </span>
          <button
            className={`${styles.confirmButton} ${!isFull || isOver ? styles.confirmButtonDisabled : ''}`}
            disabled={!isFull || isOver}
            onClick={handleConfirm}
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  )
}
