/**
 * Phase-aware action buttons panel at the bottom of the game view.
 */

import { useState } from 'react'
import type { TurnPhase, PlayerState } from '../engine/gameState'
import type { MovementTrackSquareType } from '../engine/board'
import { CREATURES, type CreatureId, type Creature } from '../engine/creatures'
import { calculateCreatureStrength, type WeaponChoice } from '../engine/combat'
import styles from './ActionPanel.module.css'

interface ClimbTreePeek {
  hexId: string
  tileName: string
  tileType: string
}

const SQUARE_TYPE_LABELS: Record<MovementTrackSquareType, string> = {
  climbTree: 'Climb a Tree',
  findTrail: 'Find a Trail',
  moveCreature: 'Move a Creature',
  experience: 'Draw Experience Card',
  event: 'Draw Event Card',
  findTool: 'Find a Tool',
  start: 'Start',
}

export interface MoveCreatureSelection {
  creatureId: string
  fromHex: string
  targetHex?: string
}

interface ActionPanelProps {
  phase: TurnPhase
  onRollDice: () => void
  onResolveTrackAction: () => void
  onEndTurn: () => void
  diceRoll: [number, number] | null
  isClimbTree?: boolean
  climbTreePeek?: ClimbTreePeek | null
  trackSquareType?: MovementTrackSquareType
  pawnInCamp?: boolean
  isMoveCreature?: boolean
  moveCreatureSelection?: MoveCreatureSelection | null
  onCancelMoveCreature?: () => void
  combatSubPhase?: 'creatureRoll' | 'weaponSelect' | 'result' | null
  combatCreatureDieRoll?: number | null
  pendingCreatureAttack?: { creatureId: string; playerIndex: number } | null
  lastCombatResult?: { outcome: 'win' | 'lose' | 'draw'; creatureStrength: number; expeditionStrength: number } | null
  currentPlayer?: PlayerState
  onRollCombatCreatureDie?: () => void
  onFightCombat?: (weaponChoices: WeaponChoice[]) => void
  onContinueCombat?: () => void
}

function creatureName(id: string): string {
  return CREATURES[id as CreatureId]?.name ?? id
}

function CombatWeaponSelect({ creature, creatureDieRoll, currentPlayer, onFight }: {
  creature: Creature
  creatureDieRoll: number
  currentPlayer: PlayerState
  onFight: (weaponChoices: WeaponChoice[]) => void
}) {
  const [selectedWeapons, setSelectedWeapons] = useState<WeaponChoice[]>([])

  const creatureTotal = calculateCreatureStrength(creature, creatureDieRoll)

  const toggleRifle = (rifleIndex: number) => {
    setSelectedWeapons(prev => {
      const existing = prev.findIndex(w => w.type === 'rifle' && w.rifleIndex === rifleIndex)
      if (existing >= 0) return prev.filter((_, i) => i !== existing)
      return [...prev, { type: 'rifle' as const, rifleIndex }]
    })
  }

  const toggleGasBomb = () => {
    setSelectedWeapons(prev => {
      const existing = prev.findIndex(w => w.type === 'gasBomb')
      if (existing >= 0) return prev.filter((_, i) => i !== existing)
      return [...prev, { type: 'gasBomb' as const }]
    })
  }

  const toggleAlly = (allyIndex: number) => {
    setSelectedWeapons(prev => {
      const existing = prev.findIndex(w => w.type === 'ally' && w.allyIndex === allyIndex)
      if (existing >= 0) return prev.filter((_, i) => i !== existing)
      return [...prev, { type: 'ally' as const, allyIndex }]
    })
  }

  const hasGasBomb = currentPlayer.tools.includes('gasBomb')
  const totalDice = 1 + selectedWeapons.length
  const isGasBombSelected = selectedWeapons.some(w => w.type === 'gasBomb')

  return (
    <div className={styles.combatPanel}>
      <div className={styles.combatStrength}>
        <span>{creature.name}: {creatureTotal}</span>
        <span className={styles.strengthVs}>(base {creature.strength} + roll {creatureDieRoll})</span>
      </div>

      {(currentPlayer.rifleAmmo.length > 0 || hasGasBomb || currentPlayer.allies.length > 0) && (
        <div className={styles.weaponList}>
          {currentPlayer.rifleAmmo.map((ammo, i) => (
            <button
              key={`rifle-${i}`}
              className={styles.weaponToggle}
              data-selected={selectedWeapons.some(w => w.type === 'rifle' && w.rifleIndex === i)}
              onClick={() => toggleRifle(i)}
            >
              Rifle ({ammo} clips)
            </button>
          ))}
          {hasGasBomb && (
            <button
              className={styles.weaponToggle}
              data-selected={isGasBombSelected}
              onClick={toggleGasBomb}
            >
              Gas Bomb (auto-win)
            </button>
          )}
          {currentPlayer.allies.map((ally, i) => (
            <button
              key={`ally-${i}`}
              className={styles.weaponToggle}
              data-selected={selectedWeapons.some(w => w.type === 'ally' && w.allyIndex === i)}
              onClick={() => toggleAlly(i)}
            >
              {ally}
            </button>
          ))}
        </div>
      )}

      <div className={styles.dicePreview}>
        {isGasBombSelected ? 'Gas Bomb — automatic victory!' : `You will roll ${totalDice} ${totalDice === 1 ? 'die' : 'dice'}`}
      </div>

      <button className={styles.actionButton} onClick={() => onFight(selectedWeapons)}>
        {selectedWeapons.length === 0 ? 'Fight Bare-Handed' : 'Fight!'}
      </button>
    </div>
  )
}

