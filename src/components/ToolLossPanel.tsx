/**
 * "Lose a Tool of its choice" (Pit Trap, Carnivorous Plant Patch; §6.12):
 * replaces the action bar until the expedition picks which Tool to give up.
 */

import type { PlayerState } from '../engine/gameState'
import { groupToolLots } from '../engine/tools'
import styles from './ToolLossPanel.module.css'

interface ToolLossPanelProps {
  player: PlayerState
  source: string
  onChoose: (toolIndex: number) => void
}

export function ToolLossPanel({ player, source, onChoose }: ToolLossPanelProps) {
  const rifleClips = (index: number) =>
    player.rifleAmmo[player.tools.slice(0, index).filter((id) => id === 'rifle').length] ?? 0

  return (
    <section className={styles.container} aria-label={`Lose a Tool to the ${source}`}>
      <span className={styles.prompt}>The {source}: choose a Tool to lose.</span>
      <div className={styles.options}>
        {groupToolLots(player.tools).map((lot) => {
          const clips = lot.toolIds[0] === 'rifle' ? rifleClips(lot.anchorIndex) : null
          return (
            <button key={lot.anchorIndex} className={styles.option} onClick={() => onChoose(lot.anchorIndex)}>
              {lot.label}
              {clips !== null && ` (${clips} ${clips === 1 ? 'clip' : 'clips'})`}
            </button>
          )
        })}
      </div>
    </section>
  )
}
