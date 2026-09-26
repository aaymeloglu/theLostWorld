import { useState } from 'react'
import type { AdventureFrame } from '../engine/adventureData'
import type { AdventureMoveRequirement } from '../engine/gameState'
import { AdventureChartModal } from './AdventureChartModal'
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
  pauseForChoice?: boolean
  experienceCards: AdventureCardOption[]
  moveRequirement?: AdventureMoveRequirement
  usefulTools: ToolHint[]
  frames: AdventureFrame[]
  onStartAdventure: () => void
  /** False during another seat's decision, or once movement dice are showing. */
  canStartAdventure?: boolean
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
  canStartAdventure = true,
  pauseForCombat,
  pauseForChoice,
  experienceCards,
  moveRequirement,
  usefulTools,
  frames,
  onStartAdventure,
  onRollAdventureDie,
  onUseExperienceCard,
  onEndAdventure,
  artImageSrc,
}: AdventurePanelProps) {
  const [errorSrc, setErrorSrc] = useState<string>()
  const [chartOpen, setChartOpen] = useState(false)
  const imageError = errorSrc === artImageSrc

  return (
    <section className={styles.panel} aria-label={`Adventure ${adventureId}`}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={styles.eyebrow}>{`Adventure ${adventureId}`}</div>
          <h2 className={styles.title}>{title}</h2>
          <button
            type="button"
            className={styles.viewChartButton}
            onClick={() => setChartOpen(true)}
          >
            View full chart
          </button>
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
          <figure className={styles.artFrame}>
            <img
              className={styles.artBanner}
              src={artImageSrc}
              alt=""
              onError={() => setErrorSrc(artImageSrc)}
            />
            <figcaption className={styles.artCaption}>
              <span>Field illustration</span>
              <span>{`Plate ${frameNumber}`}</span>
            </figcaption>
          </figure>
        )}
        {pauseForCombat || pauseForChoice ? (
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
            {moveRequirement && (
              <p className={styles.requirement} role="status">
                {moveRequirement === 'backward'
                  ? 'Your next move must go backward.'
                  : experienceCards.length > 0
                    ? 'You must play an Experience Card for your next move.'
                    : 'You have no Experience Card. Roll and lose 1 VP if possible.'}
              </p>
            )}
            <div className={styles.controls}>
              {(moveRequirement !== 'experienceCard' || experienceCards.length === 0) && (
                <button
                  className={styles.primaryButton}
                  onClick={onRollAdventureDie}
                >
                  {moveRequirement === 'backward'
                    ? 'Roll to Move Backward'
                    : moveRequirement === 'experienceCard'
                      ? 'Roll Without a Card'
                      : 'Roll Adventure Die'}
                </button>
              )}
              {experienceCards.length > 0 && (
                <div className={styles.cardList}>
                  {experienceCards.map((card) => (
                    <button
                      key={card.id}
                      className={styles.cardButton}
                      onClick={() => onUseExperienceCard(card.id)}
                    >
                      {moveRequirement === 'backward'
                        ? `Move Backward with ${card.name} (${card.movementValue})`
                        : `${card.name} (${card.movementValue})`}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : frameNumber > 0 ? (
          // Another seat is mid-Adventure: show where it is, without its controls.
          <>
            <div className={styles.frameMeta}>{`Frame ${frameNumber}`}</div>
            <p className={styles.description}>{description}</p>
          </>
        ) : (
          <>
            <div className={styles.frameMeta}>Landmark Ready</div>
            <p className={styles.description}>{description}</p>
            {canStartAdventure && (
              <button className={styles.primaryButton} onClick={onStartAdventure}>
                Have Adventure
              </button>
            )}
          </>
        )}
      </div>
      {chartOpen && (
        <AdventureChartModal
          adventureId={adventureId}
          title={title}
          frames={frames}
          currentFrameNumber={frameNumber}
          onClose={() => setChartOpen(false)}
        />
      )}
    </section>
  )
}
