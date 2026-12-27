import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import type { AdventureEffect, AdventureFrame } from '../engine/adventureData'
import { TOOLS, type ToolId } from '../engine/tools'
import styles from './AdventureChartModal.module.css'

interface AdventureChartModalProps {
  adventureId: string
  title: string
  frames: AdventureFrame[]
  currentFrameNumber: number
  onClose: () => void
}

export function AdventureChartModal({
  adventureId,
  title,
  frames,
  currentFrameNumber,
  onClose,
}: AdventureChartModalProps) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  return createPortal(
    <div
      className={styles.overlay}
      onClick={onClose}
      role="dialog"
      aria-label={`Adventure ${adventureId} full chart`}
    >
      <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div>
            <div className={styles.eyebrow}>{`Adventure ${adventureId} · ${frames.length} frames`}</div>
            <h2 className={styles.title}>{title}</h2>
          </div>
          <button
            className={styles.closeButton}
            onClick={onClose}
            aria-label="Close chart"
          >
            ×
          </button>
        </div>
        <div className={styles.scrollGrid}>
          {frames.map((frame) => {
            const isCurrent = frame.number === currentFrameNumber
            const badge = summarizeEffects(frame.effects)
            const badgeClass = effectClass(frame.effects)
            const artSrc = `/assets/adventures/${adventureId}-${String(frame.number).padStart(2, '0')}.webp`
            return (
              <div
                key={frame.number}
                className={`${styles.cell} ${isCurrent ? styles.current : ''}`}
                aria-current={isCurrent ? 'true' : undefined}
              >
                <div className={styles.cellHeader}>
                  <span className={styles.frameNumber}>{frame.number}</span>
                  {badge && (
                    <span className={`${styles.badge} ${styles[badgeClass]}`} title={frame.description}>
                      {badge}
                    </span>
                  )}
                </div>
                <img
                  className={styles.thumb}
                  src={artSrc}
                  alt=""
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.style.visibility = 'hidden'
                  }}
                />
                <p className={styles.frameText}>{frame.description}</p>
              </div>
            )
          })}
        </div>
      </div>
    </div>,
    document.body,
  )
}

type BadgeKind =
  | 'battle'
  | 'vp'
  | 'exp'
  | 'event'
  | 'loss'
  | 'move'
  | 'complete'
  | 'film'
  | 'ally'
  | 'exit'
  | 'nothing'

function effectClass(effects: AdventureEffect[]): BadgeKind {
  return kindFromEffects(effects)
}

function kindFromEffects(effects: AdventureEffect[]): BadgeKind {
  const primary =
    effects.find(
      (e) => e.type !== 'completeAdventure' && e.type !== 'exitAdventure',
    ) ?? effects[0]
  if (!primary) return 'nothing'
  switch (primary.type) {
    case 'battle':
      return 'battle'
    case 'gainVP':
      return 'vp'
    case 'drawExperienceCard':
      return 'exp'
    case 'drawEventCard':
      return 'event'
    case 'loseItem':
    case 'loseAmmo':
    case 'chooseLoseItem':
      return 'loss'
    case 'moveBackward':
    case 'requireExperienceCard':
    case 'playExperienceCardOrReturnToCamp':
      return 'move'
    case 'gainAlly':
      return 'ally'
    case 'filming':
      return 'film'
    case 'completeAdventure':
      return 'complete'
    case 'exitAdventure':
      return 'exit'
    case 'conditionalTool':
      return kindFromEffects([
        ...(primary.ifPresent ?? []),
        ...(primary.ifAbsent ?? []),
      ])
    default:
      return 'nothing'
  }
}

function summarizeEffects(effects: AdventureEffect[]): string {
  const labels = effects
    .map(summarizeEffect)
    .filter((label): label is string => Boolean(label))
  return [...new Set(labels)].join(' · ')
}

function summarizeEffect(effect: AdventureEffect): string | null {
  switch (effect.type) {
    case 'nothing':
      return null
    case 'gainVP':
      return `+${effect.amount} VP`
    case 'drawExperienceCard':
      return effect.count > 1 ? `+${effect.count} EXP` : 'Draw EXP'
    case 'drawEventCard':
      return 'Event'
    case 'battle':
      return `Battle ${capitalize(effect.target)}`
    case 'loseItem':
      return effect.itemType === 'experienceCard'
        ? 'Lose EXP'
        : effect.itemType === 'tool'
          ? 'Lose Tool'
          : 'Lose VP'
    case 'loseAmmo':
      return `Lose ${effect.amount} Ammo`
    case 'moveBackward':
      return 'Next Move Backward'
    case 'requireExperienceCard':
      return 'Play EXP Next Move'
    case 'chooseLoseItem':
      return 'Lose Tool or EXP'
    case 'playExperienceCardOrReturnToCamp':
      return 'Play EXP or Camp'
    case 'gainAlly':
      return `Ally: ${capitalize(effect.ally)}`
    case 'filming':
      return `Film +${effect.vpAmount} VP`
    case 'exitAdventure':
      return 'Exit'
    case 'completeAdventure':
      return 'Complete'
    case 'conditionalTool': {
      const tool = TOOLS[effect.requiredTool as ToolId]?.name ?? effect.requiredTool
      if (effect.ifAbsent?.some((e) => e.type === 'exitAdventure')) return `Exit without ${tool}`
      return `Check ${tool}`
    }
    default:
      return null
  }
}

function capitalize(s: string): string {
  if (!s) return s
  return s.charAt(0).toUpperCase() + s.slice(1)
}
