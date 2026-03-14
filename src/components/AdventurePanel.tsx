import styles from './AdventurePanel.module.css'

interface AdventureCardOption {
  id: string
  name: string
  movementValue: number
}

interface AdventurePanelProps {
  adventureId: string
  title: string
  locationLabel: string
  frameNumber: number
  description: string
  isActive: boolean
  experienceCards: AdventureCardOption[]
  onStartAdventure: () => void
  onRollAdventureDie: () => void
  onUseExperienceCard: (cardId: string) => void
}

export function AdventurePanel({
  adventureId,
  title,
  locationLabel,
  frameNumber,
  description,
  isActive,
  experienceCards,
  onStartAdventure,
  onRollAdventureDie,
  onUseExperienceCard,
}: AdventurePanelProps) {
  return (
    <section className={styles.panel} aria-label={`Adventure ${adventureId}`}>
      <div className={styles.header}>
        <div>
          <div className={styles.eyebrow}>{`Adventure ${adventureId}`}</div>
          <h2 className={styles.title}>{title}</h2>
        </div>
        <div className={styles.location}>{locationLabel}</div>
      </div>

      <div className={styles.body}>
        {isActive ? (
          <>
            <div className={styles.frameMeta}>{`Frame ${frameNumber}`}</div>
            <p className={styles.description}>{description}</p>
            <div className={styles.controls}>
              <button
                className={styles.primaryButton}
                onClick={onRollAdventureDie}
              >
                Roll Adventure Die
              </button>
              {experienceCards.length > 0 && (
                <div className={styles.cardList}>
                  {experienceCards.map((card) => (
                    <button
                      key={card.id}
                      className={styles.cardButton}
                      onClick={() => onUseExperienceCard(card.id)}
                    >
                      {`${card.name} (${card.movementValue})`}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <div className={styles.frameMeta}>Landmark Ready</div>
            <p className={styles.description}>{description}</p>
            <button className={styles.primaryButton} onClick={onStartAdventure}>
              Have Adventure
            </button>
          </>
        )}
      </div>
    </section>
  )
}
