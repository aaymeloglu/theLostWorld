import type { Decision } from '../engine/decision'
import { useState } from 'react'
import {
  getExpeditionCombatDiceCount,
  getExpeditionCombatLootOptions,
  type ExpeditionCombatLootChoice,
  type WeaponChoice,
} from '../engine/combat'
import { getEventCard } from '../engine/cards'
import type { GameState, PlayerState } from '../engine/gameState'
import { getToolMarkerName, type ToolId } from '../engine/tools'
import { canUseAllyHere, getAllyUses } from '../engine/allies'
import { isWeaponSelected, toggleWeapon } from './weaponToggleLogic'
import styles from './ExpeditionCombatPanel.module.css'
import type { ExperienceSpecialIntent } from '../engine/combatTypes'
import { ExperienceSpecialControls } from './ExperienceSpecialControls'
import { rollSingleDie } from '../engine/dice'

interface PreparedExpeditionRolls {
  attackerDice: number[]
  defenderDice: number[]
}

interface ExpeditionCombatPanelProps {
  onCommit?: (decision: Decision) => void
  gameState: GameState
  onSelectAttackerWeapons: (weapons: WeaponChoice[]) => void
  onResolveCombat: (
    defenderWeapons: WeaponChoice[],
    attackerExperienceSpecial?: ExperienceSpecialIntent,
    defenderExperienceSpecial?: ExperienceSpecialIntent,
    preparedRolls?: PreparedExpeditionRolls,
  ) => void
  onChooseLoot: (choice: ExpeditionCombatLootChoice) => void
  onContinue: () => void
  /** Set while a computer-controlled expedition makes this decision: show status, hide its controls. */
  waitingFor?: { playerName: string; thinking: boolean } | null
}

function WeaponDeclaration({
  player,
  role,
  onConfirm,
}: {
  player: PlayerState
  role: 'Attacker' | 'Defender'
  onConfirm: (weapons: WeaponChoice[]) => void
}) {
  const [selected, setSelected] = useState<WeaponChoice[]>([])
  const toggle = (choice: WeaponChoice) => setSelected((current) => toggleWeapon(current, choice))
  const diceCount = getExpeditionCombatDiceCount(selected)

  return (
    <div className={styles.content}>
      <div className={styles.instruction}>
        <strong>{player.name}</strong> ({role}) announces weapons
      </div>
      <div className={styles.weaponList}>
        {player.rifleAmmo.map((ammo, rifleIndex) => {
          const choice: WeaponChoice = { type: 'rifle', rifleIndex }
          return (
            <button
              key={`rifle-${rifleIndex}`}
              className={styles.weaponToggle}
              data-selected={isWeaponSelected(selected, choice)}
              onClick={() => toggle(choice)}
            >
              Rifle ({ammo} clips)
            </button>
          )
        })}
        {player.allies.map((ally, allyIndex) => {
          if (!canUseAllyHere(player, ally)) return null
          const choice: WeaponChoice = { type: 'ally', allyIndex }
          return (
            <button
              key={`ally-${allyIndex}`}
              className={styles.weaponToggle}
              data-selected={isWeaponSelected(selected, choice)}
              onClick={() => toggle(choice)}
            >
              {ally} ({getAllyUses(player, ally)} uses)
            </button>
          )
        })}
        {player.craftedBattleBonus && (
          <button
            className={styles.weaponToggle}
            data-selected={isWeaponSelected(selected, { type: 'craftedBow' })}
            onClick={() => toggle({ type: 'craftedBow' })}
          >
            Bamboo Brake Bow ({player.craftedBattleBonus.remainingUses} uses)
          </button>
        )}
      </div>
      <span className={styles.dicePreview}>
        {player.name} will roll {diceCount} {diceCount === 1 ? 'die' : 'dice'}
      </span>
      <button
        className={styles.actionButton}
        onClick={() => onConfirm(selected)}
      >
        {selected.length === 0 ? 'Fight Bare-Handed' : 'Announce Weapons'}
      </button>
    </div>
  )
}

