import { getExperienceCard, getEventCard } from '../engine/cards'
import styles from './CardInventoryPopover.module.css'

interface CardInventoryPopoverProps {
  experienceCardIds: string[]
  eventCardIds: string[]
  canPlayEventCard?: (cardId: string) => boolean
  onPlayEventCard?: (cardId: string) => void
}

export function CardInventoryPopover({
  experienceCardIds,
  eventCardIds,
  canPlayEventCard,
  onPlayEventCard,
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
          if (card.canAddToBattle) abilities.push(`Add +${card.addValue} to battle or chase`)
          if (card.specialAbility === 'reroll') abilities.push('Reroll one die')
          return (
            <div key={id} className={styles.cardItem}>
              <img
                className={styles.cardThumbnail}
                src={`/assets/cards/experience/${id}.webp`}
                alt={`${card.name} card artwork`}
                loading="lazy"
              />
              <div className={styles.cardCopy}>
                <div className={styles.cardName}>
                  {card.name} — Move {card.movementValue}
                </div>
                {abilities.length > 0 && (
                  <div className={styles.cardDetail}>{abilities.join(', ')}</div>
                )}
              </div>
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
          const isPlayable = canPlayEventCard?.(id) ?? false
          return (
            <div key={id} className={styles.cardItem}>
              <img
                className={styles.cardThumbnail}
                src={`/assets/cards/event/${id}.webp`}
                alt={`${card.name} card artwork`}
                loading="lazy"
              />
              <div className={styles.cardCopy}>
                <div className={styles.eventCardHeader}>
                  <div className={styles.cardName}>{card.name}</div>
                  {onPlayEventCard && (
                    <button
                      type="button"
                      className={styles.playButton}
                      aria-label={`Play ${card.name}`}
                      disabled={!isPlayable}
                      title={isPlayable ? `Play ${card.name}` : 'Card requirements are not currently met'}
                      onClick={() => onPlayEventCard(id)}
                    >
                      Play
                    </button>
                  )}
                </div>
                <div className={styles.cardDetail}>{card.description}</div>
                {card.rulesText && card.rulesText !== card.description && (
                  <details className={styles.fullRules}>
                    <summary>Full rules</summary>
                    <p>{card.rulesText}</p>
                  </details>
                )}
              </div>
            </div>
          )
        })
      )}
    </div>
  )
}
