import { describe, expect, it } from 'vitest'
import { createInitialGameState, type GameState } from '../gameState'
import { getHexesByLandmarkId, getNeighbors, hexDistance, HEX_MAP } from '../hexMap'
import {
  getForcedMoveDestinations,
  getLostDestinations,
  getSolitaireForcedMoveDestination,
} from '../hexMovement'
import { drawEventCard } from '../cards'
import { advanceTurn } from '../turnMachine'
import { getInteractionPlayerIndex } from '../interaction'
import { chooseAIAction, RandomAI } from '../../ai/aiPlayer'
import { repairPendingLostMove } from '../saveLoad'

/** Random source that rolls the given die faces in order, repeating the last. */
function dice(...faces: number[]): () => number {
  let next = 0
  return () => (faces[Math.min(next++, faces.length - 1)] - 0.5) / 6
}

/** A plateau with every site explored and no Creatures, so nothing stops movement. */
function openPlateau(playerCount = 2, solitaire = false): GameState {
  const state = createInitialGameState({ playerCount, aiPlayers: [], solitaire })
  for (const [hexId, tileId] of Object.entries(state.unexploredTileAssignments)) {
    state.revealedHexes[hexId] = tileId.startsWith('hazard') ? 'nothing-1' : tileId
  }
  state.unexploredTileAssignments = {}
  for (const creatureId of Object.keys(state.creaturePositions)) state.creaturePositions[creatureId] = ''
  return state
}

const lake = getHexesByLandmarkId('centralLake').id
const wateringPlace = getHexesByLandmarkId('wateringPlace').id
const lakeshoreHex = Object.values(HEX_MAP).find((hex) => hex.isLakeshore && !hex.isLandmark)!.id

describe('Lost! destinations (evt_30)', () => {
  it('are exactly the rolled number of hexes away when nothing is in the way', () => {
    const state = openPlateau()
    state.players[0].pawnHexId = 'pinnacle'
    state.players[0].pawnInCamp = false

    const destinations = getForcedMoveDestinations(state, 0, 2)
    expect(destinations.length).toBeGreaterThan(0)
    expect(destinations.every((hexId) => hexDistance('pinnacle', hexId) === 2)).toBe(true)
  })

  it('keep out of the Central Lake without a Canoe', () => {
    const state = openPlateau()
    state.players[0].pawnHexId = lakeshoreHex
    state.players[0].pawnInCamp = false

    expect(getForcedMoveDestinations(state, 0, 1)).not.toContain(lake)
    state.players[0].tools = ['canoe']
    expect(getForcedMoveDestinations(state, 0, 1)).toContain(lake)
  })

  it('end early where movement must stop: an Unexplored Site', () => {
    const state = openPlateau()
    state.players[0].pawnHexId = 'pinnacle'
    state.players[0].pawnInCamp = false
    const neighbor = getNeighbors('pinnacle').find((hexId) => hexId !== lake && !HEX_MAP[hexId].isLandmark)!
    state.unexploredTileAssignments[neighbor] = 'nothing-1'
    delete state.revealedHexes[neighbor]

    expect(getForcedMoveDestinations(state, 0, 3)).toContain(neighbor)
  })

  it('in solitaire follow the rolled direction, turning right past Camp', () => {
    const state = openPlateau(1, true)
    const camp = getHexesByLandmarkId('camp').id
    const start = getNeighbors(camp).find((hexId) => hexId !== lake)!
    state.players[0].pawnHexId = start
    state.players[0].pawnInCamp = false

    const destinations = [1, 2, 3, 4, 5, 6].map((direction) =>
      getSolitaireForcedMoveDestination(state, 0, direction, 1))
    expect(destinations).not.toContain(camp)
    expect(destinations.every((hexId) => hexDistance(start, hexId) === 1)).toBe(true)
  })
})

