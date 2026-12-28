import { describe, expect, it } from 'vitest'
import { createInitialGameState, type GameState } from '../gameState'
import { advanceTurn } from '../turnMachine'

function reachPinnacleEscapeFrame(victoryPoints: number, escapeItems: string[]): GameState {
  let state = createInitialGameState({
    playerCount: 1,
    aiPlayers: [],
    playerNames: ['Alice'],
  })
  state.players[0].pawnHexId = 'pinnacle'
  state.players[0].pawnInCamp = false
  state.players[0].victoryPoints = victoryPoints
  state.players[0].escapeItems = escapeItems
  state.players[0].experienceCards = ['exp_12']

  state = advanceTurn(state, { type: 'skipToAdventure' })
  state = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 5 })
  state = advanceTurn(state, { type: 'useAdventureExperienceCard', cardId: 'exp_12' })
  state = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 6 })

  expect(state.players[0].currentAdventure).toBe('I')
  expect(state.players[0].currentAdventureFrame).toBe(14)
  expect(state.turnPhase).toBe('adventureEnd')
  return state
}

describe('victory and escape flow', () => {
  it('wins by completing the Pinnacle escape frame with 25 VP and Rope', () => {
    const atEscapeFrame = reachPinnacleEscapeFrame(25, ['rope'])
    const finished = advanceTurn(atEscapeFrame, { type: 'endAdventure' })

    expect(finished.gameOver).toBe(true)
    expect(finished.winnerId).toBe(0)
    expect(finished.gameOutcome).toBe('victory')
    expect(finished.players[0].currentAdventure).toBeNull()
    expect(finished.gameLog.at(-1)).toContain('escapes the Lost World')
  })

  it('checks VP at the escape frame, allowing points earned during the Adventure', () => {
    let state = createInitialGameState({ playerCount: 1, aiPlayers: [] })
    state.players[0].pawnHexId = 'pinnacle'
    state.players[0].pawnInCamp = false
    state.players[0].victoryPoints = 24
    state.players[0].escapeItems = ['rope']

    state = advanceTurn(state, { type: 'skipToAdventure' })
    state = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 2 })
    expect(state.players[0].victoryPoints).toBe(25)
    state = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 6 })
    state = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 6 })
    state = advanceTurn(state, { type: 'endAdventure' })

    expect(state.gameOver).toBe(true)
    expect(state.winnerId).toBe(0)
    expect(state.gameOutcome).toBe('victory')
  })

  it.each([
    { label: 'only 24 VP', victoryPoints: 24, escapeItems: ['rope'] },
    { label: 'no matching item', victoryPoints: 25, escapeItems: [] },
  ])('completes without winning with $label and permits a retry', ({ victoryPoints, escapeItems }) => {
    let state = reachPinnacleEscapeFrame(victoryPoints, escapeItems)
    state = advanceTurn(state, { type: 'endAdventure' })

    expect(state.gameOver).toBe(false)
    expect(state.winnerId).toBeNull()
    expect(state.players[0].completedAdventures).toContain('I')
    expect(state.gameLog.at(-1)).toContain('Try again next turn')

    state = advanceTurn(state, { type: 'endTurn' })
    state = advanceTurn(state, { type: 'skipToAdventure' })
    expect(state.turnPhase).toBe('adventure')
    expect(state.players[0].currentAdventure).toBe('I')
  })

  it('rejects every action once a winner has escaped', () => {
    const finished = advanceTurn(
      reachPinnacleEscapeFrame(25, ['evt_21']),
      { type: 'endAdventure' },
    )

    expect(() => advanceTurn(finished, { type: 'endTurn' })).toThrow(
      'Cannot advance a game that is already over',
    )
  })
})
