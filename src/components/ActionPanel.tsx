/**
 * Phase-aware action buttons panel at the bottom of the game view.
 */

import { useEffect, useRef, useState } from 'react'
import type { GameState, TurnPhase, PlayerState } from '../engine/gameState'
import type { MovementTrackSquareType } from '../engine/board'
import { CREATURES, type CreatureId, type Creature } from '../engine/creatures'
import {
  calculateCreatureStrength,
  getExpeditionCombatDiceCount,
  type WeaponChoice,
} from '../engine/combat'
import { getExperienceCard } from '../engine/cards'
import { canUseAllyHere, getAllyUses } from '../engine/allies'
import type { ClimbTreePeek, MoveCreatureSelection } from './gameViewLogic'
import {
  toggleWeapon,
  isWeaponSelected,
  hasGasBombSelected,
} from './weaponToggleLogic'
import styles from './ActionPanel.module.css'
import type { ExperienceSpecialIntent } from '../engine/combatTypes'
import { ExperienceSpecialControls } from './ExperienceSpecialControls'
import { rollDice as rollMovementDice, rollSingleDie } from '../engine/dice'

const SQUARE_TYPE_LABELS: Record<MovementTrackSquareType, string> = {
  climbTree: 'Climb a Tree',
  findTrail: 'Find a Trail',
  moveCreature: 'Move a Creature',
  experience: 'Draw Experience Card',
  event: 'Draw Event Card',
  findTool: 'Find a Tool',
  start: 'Start',
}

interface ActionPanelProps {
  phase: TurnPhase
  onRollDice: (
    experienceSpecial?: ExperienceSpecialIntent,
    preparedRoll?: [number, number],
  ) => void
  onResolveTrackAction: () => void
  onEndTurn: () => void
  diceRoll: [number, number] | null
  automaticTrackMove?: boolean
  requiresSolitaireCreatureChoice?: boolean
  onSolitaireCreatureChoice?: (choice: 'indians' | 'apemen') => void
  isClimbTree?: boolean
  climbTreePeek?: ClimbTreePeek | null
  /** False once every Unexplored Site has been revealed. */
  climbTreeHasTargets?: boolean
  trackSquareType?: MovementTrackSquareType
  pawnInCamp?: boolean
  isMoveCreature?: boolean
  moveCreatureSelection?: MoveCreatureSelection | null
  moveCreatureAttackTargets?: Array<{ playerId: number; name: string }>
  onCancelMoveCreature?: () => void
  /** Creatures sharing the clicked hex, when the player must pick one to move. */
  moveCreatureChoices?: string[] | null
  onChooseCreature?: (creatureId: string) => void
  onMoveCreatureAttack?: (playerId: number, moveToTarget: boolean) => void
  expeditionAttackTargets?: Array<{ playerIndex: number; name: string }>
  onDeclareExpeditionAttack?: (playerIndex: number) => void
  tradePartners?: Array<{ playerIndex: number; name: string }>
  onOpenTrade?: (playerIndex: number) => void
  combatSubPhase?: 'creatureRoll' | 'weaponSelect' | 'result' | null
  combatCreatureDieRoll?: number | null
  pendingCreatureAttack?: { creatureId: string; playerIndex: number } | null
  combatCreatureIsHome?: boolean
  lastCombatResult?: GameState['lastCombatResult']
  currentPlayer?: PlayerState
  onRollCombatCreatureDie?: () => void
  onFightCombat?: (
    weaponChoices: WeaponChoice[],
    experienceSpecial?: ExperienceSpecialIntent,
    preparedRolls?: number[],
  ) => void
  onContinueCombat?: () => void
  /** When set, this seat is computer-controlled: show its status and hide the controls. */
  aiTurn?: { playerName: string; thinking: boolean } | null
  /** Told when movement dice are rolled but not yet used, and when they go away. */
  onMovementDiceShownChange?: (shown: boolean) => void
}

function creatureName(id: string): string {
  return CREATURES[id as CreatureId]?.name ?? id
}

