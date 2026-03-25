import { getExperienceCard, getEventCard } from '../engine/cards'
import styles from './CardInventoryPopover.module.css'

interface CardInventoryPopoverProps {
  experienceCardIds: string[]
  eventCardIds: string[]
}

export function CardInventoryPopover({
  experienceCardIds,
  eventCardIds,
}: CardInventoryPopoverProps) {
  if (experienceCardIds.length === 0 && eventCardIds.length === 0) {
    return (
      <div className={styles.popover}>
        <span className={styles.emptyText}>No cards</span>
      </div>
    )
  }

  return (
    <div className={styles.popover}>
      <h5 className={styles.sectionTitleFirst}>Experience Cards</h5>
      {experienceCardIds.length === 0 ? (
        <span className={styles.emptyText}>None</span>
      ) : (
        experienceCardIds.map((id) => {
          const card = getExperienceCard(id)
          const abilities: string[] = []
          if (card.canAddToBattle) abilities.push(`Add +${card.addValue} to battle`)
          if (card.specialAbility === 'reroll') abilities.push('Reroll one die')
          return (
            <div key={id} className={styles.cardItem}>
              <div className={styles.cardName}>
                {card.name} — Move {card.movementValue}
              </div>
              {abilities.length > 0 && (
                <div className={styles.cardDetail}>{abilities.join(', ')}</div>
              )}
            </div>
          )
        })
      )}

      <h5 className={styles.sectionTitleSecond}>Event Cards</h5>
      {eventCardIds.length === 0 ? (
        <span className={styles.emptyText}>None</span>
      ) : (
        eventCardIds.map((id) => {
          const card = getEventCard(id)
          return (
            <div key={id} className={styles.cardItem}>
              <div className={styles.cardName}>{card.name}</div>
              <div className={styles.cardDetail}>{card.description}</div>
            </div>
          )
        })
      )}
    </div>
  )
}
