/**
 * Bottom panel shown while a §11 trade offer waits for a human partner. The
 * partner accepts or declines; if the offer asks for Experience Cards, the
 * partner chooses exactly that many from their own hand. The proposer may
 * withdraw the offer instead.
 */

import { useState } from 'react'
import type { GameState } from '../engine/gameState'
import { getExperienceCard } from '../engine/cards'
import { describeTrade } from '../engine/trading'
import { toggleItem } from './tradeDialogLogic'
import styles from './TradeResponsePanel.module.css'

interface TradeResponsePanelProps {
  gameState: GameState
  onRespond: (accept: boolean, experienceCardIds?: string[]) => void
  onWithdraw: () => void
}

export function TradeResponsePanel({ gameState, onRespond, onWithdraw }: TradeResponsePanelProps) {
  const [chosenCards, setChosenCards] = useState<string[]>([])
  const trade = gameState.pendingTrade
  if (!trade) return null

  const proposer = gameState.players[trade.proposerIndex]
  const partner = gameState.players[trade.partnerIndex]
  const cardCount = trade.request.experienceCardCount
  const canAccept = chosenCards.length === cardCount

  return (
    <div className={styles.container}>
      <div className={styles.content}>
        <div className={styles.instruction}>
          <strong>{partner.name}</strong>, {proposer.name} offers you a trade
        </div>
        <div className={styles.terms}>{describeTrade(gameState, trade)}</div>
        {cardCount > 0 && (
          <div className={styles.cardChoice}>
            <span className={styles.cardPrompt}>
              Choose {cardCount} Experience Card{cardCount === 1 ? '' : 's'} to hand over:
            </span>
            <div className={styles.cards}>
              {partner.experienceCards.map((cardId) => {
                const card = getExperienceCard(cardId)
                return (
                  <button
                    key={cardId}
                    type="button"
                    className={styles.cardToggle}
                    aria-pressed={chosenCards.includes(cardId)}
                    data-selected={chosenCards.includes(cardId)}
                    onClick={() => setChosenCards((current) => toggleItem(current, cardId))}
                  >
                    {card.name} ({card.movementValue})
                  </button>
                )
              })}
            </div>
          </div>
        )}
        <div className={styles.buttons}>
          <button
            type="button"
            className={styles.actionButton}
            disabled={!canAccept}
            onClick={() => onRespond(true, chosenCards)}
          >
            Accept Trade
          </button>
          <button type="button" className={styles.actionButton} onClick={() => onRespond(false)}>
            Decline
          </button>
          <button type="button" className={styles.withdrawButton} onClick={onWithdraw}>
            {proposer.name}: Withdraw Offer
          </button>
        </div>
      </div>
    </div>
  )
}