function CombatWeaponSelect({ creature, creatureDieRoll, isHome, currentPlayer, onFight }: {
  creature: Creature
  creatureDieRoll: number
  isHome: boolean
  currentPlayer: PlayerState
  onFight: (
    weaponChoices: WeaponChoice[],
    experienceSpecial?: ExperienceSpecialIntent,
    preparedRolls?: number[],
  ) => void
}) {
  const [selectedWeapons, setSelectedWeapons] = useState<WeaponChoice[]>([])
  const [selectedExperienceSpecial, setSelectedExperienceSpecial] =
    useState<ExperienceSpecialIntent | null>(null)
  const [expeditionDieRolls, setExpeditionDieRolls] = useState<number[] | null>(null)

  const creatureBase = calculateCreatureStrength(creature, 0, isHome)
  const creatureTotal = calculateCreatureStrength(creature, creatureDieRoll, isHome)

  const toggle = (choice: WeaponChoice) => {
    setSelectedWeapons(prev => toggleWeapon(prev, choice))
    setExpeditionDieRolls(null)
    setSelectedExperienceSpecial(null)
  }

  const hasGasBomb = currentPlayer.tools.includes('gasBomb')
  const hasCraftedBow = currentPlayer.craftedBattleBonus !== null
  const totalDice = getExpeditionCombatDiceCount(selectedWeapons)
  const isGasBombSelected = hasGasBombSelected(selectedWeapons)

  return (
    <div className={styles.combatPanel}>
      <div className={styles.combatStrength}>
        <span>{creature.name}: {creatureTotal}</span>
        <span className={styles.strengthVs}>
          (base {creatureBase}{isHome ? ' at home' : ''} + roll {creatureDieRoll})
        </span>
      </div>

      {(currentPlayer.rifleAmmo.length > 0 || hasGasBomb || hasCraftedBow || currentPlayer.allies.length > 0) && (
        <div className={styles.weaponList}>
          {currentPlayer.rifleAmmo.map((ammo, i) => (
            <button
              key={`rifle-${i}`}
              className={styles.weaponToggle}
              data-selected={isWeaponSelected(selectedWeapons, { type: 'rifle', rifleIndex: i })}
              disabled={expeditionDieRolls !== null}
              onClick={() => toggle({ type: 'rifle', rifleIndex: i })}
            >
              Rifle ({ammo} clips)
            </button>
          ))}
          {hasGasBomb && (
            <button
              className={styles.weaponToggle}
              data-selected={isGasBombSelected}
              disabled={expeditionDieRolls !== null}
              onClick={() => toggle({ type: 'gasBomb' })}
            >
              Gas Bomb (auto-win)
            </button>
          )}
          {hasCraftedBow && (
            <button
              className={styles.weaponToggle}
              data-selected={isWeaponSelected(selectedWeapons, { type: 'craftedBow' })}
              disabled={expeditionDieRolls !== null}
              onClick={() => toggle({ type: 'craftedBow' })}
            >
              Bamboo Brake Bow ({currentPlayer.craftedBattleBonus?.remainingUses} uses)
            </button>
          )}
          {currentPlayer.allies.map((ally, i) => canUseAllyHere(currentPlayer, ally) && (
            <button
              key={`ally-${i}`}
              className={styles.weaponToggle}
              data-selected={isWeaponSelected(selectedWeapons, { type: 'ally', allyIndex: i })}
              disabled={expeditionDieRolls !== null}
              onClick={() => toggle({ type: 'ally', allyIndex: i })}
            >
              {ally} ({getAllyUses(currentPlayer, ally)} uses)
            </button>
          ))}
        </div>
      )}

      <div className={styles.dicePreview}>
        {isGasBombSelected ? 'Gas Bomb — automatic victory!' : `You will roll ${totalDice} ${totalDice === 1 ? 'die' : 'dice'}`}
      </div>

      {!isGasBombSelected && expeditionDieRolls && (
        <ExperienceSpecialControls
          player={currentPlayer}
          diceCount={totalDice}
          allowAdd
          selected={selectedExperienceSpecial}
          onSelect={setSelectedExperienceSpecial}
        />
      )}

      <button
        className={styles.actionButton}
        onClick={() => {
          if (isGasBombSelected) {
            onFight(selectedWeapons)
          } else if (!expeditionDieRolls) {
            setExpeditionDieRolls(Array.from({ length: totalDice }, () => rollSingleDie()))
          } else {
            onFight(selectedWeapons, selectedExperienceSpecial ?? undefined, expeditionDieRolls)
          }
        }}
      >
        {isGasBombSelected
          ? 'Use Gas Bomb'
          : expeditionDieRolls
            ? 'Resolve Battle'
            : `Roll ${totalDice} ${totalDice === 1 ? 'Die' : 'Dice'}`}
      </button>
      {expeditionDieRolls && (
        <div className={styles.dicePreview}>
          Rolled: {expeditionDieRolls.join(', ')} · weapons locked
        </div>
      )}
    </div>
  )
}

