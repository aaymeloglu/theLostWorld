/**
 * Victorian expedition journal aesthetic theme constants.
 */

export const COLORS = {
  parchment: '#f4e4c1',
  parchmentLight: '#faf3e3',
  parchmentDark: '#e8d5a8',
  gold: '#8b6914',
  goldLight: '#c9a84c',
  darkBrown: '#2d1b00',
  jungleGreen: '#4a7c59',
  jungleGreenLight: '#6da97e',
  dangerRed: '#8b0000',
  dangerRedLight: '#b33333',
  unexploredGreen: '#2e5435',
  revealedGold: '#c9a84c',
  hazardRed: '#7a2020',
  campBrown: '#8b6c42',
  emptyGreen: '#a8c9a0',
  trackBg: '#d4c4a0',
  trackBorder: '#8b6914',
  white: '#ffffff',
  black: '#000000',
  shadow: 'rgba(45, 27, 0, 0.3)',

  // Player colors
  playerRed: '#c0392b',
  playerBlue: '#2980b9',
  playerGreen: '#27ae60',
  playerYellow: '#f1c40f',
} as const

export const PLAYER_COLOR_MAP: Record<string, string> = {
  red: COLORS.playerRed,
  blue: COLORS.playerBlue,
  green: COLORS.playerGreen,
  yellow: COLORS.playerYellow,
}

export const FONTS = {
  heading: "'IM Fell English', 'Georgia', serif",
  body: "'Crimson Text', 'Georgia', serif",
  mono: "'Courier New', monospace",
} as const

export const SQUARE_TYPE_ICONS: Record<string, string> = {
  climbTree: '\u{1F333}',
  findTrail: '\u{1F9B6}',
  moveCreature: '\u{1F995}',
  experience: '\u2B50',
  event: '\u26A1',
  findTool: '\u{1F527}',
  start: '\u{1F3E0}',
}
