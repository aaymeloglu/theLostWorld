import { useState } from 'react'
import { TOOLS, SELECTABLE_TOOLS, type ToolId } from '../engine/tools'
import styles from './ToolSelection.module.css'

interface ToolSelectionProps {
  playerName: string
  playerColor: string
  onConfirm: (picks: ToolId[]) => void
}

/**
 * Build a display list of tools. Set partners are merged into one row.
 */
function getDisplayTools() {
  const seen = new Set<ToolId>()
  const display: { id: ToolId; name: string; category: string; isSet: boolean }[] = []

  for (const id of SELECTABLE_TOOLS) {
    if (seen.has(id)) continue
    const tool = TOOLS[id]

    if (tool.setWith && SELECTABLE_TOOLS.includes(tool.setWith)) {
      const partner = TOOLS[tool.setWith]
      seen.add(id)
      seen.add(tool.setWith)
      display.push({
        id,
        name: `${tool.name} & ${partner.name}`,
        category: tool.category,
        isSet: true,
      })
    } else {
      seen.add(id)
      display.push({
        id,
        name: tool.name,
        category: tool.category,
        isSet: false,
      })
    }
  }

  return display
}

const DISPLAY_TOOLS = getDisplayTools()

export function ToolSelection({ playerName, playerColor, onConfirm }: ToolSelectionProps) {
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
        <p className={styles.subtitle}>
          <span style={{ color: playerColor, fontWeight: 'bold' }}>{playerName}</span>
          {' \u2014 select 8 tools (max 2 of each)'}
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
