import { useState } from 'react'
import styles from './AdventurePanel.module.css'

interface ToolHint {
  name: string
  owned: boolean
}

interface AdventureCardOption {
  id: string
  name: string
  movementValue: number
}

interface AdventurePanelProps {
  adventureId: string
  title: string
  frameNumber: number
  description: string
  isActive: boolean
  isEnding?: boolean
  pauseForCombat?: boolean
  experienceCards: AdventureCardOption[]
  usefulTools: ToolHint[]
  onStartAdventure: () => void
  onRollAdventureDie: () => void
  onUseExperienceCard: (cardId: string) => void
  onEndAdventure: () => void
  artImageSrc?: string
}

export function AdventurePanel({
  adventureId,
  title,
  frameNumber,
  description,
  isActive,
  isEnding,
  pauseForCombat,
  experienceCards,
  usefulTools,
  onStartAdventure,
  onRollAdventureDie,
  onUseExperienceCard,
  onEndAdventure,
  artImageSrc,
}: AdventurePanelProps) {
  const [errorSrc, setErrorSrc] = useState<string>()
  const imageError = errorSrc === artImageSrc

  return (
    <section className={styles.panel} aria-label={`Adventure ${adventureId}`}>
      <div className={styles.header}>
        <div>
          <div className={styles.eyebrow}>{`Adventure ${adventureId}`}</div>
          <h2 className={styles.title}>{title}</h2>
        </div>
        {usefulTools.length > 0 && (
          <div className={styles.toolHints}>
            <span className={styles.toolHintsLabel}>Useful tools</span>
            <div className={styles.toolHintsList}>
              {usefulTools.map((tool) => (
                <span
                  key={tool.name}
                  className={`${styles.toolHint} ${tool.owned ? styles.toolOwned : styles.toolMissing}`}
                >
                  {tool.name}
                  {tool.owned ? ' \u2713' : ''}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className={styles.body}>
        {artImageSrc && !imageError && (
          <img
            className={styles.artBanner}
            src={artImageSrc}
            alt=""
            onError={() => setErrorSrc(artImageSrc)}
          />
        )}
        {pauseForCombat ? (
          <>
            <div className={styles.frameMeta}>{`Frame ${frameNumber}`}</div>
            <p className={styles.description}>{description}</p>
          </>
        ) : isEnding ? (
          <>
            <div className={styles.frameMeta}>{`Frame ${frameNumber}`}</div>
            <p className={styles.description}>{description}</p>
            <button className={styles.primaryButton} onClick={onEndAdventure}>
              End Adventure
            </button>
          </>
        ) : isActive ? (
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