function DefenderDeclaration({ attacker, defender, attackerWeapons, onResolve, pending, onCommit }: {
  pending?: Decision
  onCommit?: (decision: Decision) => void
  attacker: PlayerState
  defender: PlayerState
  attackerWeapons: WeaponChoice[]
  onResolve: (
    defenderWeapons: WeaponChoice[],
    attackerExperienceSpecial?: ExperienceSpecialIntent,
    defenderExperienceSpecial?: ExperienceSpecialIntent,
    preparedRolls?: PreparedExpeditionRolls,
  ) => void
}) {
  const saved = pending?.kind === 'duel' ? pending : null
  const [defenderWeapons, setDefenderWeapons] = useState<WeaponChoice[]>(saved?.weapons ?? [])
  const [rolls, setRolls] = useState<PreparedExpeditionRolls | null>(saved)
  const [attackerSpecial, setAttackerSpecial] = useState<ExperienceSpecialIntent | null>(null)
  const [defenderSpecial, setDefenderSpecial] = useState<ExperienceSpecialIntent | null>(null)
  const attackerDiceCount = getExpeditionCombatDiceCount(attackerWeapons)
  const defenderDiceCount = getExpeditionCombatDiceCount(defenderWeapons)
  const toggle = (choice: WeaponChoice) => {
    setDefenderWeapons((current) => toggleWeapon(current, choice))
    setRolls(null)
    setAttackerSpecial(null)
    setDefenderSpecial(null)
  }

  return (
    <div className={styles.content}>
      <div className={styles.instruction}>
        <strong>{defender.name}</strong> (Defender) announces weapons
      </div>
      <div className={styles.weaponList}>
        {defender.rifleAmmo.map((ammo, rifleIndex) => {
          const choice: WeaponChoice = { type: 'rifle', rifleIndex }
          return (
            <button
              key={`rifle-${rifleIndex}`}
              className={styles.weaponToggle}
              data-selected={isWeaponSelected(defenderWeapons, choice)}
              disabled={rolls !== null}
              onClick={() => toggle(choice)}
            >
              Rifle ({ammo} clips)
            </button>
          )
        })}
        {defender.allies.map((ally, allyIndex) => {
          if (!canUseAllyHere(defender, ally)) return null
          const choice: WeaponChoice = { type: 'ally', allyIndex }
          return (
            <button
              key={`ally-${allyIndex}`}
              className={styles.weaponToggle}
              data-selected={isWeaponSelected(defenderWeapons, choice)}
              disabled={rolls !== null}
              onClick={() => toggle(choice)}
            >
              {ally} ({getAllyUses(defender, ally)} uses)
            </button>
          )
        })}
        {defender.craftedBattleBonus && (
          <button
            className={styles.weaponToggle}
            data-selected={isWeaponSelected(defenderWeapons, { type: 'craftedBow' })}
            disabled={rolls !== null}
            onClick={() => toggle({ type: 'craftedBow' })}
          >
            Bamboo Brake Bow ({defender.craftedBattleBonus.remainingUses} uses)
          </button>
        )}
      </div>
      <span className={styles.dicePreview}>
        {attacker.name} will roll {attackerDiceCount}; {defender.name} will roll {defenderDiceCount}
      </span>
      {!rolls ? (
        <button
          className={styles.actionButton}
          onClick={() => {
            const dice = {
              attackerDice: Array.from({ length: attackerDiceCount }, () => rollSingleDie()),
              defenderDice: Array.from({ length: defenderDiceCount }, () => rollSingleDie()),
            }
            onCommit?.({ kind: 'duel', weapons: defenderWeapons, ...dice })
            setRolls(dice)
          }}
        >
          Roll Battle Dice
        </button>
      ) : (
        <>
          <span className={styles.dicePreview}>{attacker.name} rolled: {rolls.attackerDice.join(', ')}</span>
          <ExperienceSpecialControls
            player={attacker}
            diceCount={attackerDiceCount}
            allowAdd
            selected={attackerSpecial}
            onSelect={setAttackerSpecial}
          />
          <span className={styles.dicePreview}>{defender.name} rolled: {rolls.defenderDice.join(', ')}</span>
          <span className={styles.dicePreview}>Weapons are locked for this battle.</span>
          <ExperienceSpecialControls
            player={defender}
            diceCount={defenderDiceCount}
            allowAdd
            selected={defenderSpecial}
            onSelect={setDefenderSpecial}
          />
          <button
            className={styles.actionButton}
            onClick={() => onResolve(
              defenderWeapons,
              attackerSpecial ?? undefined,
              defenderSpecial ?? undefined,
              rolls,
            )}
          >
            Resolve Battle
          </button>
        </>
      )}
    </div>
  )
}