export function ActionPanel({
  phase,
  onRollDice,
  onResolveTrackAction,
  onEndTurn,
  diceRoll,
  isClimbTree,
  climbTreePeek,
  trackSquareType,
  pawnInCamp,
  isMoveCreature,
  moveCreatureSelection,
  onCancelMoveCreature,
  combatSubPhase,
  combatCreatureDieRoll,
  pendingCreatureAttack,
  lastCombatResult,
  currentPlayer,
  onRollCombatCreatureDie,
  onFightCombat,
  onContinueCombat,
}: ActionPanelProps) {
  const renderContent = () => {
    switch (phase) {
      case 'rollDice':
        return (
          <button className={styles.actionButton} onClick={onRollDice}>
            Roll Dice
          </button>
        )

      case 'moveOnTrack':
        return (
          <div className={styles.instruction}>
            Select your destination on the movement track
            {diceRoll && (
              <span className={styles.diceInfo}>
                {' '}(rolled {diceRoll[0] + diceRoll[1]})
              </span>
            )}
          </div>
        )

      case 'resolveTrackAction':
        if (isClimbTree && climbTreePeek) {
          return (
            <>
              <div className={styles.instruction}>
                You peeked and found: <strong>{climbTreePeek.tileName}</strong>
              </div>
              <button className={styles.actionButton} onClick={onResolveTrackAction}>
                Done Peeking
              </button>
            </>
          )
        }
        if (isClimbTree) {
          return (
            <div className={styles.instruction}>
              Select an unexplored tile on the map to peek at
            </div>
          )
        }
        if (pawnInCamp) {
          const label = trackSquareType ? SQUARE_TYPE_LABELS[trackSquareType] : 'Action'
          return (
            <>
              <div className={styles.instruction}>
                {label} — skipped while your pawn is in Camp
              </div>
              <button className={styles.actionButton} onClick={onResolveTrackAction}>
                Continue
              </button>
            </>
          )
        }
        if (isMoveCreature) {
          if (!moveCreatureSelection) {
            return (
              <div className={styles.instruction}>
                Select a creature on the map to move
              </div>
            )
          }
          if (!moveCreatureSelection.targetHex) {
            return (
              <>
                <div className={styles.instruction}>
                  Moving <strong>{creatureName(moveCreatureSelection.creatureId)}</strong> — select an adjacent hex
                </div>
                <button className={styles.actionButton} onClick={onCancelMoveCreature}>
                  Cancel
                </button>
              </>
            )
          }
          return (
            <>
              <div className={styles.instruction}>
                Move <strong>{creatureName(moveCreatureSelection.creatureId)}</strong> to {moveCreatureSelection.targetHex}?
              </div>
              <button className={styles.actionButton} onClick={onResolveTrackAction}>
                Confirm Move
              </button>
              <button className={styles.actionButton} onClick={onCancelMoveCreature}>
                Cancel
              </button>
            </>
          )
        }
        return (
          <button className={styles.actionButton} onClick={onResolveTrackAction}>
            {trackSquareType ? SQUARE_TYPE_LABELS[trackSquareType] : 'Resolve Action'}
          </button>
        )

      case 'moveOnPlateau':
        return (
          <div className={styles.instruction}>
            Move your pawn on the Lost World map
          </div>
        )

      case 'endTurn':
        return (
          <button className={styles.actionButton} onClick={onEndTurn}>
            End Turn
          </button>
        )

      case 'resolveEncounter':
        return (
          <div className={styles.instruction}>
            Resolving encounter...
          </div>
        )

      case 'combat': {
        if (!pendingCreatureAttack) {
          return <div className={styles.instruction}>Combat in progress...</div>
        }
        const creature = CREATURES[pendingCreatureAttack.creatureId as CreatureId]

        if (combatSubPhase === 'creatureRoll') {
          return (
            <div className={styles.combatPanel}>
              <div className={styles.instruction}>
                A wild <strong>{creature.name}</strong> attacks!
              </div>
              <button className={styles.actionButton} onClick={onRollCombatCreatureDie}>
                Reveal Creature Strength
              </button>
            </div>
          )
        }

        if (combatSubPhase === 'weaponSelect' && currentPlayer && onFightCombat) {
          return (
            <CombatWeaponSelect
              key={pendingCreatureAttack.creatureId}
              creature={creature}
              creatureDieRoll={combatCreatureDieRoll ?? 0}
              currentPlayer={currentPlayer}
              onFight={onFightCombat}
            />
          )
        }

        if (combatSubPhase === 'result' && lastCombatResult) {
          const outcomeLabel = lastCombatResult.outcome === 'win' ? 'Victory!'
            : lastCombatResult.outcome === 'draw' ? 'Stand Your Ground!'
            : 'Defeated!'
          const outcomeClass = lastCombatResult.outcome === 'win' ? styles.outcomeWin
            : lastCombatResult.outcome === 'draw' ? styles.outcomeDraw
            : styles.outcomeLose
          const buttonLabel = lastCombatResult.outcome === 'lose' ? 'Flee to Chase Track' : 'Continue'

          return (
            <div className={styles.combatPanel}>
              <div className={outcomeClass}>{outcomeLabel}</div>
              <div className={styles.combatStrength}>
                <span>{creature.name}: {lastCombatResult.creatureStrength}</span>
                <span className={styles.strengthVs}>vs</span>
                <span>Expedition: {lastCombatResult.expeditionStrength}</span>
              </div>
              <button className={styles.actionButton} onClick={onContinueCombat}>
                {buttonLabel}
              </button>
            </div>
          )
        }

        return <div className={styles.instruction}>Combat in progress...</div>
      }

      case 'chase':
        return (
          <div className={styles.instruction}>
            Chase sequence...
          </div>
        )

      case 'adventure':
        return (
          <div className={styles.instruction}>
            Adventure in progress...
          </div>
        )

      case 'adventureComplete':
        return (
          <div className={styles.instruction}>
            Adventure complete — finish in the adventure panel
          </div>
        )

      default:
        return null
    }
  }

  return (
    <div className={styles.container}>
      <span className={styles.phaseLabel}>Phase: {phase}</span>
      {renderContent()}
    </div>
  )
}
