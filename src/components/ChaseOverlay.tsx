import { CREATURES, type CreatureId } from '../engine/creatures'
import type { ChaseState } from '../engine/gameState'
import { CHASE_TRACK_LENGTH, CHASE_SPECIAL_SPACES } from '../engine/combat'
import styles from './ChaseOverlay.module.css'

interface ChaseOverlayProps {
  chaseState: ChaseState
  onRollChaseDice: () => void
  onAutoResolve: () => void
}

export function ChaseOverlay({ chaseState, onRollChaseDice, onAutoResolve }: ChaseOverlayProps) {
  const creature = CREATURES[chaseState.pursuingCreatureId as CreatureId]
  const spaces = Array.from({ length: CHASE_TRACK_LENGTH + 1 }, (_, i) => i)

  return (
    <div className={styles.overlay}>
      <div className={styles.card}>
        <h2 className={styles.title}>Chase! Fleeing from {creature.name}</h2>

        <div className={styles.track}>
          {spaces.map((i) => {
            let spaceClass = styles.space
            let label = String(i)

            if (i === CHASE_SPECIAL_SPACES.shortcut) {
              spaceClass = `${styles.space} ${styles.spaceShortcut}`
              label = '+2'
            } else if (i === CHASE_SPECIAL_SPACES.dinosaurEncounter) {
              spaceClass = `${styles.space} ${styles.spaceDinosaur}`
              label = '!'
            } else if (i === CHASE_SPECIAL_SPACES.roughTerrain) {
              spaceClass = `${styles.space} ${styles.spaceRough}`
              label = '-1'
            } else if (i === CHASE_TRACK_LENGTH) {
              spaceClass = `${styles.space} ${styles.spaceCamp}`
              label = 'Camp'
            }

            const hasExpedition = chaseState.expeditionPosition === i
            const hasCreature = chaseState.creaturePosition === i

            return (
              <div key={i} className={spaceClass}>
                {label}
                {hasExpedition && <div className={styles.expeditionToken} />}
                {hasCreature && <div className={styles.creatureToken} />}
              </div>
            )
          })}
        </div>

        <div className={styles.roundInfo}>
          Expedition: space {chaseState.expeditionPosition} | {creature.name}: space {Math.max(0, chaseState.creaturePosition)}
        </div>

        <div className={styles.actions}>
          <button className={styles.actionButton} onClick={onRollChaseDice}>
            Roll to Flee
          </button>
          <button className={styles.autoResolveButton} onClick={onAutoResolve}>
            Auto-Resolve
          </button>
        </div>
      </div>
    </div>
  )
}
