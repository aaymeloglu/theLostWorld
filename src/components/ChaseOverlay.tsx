import { useState } from 'react'
import { CREATURES, type CreatureId } from '../engine/creatures'
import type { ChaseState, PlayerState } from '../engine/gameState'
import { CHASE_TRACK_LENGTH, CHASE_SPECIAL_SPACES } from '../engine/combat'
import type { ExperienceSpecialIntent } from '../engine/combatTypes'
import type { ChaseResult } from '../hooks/useGameController'
import { ExperienceSpecialControls } from './ExperienceSpecialControls'
import styles from './ChaseOverlay.module.css'
import { rollSingleDie } from '../engine/dice'

const SPACES = Array.from({ length: CHASE_TRACK_LENGTH + 1 }, (_, i) => i)

interface ChaseOverlayProps {
  chaseState: ChaseState | null
  chaseResult: ChaseResult | null
  fleeingPlayer: PlayerState | null
  onRollChaseDice: (
    experienceSpecial?: ExperienceSpecialIntent,
    preparedRolls?: { expeditionDieRoll: number; creatureDieRoll: number },
  ) => void
  onAutoResolve: () => void
  onDismissResult: () => void
}

export function ChaseOverlay({
  chaseState,
  chaseResult,
  fleeingPlayer,
  onRollChaseDice,
  onAutoResolve,
  onDismissResult,
}: ChaseOverlayProps) {
  const [rolls, setRolls] = useState<{
    expeditionDieRoll: number
    creatureDieRoll: number
  } | null>(null)
  const [selected, setSelected] = useState<ExperienceSpecialIntent | null>(null)
  if (chaseResult) {
    const creature = CREATURES[chaseResult.creatureId as CreatureId]
    const title =
      chaseResult.reason === 'camp'
        ? 'Escape! Back to Camp'
        : 'Dinosaur Encounter!'
    const message =
      chaseResult.reason === 'camp'
        ? `Your expedition outran the ${creature.name} and made it back to camp.`
        : `Fleeing the ${creature.name}, your expedition ran into another dinosaur and was driven back to camp.`

    return (
      <div className={styles.overlay}>
        <div className={styles.card}>
          <h2 className={styles.title}>{title}</h2>
          <p className={styles.resultMessage}>{message}</p>
          <p className={styles.resultMessage}>You will lose your next turn.</p>
          <div className={styles.actions}>
            <button className={styles.actionButton} onClick={onDismissResult}>
              OK
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (!chaseState) return null

  const creature = CREATURES[chaseState.pursuingCreatureId as CreatureId]

  return (
    <div className={styles.overlay}>
      <div className={styles.card}>
        <h2 className={styles.title}>Chase! Fleeing from {creature.name}</h2>

        <div className={styles.track}>
          {SPACES.map((i) => {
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
                {hasExpedition && (
                  <img
                    className={styles.expeditionToken}
                    src="/assets/pawns/chase-pawn.webp"
                    alt="Fleeing expedition"
                  />
                )}
                {hasCreature && <div className={styles.creatureToken} />}
              </div>
            )
          })}
        </div>

        <div className={styles.roundInfo}>
          Expedition: space {chaseState.expeditionPosition} | {creature.name}: space {Math.max(0, chaseState.creaturePosition)}
        </div>

        <div className={styles.actions}>
          <button
            className={styles.actionButton}
            onClick={() => {
              if (!rolls) {
                setRolls({
                  expeditionDieRoll: rollSingleDie(),
                  creatureDieRoll: rollSingleDie(),
                })
                return
              }
              onRollChaseDice(selected ?? undefined, rolls)
              setRolls(null)
              setSelected(null)
            }}
          >
            {rolls ? 'Resolve Chase Roll' : 'Roll to Flee'}
          </button>
          <button
            className={styles.autoResolveButton}
            onClick={onAutoResolve}
            disabled={rolls !== null}
          >
            Auto-Resolve
          </button>
        </div>
        {rolls && (
          <div className={styles.roundInfo}>
            Rolled — Expedition: {rolls.expeditionDieRoll} | Creature: {rolls.creatureDieRoll}
          </div>
        )}
        {fleeingPlayer && rolls && (
          <ExperienceSpecialControls
            player={fleeingPlayer}
            diceCount={1}
            allowAdd
            selected={selected}
            onSelect={setSelected}
          />
        )}
      </div>
    </div>
  )
}