describe('Lost! (evt_30) through the turn machine', () => {
  function drawLost(playerCount: number, drawer: number, faces: number[]): GameState {
    const state = openPlateau(playerCount)
    state.currentPlayerIndex = drawer
    state.turnPhase = 'moveOnPlateau'
    state.players[drawer].pawnHexId = 'pinnacle'
    state.players[drawer].pawnInCamp = false
    state.eventDeck = ['evt_30', 'evt_06']
    return drawEventCard(state, drawer, dice(...faces))
  }

  it("is moved by the player on the drawer's right, by a rolled distance", () => {
    const lost = drawLost(3, 1, [2])

    expect(lost.pendingEventResolution).toEqual({
      kind: 'forcedExpeditionMovement',
      cardId: 'evt_30',
      playerIndex: 1,
      distance: 2,
      chooserIndex: 0,
    })
    expect(getInteractionPlayerIndex(lost)).toBe(0)
    expect(getLostDestinations(lost).every((hexId) => hexDistance('pinnacle', hexId) === 2)).toBe(true)
    expect(drawLost(3, 0, [2]).pendingEventResolution).toMatchObject({ chooserIndex: 2 })
  })

  it('rejects a hex the roll does not reach, then moves, exits the Adventure, and ends the turn', () => {
    const lost = drawLost(2, 0, [2])
    lost.players[0].currentAdventure = 'O'
    lost.players[0].currentAdventureFrame = 4
    lost.players[0].experienceCards = ['exp_01']
    const destination = getLostDestinations(lost)[0]

    expect(() => advanceTurn(lost, {
      type: 'resolveEvent',
      action: { type: 'resolveForcedExpeditionMovement', targetHex: getNeighbors('pinnacle')[0] },
    })).toThrow('must be moved 2 hexes')

    const moved = advanceTurn(lost, {
      type: 'resolveEvent',
      action: { type: 'resolveForcedExpeditionMovement', targetHex: destination },
    })
    expect(moved.players[0].pawnHexId).toBe(destination)
    expect(moved.players[0].currentAdventure).toBeNull()
    expect(moved.experienceDiscard).toContain('exp_01')
    expect(moved.pendingEventResolution).toBeNull()
    expect(moved.turnPhase).toBe('endTurn')
  })

  it('arrives like a normal move: an Unexplored Site is revealed', () => {
    const lost = drawLost(2, 0, [1])
    const site = getNeighbors('pinnacle').find((hexId) => hexId !== lake && !HEX_MAP[hexId].isLandmark)!
    lost.unexploredTileAssignments[site] = 'nothing-1'
    delete lost.revealedHexes[site]

    const moved = advanceTurn(lost, {
      type: 'resolveEvent',
      action: { type: 'resolveForcedExpeditionMovement', targetHex: site },
    })
    expect(moved.unexploredTileAssignments[site]).toBeUndefined()
    expect(moved.players[0].pawnHexId).toBe(site)
  })

  it('arrives like a normal move: the Watering Place draws an Event Card', () => {
    const state = openPlateau(2)
    const start = getNeighbors(wateringPlace)[0]
    state.turnPhase = 'moveOnPlateau'
    state.players[0].pawnHexId = start
    state.players[0].pawnInCamp = false
    state.eventDeck = ['evt_30', 'evt_06']
    const lost = drawEventCard(state, 0, dice(1))

    const moved = advanceTurn(lost, {
      type: 'resolveEvent',
      action: { type: 'resolveForcedExpeditionMovement', targetHex: wateringPlace },
    })
    expect(moved.players[0].eventCards).toContain('evt_06')
  })

  it('lets a computer rival choose the destination', () => {
    const lost = drawLost(2, 0, [2])
    lost.players[1].isAI = true

    const action = chooseAIAction(lost, new RandomAI(() => 0.5))
    expect(action).toMatchObject({ type: 'resolveEvent', action: { type: 'resolveForcedExpeditionMovement' } })
    expect(() => advanceTurn(lost, action as never)).not.toThrow()
  })

  it('moves a solitaire expedition one way, by rolled distance and direction', () => {
    const state = openPlateau(1, true)
    state.turnPhase = 'moveOnPlateau'
    state.players[0].pawnHexId = 'pinnacle'
    state.players[0].pawnInCamp = false
    state.eventDeck = ['evt_30', 'evt_06']

    const lost = drawEventCard(state, 0, dice(2, 4))
    expect(lost.pendingEventResolution).toMatchObject({ distance: 2, directionDie: 4, chooserIndex: 0 })
    expect(getLostDestinations(lost)).toHaveLength(1)
  })

  it('rolls the move for a Lost! card left pending by an older save', () => {
    const state = openPlateau(2)
    state.turnPhase = 'resolveEvent'
    state.pendingEventResumePhase = 'endTurn'
    state.pendingEventResolution = { kind: 'forcedExpeditionMovement', cardId: 'evt_30', playerIndex: 1 }

    expect(repairPendingLostMove(state, dice(5)).pendingEventResolution).toEqual({
      kind: 'forcedExpeditionMovement',
      cardId: 'evt_30',
      playerIndex: 1,
      distance: 5,
      chooserIndex: 0,
    })
  })
})
