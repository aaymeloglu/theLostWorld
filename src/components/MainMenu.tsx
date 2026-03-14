/**
 * Main menu screen with Victorian expedition journal styling.
 */

import { COLORS, FONTS } from '../styles/theme'

interface MainMenuProps {
  onNewGame: () => void
}

export function MainMenu({ onNewGame }: MainMenuProps) {
  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.ornamentTop}>--- * ---</div>

        <h1 style={styles.title}>Dinosaurs of the Lost World</h1>

        <p style={styles.subtitle}>
          A faithful adaptation of the 1987 Avalon Hill classic
        </p>

        <div style={styles.divider} />

        <div style={styles.buttonGroup}>
          <button style={styles.button} onClick={onNewGame}>
            New Game
          </button>
          <button style={{ ...styles.button, ...styles.buttonDisabled }} disabled>
            Load Game
          </button>
        </div>

        <div style={styles.ornamentBottom}>--- * ---</div>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    background: `linear-gradient(135deg, ${COLORS.darkBrown} 0%, #3d2b10 50%, ${COLORS.darkBrown} 100%)`,
    fontFamily: FONTS.body,
  },
  card: {
    background: `linear-gradient(to bottom, ${COLORS.parchmentLight}, ${COLORS.parchment}, ${COLORS.parchmentDark})`,
    borderRadius: 8,
    padding: '60px 80px',
    maxWidth: 600,
    width: '90%',
    textAlign: 'center',
    boxShadow: `0 8px 32px ${COLORS.shadow}, inset 0 1px 0 rgba(255,255,255,0.3)`,
    border: `3px double ${COLORS.gold}`,
    position: 'relative',
  },
  ornamentTop: {
    fontFamily: FONTS.heading,
    color: COLORS.gold,
    fontSize: 18,
    marginBottom: 16,
    letterSpacing: 8,
  },
  title: {
    fontFamily: FONTS.heading,
    fontSize: 42,
    color: COLORS.darkBrown,
    margin: '0 0 16px',
    lineHeight: 1.2,
    fontWeight: 400,
    textShadow: '1px 1px 2px rgba(139, 105, 20, 0.2)',
  },
  subtitle: {
    fontFamily: FONTS.body,
    fontSize: 18,
    color: COLORS.gold,
    fontStyle: 'italic',
    margin: 0,
  },
  divider: {
    width: '60%',
    height: 1,
    background: `linear-gradient(to right, transparent, ${COLORS.gold}, transparent)`,
    margin: '32px auto',
  },
  buttonGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    alignItems: 'center',
  },
  button: {
    fontFamily: FONTS.heading,
    fontSize: 20,
    padding: '14px 48px',
    background: `linear-gradient(to bottom, ${COLORS.darkBrown}, #1a0f00)`,
    color: COLORS.parchment,
    border: `2px solid ${COLORS.gold}`,
    borderRadius: 4,
    cursor: 'pointer',
    letterSpacing: 2,
    transition: 'all 0.2s',
    width: 260,
  },
  buttonDisabled: {
    opacity: 0.4,
    cursor: 'not-allowed',
  },
  ornamentBottom: {
    fontFamily: FONTS.heading,
    color: COLORS.gold,
    fontSize: 18,
    marginTop: 32,
    letterSpacing: 8,
  },
}
