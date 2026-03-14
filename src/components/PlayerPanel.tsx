/**
 * Left panel showing current player's info: VP, tools, cards, escape items.
 */

import type { PlayerState } from '../engine/gameState'
import { TOOLS } from '../engine/tools'
import { COLORS, FONTS, PLAYER_COLOR_MAP } from '../styles/theme'

interface PlayerPanelProps {
  player: PlayerState
}

export function PlayerPanel({ player }: PlayerPanelProps) {
  const color = PLAYER_COLOR_MAP[player.color] ?? COLORS.gold

  return (
    <div style={styles.container}>
      <div style={{ ...styles.header, borderBottomColor: color }}>
        <div style={{ ...styles.colorBadge, background: color }} />
        <h3 style={styles.name}>{player.name}</h3>
      </div>

      <div style={styles.vpSection}>
        <span style={styles.vpLabel}>Victory Points</span>
        <span style={styles.vpValue}>{player.victoryPoints}</span>
      </div>

      <div style={styles.divider} />

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>Tools</h4>
        {player.tools.length === 0 ? (
          <span style={styles.emptyText}>None</span>
        ) : (
          <ul style={styles.itemList}>
            {player.tools.map((toolId, i) => {
              const tool = TOOLS[toolId as keyof typeof TOOLS]
              const ammoText =
                toolId === 'rifle' && player.rifleAmmo[
                  player.tools.slice(0, i + 1).filter((t) => t === 'rifle').length - 1
                ] !== undefined
                  ? ` (${player.rifleAmmo[player.tools.slice(0, i + 1).filter((t) => t === 'rifle').length - 1]} ammo)`
                  : ''
              return (
                <li key={`${toolId}-${i}`} style={styles.item}>
                  {tool?.name ?? toolId}{ammoText}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div style={styles.divider} />

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>Cards</h4>
        <div style={styles.cardCounts}>
          <span style={styles.cardCount}>
            Exp: {player.experienceCards.length}
          </span>
          <span style={styles.cardCount}>
            Evt: {player.eventCards.length}
          </span>
        </div>
      </div>

      <div style={styles.divider} />

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>Escape Items</h4>
        {player.escapeItems.length === 0 ? (
          <span style={styles.emptyText}>None found</span>
        ) : (
          <ul style={styles.itemList}>
            {player.escapeItems.map((item, i) => (
              <li key={`${item}-${i}`} style={styles.escapeItem}>
                {item}
              </li>
            ))}
          </ul>
        )}
      </div>

      {player.hasCamera && (
        <>
          <div style={styles.divider} />
          <div style={styles.cameraSection}>
            Camera acquired
          </div>
        </>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    width: 250,
    background: `linear-gradient(to bottom, ${COLORS.parchmentLight}, ${COLORS.parchment})`,
    borderRight: `2px solid ${COLORS.gold}`,
    padding: 16,
    fontFamily: FONTS.body,
    overflowY: 'auto',
    flexShrink: 0,
    boxSizing: 'border-box',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12,
    marginBottom: 12,
    borderBottom: '2px solid',
  },
  colorBadge: {
    width: 16,
    height: 16,
    borderRadius: '50%',
    border: '2px solid rgba(0,0,0,0.2)',
    flexShrink: 0,
  },
  name: {
    fontFamily: FONTS.heading,
    fontSize: 18,
    color: COLORS.darkBrown,
    margin: 0,
    fontWeight: 400,
  },
  vpSection: {
    textAlign: 'center',
    marginBottom: 8,
  },
  vpLabel: {
    fontFamily: FONTS.heading,
    fontSize: 13,
    color: COLORS.gold,
    display: 'block',
    marginBottom: 4,
  },
  vpValue: {
    fontFamily: FONTS.heading,
    fontSize: 48,
    color: COLORS.darkBrown,
    lineHeight: 1,
  },
  divider: {
    height: 1,
    background: `linear-gradient(to right, transparent, ${COLORS.goldLight}, transparent)`,
    margin: '12px 0',
  },
  section: {
    marginBottom: 4,
  },
  sectionTitle: {
    fontFamily: FONTS.heading,
    fontSize: 14,
    color: COLORS.gold,
    margin: '0 0 6px',
    fontWeight: 400,
  },
  itemList: {
    listStyle: 'none',
    padding: 0,
    margin: 0,
  },
  item: {
    fontSize: 14,
    color: COLORS.darkBrown,
    padding: '2px 0',
  },
  emptyText: {
    fontSize: 13,
    color: '#999',
    fontStyle: 'italic',
  },
  cardCounts: {
    display: 'flex',
    gap: 16,
  },
  cardCount: {
    fontSize: 14,
    color: COLORS.darkBrown,
  },
  escapeItem: {
    fontSize: 14,
    color: COLORS.jungleGreen,
    padding: '2px 0',
    fontWeight: 600,
  },
  cameraSection: {
    fontSize: 14,
    color: COLORS.gold,
    fontStyle: 'italic',
    textAlign: 'center',
  },
}
