/**
 * Left panel showing current player's info prominently, with collapsible
 * summaries of other players below.
 */

import { useState, useRef, useEffect } from 'react'
import type { PlayerState } from '../engine/gameState'
import { TOOLS } from '../engine/tools'
import { EVENT_CARDS } from '../engine/cards'
import { PLAYER_COLOR_MAP } from '../styles/theme'
import { CardInventoryPopover } from './CardInventoryPopover'
import styles from './PlayerPanel.module.css'

const EMPTY_EXPANDED_IDS = new Set<number>()

const ESCAPE_ITEM_NAMES: Record<string, string> = {
  lostMap: 'Lost Map',
  tarpaulin: 'Tarpaulin',
  rope: 'Rope',
}
// Event card escape items (evt_21, evt_22, evt_23) — use their card names
for (const card of EVENT_CARDS) {
  if (card.isEscapeItem) {
    ESCAPE_ITEM_NAMES[card.id] = card.name
  }
}

interface PlayerPanelProps {
  players: PlayerState[]
  currentPlayerIndex: number
  canPlayEventCard?: (cardId: string) => boolean
  onPlayEventCard?: (cardId: string) => void
}

export function PlayerPanel({
  players,
  currentPlayerIndex,
  canPlayEventCard,
  onPlayEventCard,
}: PlayerPanelProps) {
  const activePlayer = players[currentPlayerIndex]
  const otherPlayers = players.filter((_, i) => i !== currentPlayerIndex)

  const [panelState, setPanelState] = useState(() => ({
    owner: currentPlayerIndex,
    expandedIds: new Set<number>(),
  }))
  const expandedIds =
    panelState.owner === currentPlayerIndex
      ? panelState.expandedIds
      : EMPTY_EXPANDED_IDS

  const toggleExpanded = (playerId: number) => {
    setPanelState((prev) => {
      const next = prev.owner === currentPlayerIndex
        ? new Set(prev.expandedIds)
        : new Set<number>()
      if (next.has(playerId)) {
        next.delete(playerId)
      } else {
        next.add(playerId)
      }
      return {
        owner: currentPlayerIndex,
        expandedIds: next,
      }
    })
  }

  return (
    <div className={styles.container}>
      {/* Active player — full detail */}
      <PlayerDetail
        player={activePlayer}
        canPlayEventCard={canPlayEventCard}
        onPlayEventCard={onPlayEventCard}
      />

      {/* Other players */}
      {otherPlayers.length > 0 && (
        <>
          <div className={styles.otherPlayersDivider} />
          <h4 className={styles.othersHeading}>Other Expeditions</h4>
          {otherPlayers.map((p) => {
            const expanded = expandedIds.has(p.id)
            return (
              <div key={p.id} className={styles.otherPlayerWrapper}>
                <button
                  className={styles.otherPlayerRow}
                  onClick={() => toggleExpanded(p.id)}
                  aria-expanded={expanded}
                >
                  <div
                    className={styles.colorBadgeSm}
                    style={{ background: PLAYER_COLOR_MAP[p.color] }}
                  />
                  <span className={styles.otherName}>{p.name}</span>
                  <span className={styles.otherVP}>{p.victoryPoints} VP</span>
                  <span className={styles.chevron}>{expanded ? '▾' : '▸'}</span>
                </button>
                {expanded && (
                  <div className={styles.expandedDetail}>
                    <PlayerDetail player={p} compact canInspectCards={false} />
                  </div>
                )}
              </div>
            )
          })}
        </>
      )}
    </div>
  )
}

