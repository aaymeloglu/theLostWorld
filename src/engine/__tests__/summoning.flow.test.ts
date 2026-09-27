import { describe, expect, it } from 'vitest'
import { getAdventure } from '../adventureData'
import { drawEventCard, resolvePendingEvent } from '../cards'
import { createInitialGameState, type GameState, type PlayerState } from '../gameState'
import { advanceTurn } from '../turnMachine'

/** An expedition about to land on an Adventure frame with a roll of 1. */
function landOn(adventureId: string, frameNumber: number, player: Partial<PlayerState> = {}): GameState {
  const state = createInitialGameState({ playerCount: 2, aiPlayers: [] }, () => 0.5)
  Object.assign(state.players[0], {
    pawnHexId: getAdventure(adventureId).landmarkId,
    pawnInCamp: false,
    currentAdventure: adventureId,
    currentAdventureFrame: frameNumber - 1,
    ...player,
  })
  state.turnPhase = 'adventure'
  return advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 1 })
}

/** Fight the pending battle with a creature roll of 1 and an expedition roll of 6. */
function fight(state: GameState): GameState {
  const rolled = advanceTurn(state, { type: 'revealCreatureStrength', dieRoll: 1 })
  return advanceTurn(rolled, { type: 'resolveCombat', weaponChoices: [], expeditionDieRolls: [6] })
}

describe('Creatures summoned to a battle are placed in its hex (§12.1)', () => {
  it('fight at their normal strength away from home: the Indians at the Pinnacle (I10)', () => {
    const state = landOn('I', 10)
    expect(state.creaturePositions.indians).toBe('pinnacle')
    expect(fight(state).lastCombatResult?.creatureStrength).toBe(5 + 1)
  })

  it('keep their home strength in their own Landmark: the Indians in the Caves (F12)', () => {
    const state = landOn('F', 12)
    expect(state.creaturePositions.indians).toBe('indianCaves')
    expect(fight(state).lastCombatResult?.creatureStrength).toBe(7 + 1)
  })

  it('come to the expedition for an Event Card battle too (evt_19 at the Pinnacle)', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.players[0].pawnHexId = 'pinnacle'
    state.players[0].pawnInCamp = false
    state.eventDeck = ['evt_19']
    const battle = resolvePendingEvent(drawEventCard(state, 0), { type: 'resolveForcedCreatureBattleLoseFutureAlliance' })

    expect(battle.creaturePositions.indians).toBe('pinnacle')
    expect(fight(battle).lastCombatResult?.creatureStrength).toBe(5 + 1)
  })

  it('bring an off-board Creature onto the plateau, which leaves again when beaten', () => {
    // The Apatosaurus Swamp discovered on a real site hex; the Tyrannosaurus Lair is still hidden.
    const swampHex = 'hex_0_-2'
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] }, () => 0.5)
    delete state.unexploredTileAssignments[swampHex]
    state.revealedHexes[swampHex] = 'landmark-apatosaurus-swamp'
    state.creaturePositions.tyrannosaurus = ''
    Object.assign(state.players[0], {
      pawnHexId: swampHex,
      pawnInCamp: false,
      currentAdventure: 'A',
      currentAdventureFrame: 0,
      tools: ['rifle', 'rifle'],
      rifleAmmo: [5, 5],
    })
    state.turnPhase = 'adventure'

    // A1 "Carnivores hunt here! Battle Tyrannosaurus."
    let battle = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 1 })
    expect(battle.creaturePositions.tyrannosaurus).toBe(swampHex)

    battle = advanceTurn(battle, { type: 'revealCreatureStrength', dieRoll: 1 })
    battle = advanceTurn(battle, {
      type: 'resolveCombat',
      weaponChoices: [{ type: 'rifle', rifleIndex: 0 }, { type: 'rifle', rifleIndex: 1 }],
      expeditionDieRolls: [6, 6, 6],
    })
    expect(battle.lastCombatResult?.outcome).toBe('win')
    expect(battle.creaturePositions.tyrannosaurus).toBe('')
  })

  it('stay put when they may not enter the hex (§16.2: only some Creatures enter the Central Lake)', () => {
    const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    state.players[0].pawnHexId = 'centralLake'
    state.players[0].pawnInCamp = false
    state.players[0].tools = ['canoe']
    state.eventDeck = ['evt_29']
    const tyrannosaurusBefore = state.creaturePositions.tyrannosaurus

    // evt_29 rolls a 1: battle the Tyrannosaurus.
    const battle = resolvePendingEvent(drawEventCard(state, 0), {
      type: 'resolveChoiceReturnToCampOrRollEncounter', choice: 'rollEncounter',
    }, () => 0.01)
    expect(battle.pendingCreatureAttack?.creatureId).toBe('tyrannosaurus')
    expect(battle.creaturePositions.tyrannosaurus).toBe(tyrannosaurusBefore)
  })
})
