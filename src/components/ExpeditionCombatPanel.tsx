import { useState } from 'react'
import {
  getExpeditionCombatDiceCount,
  getExpeditionCombatLootOptions,
  type ExpeditionCombatLootChoice,
  type WeaponChoice,
} from '../engine/combat'
import { getEventCard, getExperienceCard } from '../engine/cards'
import type { GameState, PlayerState } from '../engine/gameState'
import { TOOLS, type ToolId } from '../engine/tools'
import { getAllyUses } from '../engine/allies'
import { isWeaponSelected, toggleWeapon } from './weaponToggleLogic'
import styles from './ExpeditionCombatPanel.module.css'

interface ExpeditionCombatPanelProps {
  gameState: GameState
  onSelectAttackerWeapons: (weapons: WeaponChoice[]) => void
  onResolveCombat: (defenderWeapons: WeaponChoice[]) => void
  onChooseLoot: (choice: ExpeditionCombatLootChoice) => void
  onContinue: () => void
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
      </div>
      <span className={styles.dicePreview}>
        {player.name} will roll {diceCount} {diceCount === 1 ? 'die' : 'dice'}
      </span>
      <button className={styles.actionButton} onClick={() => onConfirm(selected)}>
        {selected.length === 0 ? 'Fight Bare-Handed' : 'Announce Weapons'}
      </button>
    </div>
  )
}

function lootLabel(choice: ExpeditionCombatLootChoice): string {
  if (choice.type === 'experienceCard') {
    return `Experience: ${getExperienceCard(choice.itemId).name}`
  }
  if (choice.type === 'nonWeaponTool') {
    return `Tool: ${TOOLS[choice.itemId as ToolId]?.name ?? choice.itemId}`
  }
  return `Escape item: ${getEventCard(choice.itemId).name}`
}

export function ExpeditionCombatPanel({
  gameState,
  onSelectAttackerWeapons,
  onResolveCombat,
  onChooseLoot,
  onContinue,
}: ExpeditionCombatPanelProps) {
  const combat = gameState.pendingExpeditionCombat
  if (!combat) return null

  const attacker = gameState.players[combat.attackerIndex]
  const defender = gameState.players[combat.defenderIndex]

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
        <WeaponDeclaration
          key={`defender-${defender.id}`}
          player={defender}
          role="Defender"
          onConfirm={onResolveCombat}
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
                key={`${choice.type}-${choice.itemId}-${optionIndex}`}
                className={styles.actionButton}
                onClick={() => onChooseLoot(choice)}
              >
                {lootLabel(choice)}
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
          {result?.outcome === 'draw'
            ? 'The battle is a draw'
            : `${gameState.players[result?.winnerIndex ?? combat.attackerIndex].name} wins`}
        </strong>
        {result && (
          <div className={styles.strengths}>
            <span>{attacker.name}: {result.attackerStrength}</span>
            <span>vs</span>
            <span>{defender.name}: {result.defenderStrength}</span>
          </div>
        )}
        <button className={styles.actionButton} onClick={onContinue}>Continue</button>
      </div>
    </section>
  )
}