/** Renders the full detail block for a player. `compact` omits the header. */
function PlayerDetail({
  player,
  compact = false,
  canInspectCards = true,
  canPlayEventCard,
  onPlayEventCard,
}: {
  player: PlayerState
  compact?: boolean
  canInspectCards?: boolean
  canPlayEventCard?: (cardId: string) => boolean
  onPlayEventCard?: (cardId: string) => void
}) {
  const color = PLAYER_COLOR_MAP[player.color]
  const [cardsOpen, setCardsOpen] = useState(false)
  const cardsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!cardsOpen) return
    function handleClick(e: MouseEvent) {
      if (cardsRef.current && !cardsRef.current.contains(e.target as Node)) {
        setCardsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [cardsOpen])

  return (
    <>
      {!compact && (
        <div className={styles.header} style={{ borderBottomColor: color }}>
          <div className={styles.colorBadge} style={{ background: color }} />
          <h3 className={styles.name}>{player.name}</h3>
        </div>
      )}

      {!compact && (
        <div className={styles.vpSection}>
          <span className={styles.vpLabel}>Victory Points</span>
          <span className={styles.vpValue}>{player.victoryPoints}</span>
        </div>
      )}

      <div className={compact ? styles.dividerCompact : styles.divider} />

      <div className={styles.section}>
        <h4 className={styles.sectionTitle}>Tools</h4>
        {player.tools.length === 0 ? (
          <span className={styles.emptyText}>None</span>
        ) : (
          <ul className={styles.itemList}>
            {(() => {
              // Group tools by id, preserving per-instance rifle ammo
              const grouped: { id: string; name: string; count: number; ammoText: string }[] = []
              let rifleIndex = 0
              for (const toolId of player.tools) {
                const tool = TOOLS[toolId as keyof typeof TOOLS]
                const name = tool?.name ?? toolId
                if (toolId === 'rifle') {
                  const ammo = player.rifleAmmo[rifleIndex]
                  const ammoText = ammo !== undefined ? ` (${ammo} ammo)` : ''
                  // Rifles with different ammo counts are kept separate
                  grouped.push({ id: toolId, name, count: 1, ammoText })
                  rifleIndex++
                } else {
                  const existing = grouped.find((g) => g.id === toolId)
                  if (existing) {
                    existing.count++
                  } else {
                    grouped.push({ id: toolId, name, count: 1, ammoText: '' })
                  }
                }
              }
              return grouped.map((g, i) => (
                <li key={`${g.id}-${i}`} className={styles.item}>
                  <img
                    className={styles.toolIcon}
                    src={`/assets/tools/${g.id}.webp`}
                    alt=""
                    loading="lazy"
                  />
                  <span>
                    {g.name}
                    {g.count > 1 && <span className={styles.itemCount}> x{g.count}</span>}
                    {g.ammoText}
                  </span>
                </li>
              ))
            })()}
          </ul>
        )}
      </div>

      <div className={compact ? styles.dividerCompact : styles.divider} />

      <div className={styles.section}>
        <h4 className={styles.sectionTitle}>Cards</h4>
        <div className={styles.cardsWrapper} ref={cardsRef}>
          {canInspectCards ? (
            <button
              className={styles.cardCountsButton}
              onClick={() => setCardsOpen((o) => !o)}
              aria-expanded={cardsOpen}
            >
              <span>Exp: {player.experienceCards.length}</span>
              <span>Evt: {player.eventCards.length}</span>
            </button>
          ) : (
            <div className={styles.cardCountsOnly}>
              <span>Exp: {player.experienceCards.length}</span>
              <span>Evt: {player.eventCards.length}</span>
            </div>
          )}
          {canInspectCards && cardsOpen && (
            <CardInventoryPopover
              experienceCardIds={player.experienceCards}
              eventCardIds={player.eventCards}
              canPlayEventCard={canPlayEventCard}
              onPlayEventCard={onPlayEventCard}
            />
          )}
        </div>
      </div>

      <div className={compact ? styles.dividerCompact : styles.divider} />

      <div className={styles.section}>
        <h4 className={styles.sectionTitle}>Escape Items</h4>
        {player.escapeItems.length === 0 ? (
          <span className={styles.emptyText}>None found</span>
        ) : (
          <ul className={styles.itemList}>
            {player.escapeItems.map((item, i) => (
              <li key={`${item}-${i}`} className={styles.escapeItem}>
                {ESCAPE_ITEM_NAMES[item] ?? item}
              </li>
            ))}
          </ul>
        )}
      </div>

      {player.tools.includes('camera') && (
        <>
          <div className={compact ? styles.dividerCompact : styles.divider} />
          <div className={styles.cameraSection}>Camera acquired</div>
        </>
      )}
    </>
  )
}
