/**
 * Modal where the mover builds a §11 trade offer for another Expedition in the
 * same hex. The partner's Experience Cards stay hidden, so the mover asks for a
 * number of them and the partner chooses which when accepting.
 */

import { useEffect, useState } from 'react'
import type { GameState, PlayerState } from '../engine/gameState'
import { getEscapeItemName, getExperienceCard } from '../engine/cards'
import {
  validateTradeOffer,
  type TradeGive,
  type TradeOffer,
  type TradeRequest,
} from '../engine/trading'
import {
  createEmptyOffer,
  getTradeToolOptions,
  stepAmount,
  toggleItem,
} from './tradeDialogLogic'
import styles from './TradeDialog.module.css'

interface TradeDialogProps {
  gameState: GameState
  partnerIndex: number
  onPropose: (offer: TradeOffer) => void
  onClose: () => void
}

interface ToggleOption<T> {
  value: T
  label: string
}

function ToggleGroup<T>({
  legend,
  options,
  selected,
  onToggle,
  emptyText,
}: {
  legend: string
  options: ToggleOption<T>[]
  selected: readonly T[]
  onToggle: (value: T) => void
  emptyText: string
}) {
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{legend}</legend>
      {options.length === 0 ? (
        <span className={styles.empty}>{emptyText}</span>
      ) : (
        <div className={styles.toggles}>
          {options.map((option) => (
            <button
              key={String(option.value)}
              type="button"
              className={styles.toggle}
              aria-pressed={selected.includes(option.value)}
              data-selected={selected.includes(option.value)}
              onClick={() => onToggle(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </fieldset>
  )
}

function Stepper({
  legend,
  value,
  max,
  onChange,
}: {
  legend: string
  value: number
  max: number
  onChange: (value: number) => void
}) {
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.stepper}>
        <button
          type="button"
          className={styles.stepButton}
          aria-label={`Fewer: ${legend}`}
          disabled={value <= 0}
          onClick={() => onChange(stepAmount(value, -1, max))}
        >
          −
        </button>
        <output className={styles.stepValue}>{value}</output>
        <button
          type="button"
          className={styles.stepButton}
          aria-label={`More: ${legend}`}
          disabled={value >= max}
          onClick={() => onChange(stepAmount(value, 1, max))}
        >
          +
        </button>
        <span className={styles.stepMax}>of {max}</span>
      </div>
    </fieldset>
  )
}

export function TradeDialog({ gameState, partnerIndex, onPropose, onClose }: TradeDialogProps) {
  const [offer, setOffer] = useState(() => createEmptyOffer(partnerIndex))
  const proposerIndex = gameState.currentPlayerIndex
  const proposer = gameState.players[proposerIndex]
  const partner = gameState.players[partnerIndex]
  const error = validateTradeOffer(gameState, proposerIndex, offer)

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  const updateGive = (patch: Partial<TradeGive>) =>
    setOffer((current) => ({ ...current, give: { ...current.give, ...patch } }))
  const updateRequest = (patch: Partial<TradeRequest>) =>
    setOffer((current) => ({ ...current, request: { ...current.request, ...patch } }))

  const escapeOptions = (items: string[]) =>
    items.map((item) => ({ value: item, label: getEscapeItemName(item) }))
  const toolOptions = (player: PlayerState) =>
    getTradeToolOptions(player).map((option) => ({ value: option.anchorIndex, label: option.label }))

  return (
    <div className={styles.overlay} onClick={onClose}>
      <section
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="trade-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.header}>
          <h2 id="trade-dialog-title" className={styles.title}>Trade with {partner.name}</h2>
          <button type="button" className={styles.closeButton} aria-label="Close trade" onClick={onClose}>
            X
          </button>
        </div>
        <p className={styles.hint}>
          {partner.name} will review the offer and accept or decline it. Their Experience Cards
          are hidden, so ask for a number and they choose which to hand over.
        </p>

        <div className={styles.columns}>
          <div className={styles.column}>
            <h3 className={styles.columnTitle}>{proposer.name} gives</h3>
            <ToggleGroup
              legend="Tools"
              options={toolOptions(proposer)}
              selected={offer.give.toolIndices}
              onToggle={(index) => updateGive({ toolIndices: toggleItem(offer.give.toolIndices, index) })}
              emptyText="No Tools"
            />
            <ToggleGroup
              legend="Escape items"
              options={escapeOptions(proposer.escapeItems)}
              selected={offer.give.escapeItems}
              onToggle={(item) => updateGive({ escapeItems: toggleItem(offer.give.escapeItems, item) })}
              emptyText="No Escape items"
            />
            <ToggleGroup
              legend="Experience Cards"
              options={proposer.experienceCards.map((cardId) => ({
                value: cardId,
                label: `${getExperienceCard(cardId).name} (${getExperienceCard(cardId).movementValue})`,
              }))}
              selected={offer.give.experienceCardIds}
              onToggle={(cardId) =>
                updateGive({ experienceCardIds: toggleItem(offer.give.experienceCardIds, cardId) })}
              emptyText="No Experience Cards"
            />
            <Stepper
              legend={`VP from ${proposer.name}`}
              value={offer.give.victoryPoints}
              max={proposer.victoryPoints}
              onChange={(victoryPoints) => updateGive({ victoryPoints })}
            />
          </div>

          <div className={styles.column}>
            <h3 className={styles.columnTitle}>{partner.name} gives</h3>
            <ToggleGroup
              legend="Tools"
              options={toolOptions(partner)}
              selected={offer.request.toolIndices}
              onToggle={(index) =>
                updateRequest({ toolIndices: toggleItem(offer.request.toolIndices, index) })}
              emptyText="No Tools"
            />
            <ToggleGroup
              legend="Escape items"
              options={escapeOptions(partner.escapeItems)}
              selected={offer.request.escapeItems}
              onToggle={(item) =>
                updateRequest({ escapeItems: toggleItem(offer.request.escapeItems, item) })}
              emptyText="No Escape items"
            />
            <Stepper
              legend={`Experience Cards from ${partner.name} (they choose)`}
              value={offer.request.experienceCardCount}
              max={partner.experienceCards.length}
              onChange={(experienceCardCount) => updateRequest({ experienceCardCount })}
            />
            <Stepper
              legend={`VP from ${partner.name}`}
              value={offer.request.victoryPoints}
              max={partner.victoryPoints}
              onChange={(victoryPoints) => updateRequest({ victoryPoints })}
            />
          </div>
        </div>

        <p className={styles.validation} role="status">{error ?? ''}</p>

        <div className={styles.footer}>
          <button type="button" className={styles.secondaryButton} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={styles.primaryButton}
            disabled={error !== null}
            onClick={() => onPropose(offer)}
          >
            Propose Trade
          </button>
        </div>
      </section>
    </div>
  )
}