function MovementRoll({ player, onRoll, onDiceShownChange }: {
  player?: PlayerState
  onRoll: (
    experienceSpecial?: ExperienceSpecialIntent,
    preparedRoll?: [number, number],
  ) => void
  onDiceShownChange?: (shown: boolean) => void
}) {
  const [dice, setDice] = useState<[number, number] | null>(null)
  const [selected, setSelected] = useState<ExperienceSpecialIntent | null>(null)
  // Once the roll is on screen the player has committed to moving (§4), so the
  // parent withdraws "Have Adventure" until this roll is used.
  const onDiceShownChangeRef = useRef(onDiceShownChange)
  useEffect(() => {
    onDiceShownChangeRef.current = onDiceShownChange
  })
  useEffect(() => () => onDiceShownChangeRef.current?.(false), [])

  if (!dice) {
    return (
      <button
        className={styles.actionButton}
        onClick={() => {
          const roll = rollMovementDice()
          const canReroll = player && !player.cannotPlayTrackExperienceCards &&
            player.experienceCards.some((id) => getExperienceCard(id).specialAbility === 'reroll')
          if (!canReroll) {
            onRoll(undefined, roll)
            return
          }
          setDice(roll)
          onDiceShownChange?.(true)
        }}
      >
        Roll Dice
      </button>
    )
  }

  return (
    <div className={styles.combatPanel}>
      <div className={styles.dicePreview}>Rolled: {dice[0]} + {dice[1]}</div>
      {player && (
        <ExperienceSpecialControls
          player={player}
          diceCount={2}
          allowAdd={false}
          selected={selected}
          onSelect={setSelected}
        />
      )}
      <button
        className={styles.actionButton}
        onClick={() => onRoll(selected ?? undefined, dice)}
      >
        Use Roll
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
  automaticTrackMove,
  requiresSolitaireCreatureChoice,
  onSolitaireCreatureChoice,
  isClimbTree,
  climbTreePeek,
  climbTreeHasTargets = true,
  trackSquareType,
  pawnInCamp,
  isMoveCreature,
  moveCreatureSelection,
  moveCreatureAttackTargets = [],
  onCancelMoveCreature,
  moveCreatureChoices,
  onChooseCreature,
  onMoveCreatureAttack,
  expeditionAttackTargets = [],
  onDeclareExpeditionAttack,
  tradePartners = [],
  onOpenTrade,
  combatSubPhase,
  combatCreatureDieRoll,
  pendingCreatureAttack,
  combatCreatureIsHome,
  lastCombatResult,
  currentPlayer,
  onRollCombatCreatureDie,
  onFightCombat,
  onContinueCombat,
  aiTurn,
  onMovementDiceShownChange,
}: ActionPanelProps) {
  const renderContent = () => {
    if (aiTurn) {
      return (
        <div className={styles.instruction} role="status" aria-live="polite">
          {aiTurn.playerName} is {aiTurn.thinking ? 'thinking' : 'playing'}...
        </div>
      )
    }
    switch (phase) {
      case 'rollDice':
        return (
          <MovementRoll
            player={currentPlayer}
            onRoll={onRollDice}
            onDiceShownChange={onMovementDiceShownChange}
          />
        )

      case 'moveOnTrack':
        if (requiresSolitaireCreatureChoice) {
          return (
            <div className={styles.combatPanel}>
              <div className={styles.instruction}>
                A roll of 10 lets you choose which group moves before resolving the square.
              </div>
              <button
                className={styles.actionButton}
                onClick={() => onSolitaireCreatureChoice?.('indians')}
              >
                Move Indians
              </button>
              <button
                className={styles.actionButton}
                onClick={() => onSolitaireCreatureChoice?.('apemen')}
              >
                Move Apemen
              </button>
            </div>
          )
        }
        return (
          <div className={styles.instruction}>
            {automaticTrackMove ? 'Moving on the track' : 'Play an Event Card or select the highlighted square'}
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
          // Climbing is optional (§5.31), so the player can always move on —
          // and must be able to once no Unexplored Sites remain.
          return (
            <>
              <div className={styles.instruction}>
                {climbTreeHasTargets
                  ? 'Select an unexplored tile on the map to peek at'
                  : 'Every site has been explored — there is nothing left to see'}
              </div>
              <button className={styles.actionButton} onClick={onResolveTrackAction}>
                {climbTreeHasTargets ? "Don't Peek" : 'Continue'}
              </button>
            </>
          )
        }
        if (pawnInCamp) {
          return <div className={styles.instruction}>Track action skipped in Camp</div>
        }
        if (isMoveCreature) {
          if (!moveCreatureSelection && moveCreatureChoices?.length) {
            return (
              <>
                <div className={styles.instruction}>Which creature?</div>
                {moveCreatureChoices.map((creatureId) => (
                  <button
                    key={creatureId}
                    className={styles.actionButton}
                    onClick={() => onChooseCreature?.(creatureId)}
                  >
                    {creatureName(creatureId)}
                  </button>
                ))}
                <button className={styles.actionButton} onClick={onCancelMoveCreature}>
                  Cancel
                </button>
              </>
            )
          }
          if (!moveCreatureSelection) {
            // Moving a Creature is optional (§5.33).
            return (
              <>
                <div className={styles.instruction}>
                  Select a creature on the map to move
                </div>
                <button className={styles.actionButton} onClick={onResolveTrackAction}>
                  Don't Move a Creature
                </button>
              </>
            )
          }
          if (!moveCreatureSelection.targetHex) {
            return (
              <>
                <div className={styles.instruction}>
                  Moving <strong>{creatureName(moveCreatureSelection.creatureId)}</strong> — select an adjacent hex
                </div>
                {moveCreatureAttackTargets.map((target) => (
                  <button
                    key={target.playerId}
                    className={styles.actionButton}
                    onClick={() => onMoveCreatureAttack?.(target.playerId, false)}
                  >
                    Attack {target.name} Without Moving
                  </button>
                ))}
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
                Move Only
              </button>
              {moveCreatureAttackTargets.map((target) => (
                <button
                  key={target.playerId}
                  className={styles.actionButton}
                  onClick={() => onMoveCreatureAttack?.(target.playerId, true)}
                >
                  Move &amp; Attack {target.name}
                </button>
              ))}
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
          <>
            <button className={styles.actionButton} onClick={onEndTurn}>
              End Turn
            </button>
            {tradePartners.map((partner) => (
              <button
                key={`trade-${partner.playerIndex}`}
                className={styles.actionButton}
                onClick={() => onOpenTrade?.(partner.playerIndex)}
              >
                Trade with {partner.name}
              </button>
            ))}
            {expeditionAttackTargets.map((target) => (
              <button
                key={target.playerIndex}
                className={styles.actionButton}
                onClick={() => onDeclareExpeditionAttack?.(target.playerIndex)}
              >
                Attack {target.name}
              </button>
            ))}
          </>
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
              isHome={combatCreatureIsHome ?? false}
              currentPlayer={currentPlayer}
              onFight={onFightCombat}
            />
          )
        }

        if (combatSubPhase === 'result' && lastCombatResult?.avoided) {
          return (
            <div className={styles.combatPanel}>
              <div className={styles.outcomeDraw}>Attack Avoided!</div>
              <div className={styles.combatStrength}>
                <span>The {creature.name} cannot reach you in the crevices.</span>
              </div>
              <button className={styles.actionButton} onClick={onContinueCombat}>
                Continue
              </button>
            </div>
          )
        }

        if (combatSubPhase === 'result' && lastCombatResult?.summonedDefender) {
          const summoned = lastCombatResult.summonedDefender
          return (
            <div className={styles.combatPanel}>
              <div className={styles.outcomeDraw}>Attack Called Off!</div>
              <div className={styles.combatStrength}>
                <span>{creatureName(summoned.creatureId)}: {summoned.strength}</span>
                <span className={styles.strengthVs}>vs</span>
                <span>{creature.name}: {lastCombatResult.creatureStrength}</span>
              </div>
              <button className={styles.actionButton} onClick={onContinueCombat}>
                Continue
              </button>
            </div>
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

      case 'adventureEnd':
        return (
          <div className={styles.instruction}>
            Adventure ending — finish in the adventure panel
          </div>
        )

      case 'resolveEvent':
        return (
          <div className={styles.instruction}>
            Resolve the Event Card before continuing
          </div>
        )

      default:
        return null
    }
  }

  return (
    <div className={styles.container}>
      {renderContent()}
    </div>
  )
}
