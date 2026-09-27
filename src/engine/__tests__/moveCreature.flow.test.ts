import { describe, expect, it } from 'vitest'
import { MOVEMENT_TRACK } from '../board'
import { canDeclareExpeditionAttack } from '../combat'
import { createInitialGameState, type GameState } from '../gameState'
import { canCreatureAttackExpedition } from '../trackActions'
import { advanceTurn } from '../turnMachine'
import { drawEventCard, playEventCard, resolvePendingEvent } from '../cards'

/** Ann (seat 0) has landed on Move a Creature; Bo waits in the Rocky Tract with the Ankylosaurus. */
function moveCreatureTurn(): GameState {
  const state = createInitialGameState({ playerCount: 2, aiPlayers: [], playerNames: ['Ann', 'Bo'] })
  state.turnPhase = 'resolveTrackAction'
  state.players[0].movementTrackPosition = MOVEMENT_TRACK.findIndex((square) => square.type === 'moveCreature')
  state.players[0].pawnInCamp = false
  state.players[0].pawnHexId = 'rockyTract'
  state.players[1].pawnInCamp = false
  state.players[1].pawnHexId = 'rockyTract'
  state.creaturePositions.ankylosaurus = 'rockyTract'
  return state
}

function sendAnkylosaurusAt(state: GameState, defenderIndex: number): GameState {
  return advanceTurn(state, {
    type: 'resolveTrackAction',
    choice: { type: 'moveCreature', creatureId: 'ankylosaurus', attackExpeditionId: state.players[defenderIndex].id },
  })
}

describe('Move a Creature attacks (V-22)', () => {
  it('leave the mover their plateau move after the victim is chased back to Camp', () => {
    let state = sendAnkylosaurusAt(moveCreatureTurn(), 1)
    state = advanceTurn(state, { type: 'revealCreatureStrength', dieRoll: 6 })
    state = advanceTurn(state, { type: 'resolveCombat', weaponChoices: [], expeditionDieRolls: [1] })
    state = advanceTurn(state, { type: 'continueCombat' })
    expect(state.turnPhase).toBe('chase')

    // Bo flees 15 spaces straight to Camp.
    for (let round = 0; round < 3 && state.turnPhase === 'chase'; round++) {
      state = advanceTurn(state, { type: 'advanceChase', expeditionDieRoll: 5, creatureDieRoll: 1 })
    }
    expect(state.players[1].pawnHexId).toBe('camp')
    expect(state.currentPlayerIndex).toBe(0)
    expect(state.turnPhase).toBe('moveOnPlateau')
    expect(state.combatResumePhase).toBeNull()
  })

  it('cannot target the mover\'s own expedition', () => {
    const state = moveCreatureTurn()
    expect(canCreatureAttackExpedition(state, 'ankylosaurus', 0, 0)).toBe(false)
    expect(() => sendAnkylosaurusAt(state, 0)).toThrow('cannot attack expedition')
  })

  it('cannot send the Indians or Apemen against their own Allies (§8.53)', () => {
    const state = moveCreatureTurn()
    state.creaturePositions.indians = 'rockyTract'
    state.players[1].allies = ['indianAlly']
    state.players[1].allyUses.indianAlly = 3

    expect(canCreatureAttackExpedition(state, 'indians', 1, 0)).toBe(false)
    expect(() => advanceTurn(state, {
      type: 'resolveTrackAction',
      choice: { type: 'moveCreature', creatureId: 'indians', attackExpeditionId: state.players[1].id },
    })).toThrow('cannot attack expedition')
    expect(canCreatureAttackExpedition(state, 'ankylosaurus', 1, 0)).toBe(true)
  })

  it('leaves the mover\'s own expedition attack open (§8.3)', () => {
    let state = sendAnkylosaurusAt(moveCreatureTurn(), 1)
    expect(state.hasDeclaredAttackThisTurn).toBe(false)

    state = advanceTurn(state, { type: 'revealCreatureStrength', dieRoll: 1 })
    state = advanceTurn(state, { type: 'resolveCombat', weaponChoices: [], expeditionDieRolls: [6] })
    state = advanceTurn(state, { type: 'continueCombat' })
    state = advanceTurn(state, { type: 'moveOnPlateau', targetHex: 'rockyTract' })
    expect(canDeclareExpeditionAttack(state, 0, 1)).toBe(true)
  })

  it('can be skipped (§5.33)', () => {
    const state = advanceTurn(moveCreatureTurn(), { type: 'resolveTrackAction' })
    expect(state.turnPhase).toBe('moveOnPlateau')
    expect(state.creaturePositions.ankylosaurus).toBe('rockyTract')
  })
})

