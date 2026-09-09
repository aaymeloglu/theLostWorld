import { getExperienceCard } from '../engine/cards'
import type { ExperienceSpecialIntent } from '../engine/combatTypes'
import type { PlayerState } from '../engine/gameState'
import styles from './ExperienceSpecialControls.module.css'

interface ExperienceSpecialControlsProps {
  player: PlayerState
  diceCount: number
  allowAdd: boolean
  selected?: ExperienceSpecialIntent | null
  onSelect: (intent: ExperienceSpecialIntent | null) => void
}

function isSelected(
  selected: ExperienceSpecialIntent | null | undefined,
  intent: ExperienceSpecialIntent,
): boolean {
  return selected?.cardId === intent.cardId &&
    selected.rerollDieIndex === intent.rerollDieIndex
}

export function ExperienceSpecialControls({
  player,
  diceCount,
  allowAdd,
  selected,
  onSelect,
}: ExperienceSpecialControlsProps) {
  const choices = player.experienceCards.flatMap((cardId) => {
    const card = getExperienceCard(cardId)
    if (allowAdd && card.canAddToBattle) {
      return [{
        intent: { cardId } satisfies ExperienceSpecialIntent,
        label: `${card.name}: add +${card.addValue}`,
      }]
    }
    if (card.specialAbility === 'reroll') {
      return Array.from({ length: diceCount }, (_, dieIndex) => ({
        intent: { cardId, rerollDieIndex: dieIndex } satisfies ExperienceSpecialIntent,
        label: `${card.name}: reroll die ${dieIndex + 1}`,
      }))
    }
    return []
  })

  if (choices.length === 0) return null

  return (
    <div className={styles.container} aria-label="Experience Card special abilities">
      <span className={styles.label}>Experience Card special</span>
      <div className={styles.choices}>
        {choices.map(({ intent, label }) => {
          const active = isSelected(selected, intent)
          return (
            <button
              key={`${intent.cardId}-${'rerollDieIndex' in intent ? intent.rerollDieIndex : 'add'}`}
              className={styles.choice}
              data-selected={active}
              onClick={() => onSelect(active ? null : intent)}
            >
              {label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