function lootLabel(choice: ExpeditionCombatLootChoice, loser: PlayerState): string {
  if (choice.type === 'experienceCard') {
    // Taken unseen: the loser's hand is hidden.
    const held = loser.experienceCards.length
    return `An Experience Card, unseen (${held} held)`
  }
  if (choice.type === 'nonWeaponTool') {
    // Loot options name a whole Tool, so a combined marker shows both halves.
    return `Tool: ${getToolMarkerName(choice.itemId as ToolId)}`
  }
  return `Escape item: ${getEventCard(choice.itemId).name}`
}

export function ExpeditionCombatPanel({
  onCommit,
  gameState,
  onSelectAttackerWeapons,
  onResolveCombat,
  onChooseLoot,
  onContinue,
  waitingFor,
}: ExpeditionCombatPanelProps) {
  const combat = gameState.pendingExpeditionCombat
  if (!combat) return null

  const attacker = gameState.players[combat.attackerIndex]
  const defender = gameState.players[combat.defenderIndex]

  if (waitingFor && combat.subPhase !== 'result') {
    const task = combat.subPhase === 'loot' ? 'choosing what to take' : 'choosing weapons'
    return (
      <section className={styles.container} aria-label="Expedition combat">
        <div className={styles.content} role="status" aria-live="polite">
          {waitingFor.playerName} is {waitingFor.thinking ? 'thinking' : task}...
        </div>
      </section>
    )
  }

  if (combat.subPhase === 'attackerWeapons') {
    return (
      <section className={styles.container} aria-label="Expedition combat">
        <WeaponDeclaration
          key={`attacker-${attacker.id}`}
          player={attacker}
          role="Attacker"
          onConfirm={onSelectAttackerWeapons}
        />
      </section>
    )
  }

  if (combat.subPhase === 'defenderWeapons') {
    return (
      <section className={styles.container} aria-label="Expedition combat">
        <DefenderDeclaration
          pending={gameState.pendingDecision}
          onCommit={onCommit}
          key={`defender-${defender.id}`}
          attacker={attacker}
          defender={defender}
          attackerWeapons={combat.attackerWeapons}
          onResolve={onResolveCombat}
        />
      </section>
    )
  }

  if (combat.subPhase === 'loot' && combat.result?.loserIndex != null) {
    const options = getExpeditionCombatLootOptions(gameState, combat.result.loserIndex)
    return (
      <section className={styles.container} aria-label="Expedition combat loot">
        <div className={styles.content}>
          <div className={styles.instruction}>Choose one item from the defeated expedition</div>
          <div className={styles.weaponList}>
            {options.map((choice, optionIndex) => (
              <button
                key={`${choice.type}-${'itemId' in choice ? choice.itemId : ''}-${optionIndex}`}
                className={styles.actionButton}
                onClick={() => onChooseLoot(choice)}
              >
                {lootLabel(choice, gameState.players[combat.result!.loserIndex!])}
              </button>
            ))}
          </div>
        </div>
      </section>
    )
  }

  const result = combat.result
  return (
    <section className={styles.container} aria-label="Expedition combat result">
      <div className={styles.content}>
        <strong className={styles.outcome}>
          {result?.avoided
            ? `${defender.name} takes refuge in the crevices`
            : result?.outcome === 'draw'
              ? 'The battle is a draw'
              : `${gameState.players[result?.winnerIndex ?? combat.attackerIndex].name} wins`}
        </strong>
        {result && !result.avoided && (
          <div className={styles.strengths}>
            <span>{attacker.name}: {result.attackerStrength}</span>
            <span>vs</span>
            <span>{defender.name}: {result.defenderStrength}</span>
          </div>
        )}
        {!waitingFor && (
          <button className={styles.actionButton} onClick={onContinue}>Continue</button>
        )}
      </div>
    </section>
  )
}