describe('Battles started by Event Cards resume the turn (V-23)', () => {
  function eventSquareDraw(cardId: string): GameState {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.turnPhase = 'resolveTrackAction'
    state.players[0].pawnHexId = 'pinnacle'
    state.players[0].pawnInCamp = false
    state.eventDeck = [cardId]
    return drawEventCard(state, 0, () => 0.01, 'moveOnPlateau')
  }

  it('returns to the plateau move after winning an Event-square battle', () => {
    // evt_19: the Indians attack.
    let state = resolvePendingEvent(eventSquareDraw('evt_19'), { type: 'resolveForcedCreatureBattleLoseFutureAlliance' })
    expect(state.combatResumePhase).toBe('moveOnPlateau')
    state = advanceTurn(state, { type: 'revealCreatureStrength', dieRoll: 1 })
    state.players[0].tools = ['rifle', 'rifle']
    state.players[0].rifleAmmo = [5, 5]
    state = advanceTurn(state, {
      type: 'resolveCombat',
      weaponChoices: [{ type: 'rifle', rifleIndex: 0 }, { type: 'rifle', rifleIndex: 1 }],
      expeditionDieRolls: [6, 6, 6],
    })
    expect(state.lastCombatResult?.outcome).toBe('win')
    expect(advanceTurn(state, { type: 'continueCombat' }).turnPhase).toBe('moveOnPlateau')
  })

  it('still ends the turn when the drawer loses and is chased to Camp', () => {
    let state = resolvePendingEvent(eventSquareDraw('evt_19'), { type: 'resolveForcedCreatureBattleLoseFutureAlliance' })
    state = advanceTurn(state, { type: 'revealCreatureStrength', dieRoll: 6 })
    state = advanceTurn(state, { type: 'resolveCombat', weaponChoices: [], expeditionDieRolls: [1] })
    state = advanceTurn(state, { type: 'continueCombat' })
    for (let round = 0; round < 3 && state.turnPhase === 'chase'; round++) {
      state = advanceTurn(state, { type: 'advanceChase', expeditionDieRoll: 5, creatureDieRoll: 1 })
    }
    expect(state.turnPhase).toBe('endTurn')
  })

  it('lets a rescue won at the start of the turn go on to the roll', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.turnPhase = 'rollDice'
    state.revealedHexes['hex_0_-2'] = 'landmark-apetown'
    delete state.unexploredTileAssignments['hex_0_-2']
    state.players[0].pawnHexId = 'hex_0_-2'
    state.players[0].pawnInCamp = false
    state.players[0].eventCards = ['evt_22']
    state.players[0].tools = ['gasBomb']

    let battle = resolvePendingEvent(playEventCard(state, 0, 'evt_22'), { type: 'resolveRescueIndianPrince', choice: 'battleApemen' })
    battle = advanceTurn(battle, { type: 'revealCreatureStrength', dieRoll: 6 })
    battle = advanceTurn(battle, { type: 'resolveCombat', weaponChoices: [{ type: 'gasBomb' }], expeditionDieRolls: [1] })
    const after = advanceTurn(battle, { type: 'continueCombat' })

    expect(after.players[0].escapeItems).toContain('evt_22')
    expect(after.turnPhase).toBe('rollDice')
  })
})
