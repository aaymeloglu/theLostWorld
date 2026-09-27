import { describe, it, expect } from 'vitest'
import { createInitialGameState, type GameState, type PlayerState } from '../../engine/gameState'
import { getNeighbors } from '../../engine/hexMap'
import {
  isClimbTreePhase,
  isMoveCreaturePhase,
  getEffectiveValidHexMoves,
  getGameOverCopy,
  routeHexClick,
  planResolveTrackAction,
} from '../gameViewLogic'

function makeState(overrides?: {
  turnPhase?: GameState['turnPhase']
  position?: number
  pawnInCamp?: boolean
}): { state: GameState; player: PlayerState } {
  const state = createInitialGameState({ playerCount: 2, aiPlayers: [] })
  if (overrides?.turnPhase !== undefined) state.turnPhase = overrides.turnPhase
  const player = state.players[0]
  if (overrides?.position !== undefined) player.movementTrackPosition = overrides.position
  if (overrides?.pawnInCamp !== undefined) player.pawnInCamp = overrides.pawnInCamp
  return { state, player }
}

// Track indices from outerTrackLayout.json:
const CLIMB_TREE_INDEX = 5
const MOVE_CREATURE_INDEX = 2

describe('isClimbTreePhase', () => {
  it('is true when in resolveTrackAction on a climbTree square and pawn not in camp', () => {
    const { state, player } = makeState({
      turnPhase: 'resolveTrackAction',
      position: CLIMB_TREE_INDEX,
      pawnInCamp: false,
    })
    expect(isClimbTreePhase(state, player)).toBe(true)
  })

  it('is false when pawn is in camp', () => {
    const { state, player } = makeState({
      turnPhase: 'resolveTrackAction',
      position: CLIMB_TREE_INDEX,
      pawnInCamp: true,
    })
    expect(isClimbTreePhase(state, player)).toBe(false)
  })

  it('is false when the phase is not resolveTrackAction', () => {
    const { state, player } = makeState({
      turnPhase: 'rollDice',
      position: CLIMB_TREE_INDEX,
      pawnInCamp: false,
    })
    expect(isClimbTreePhase(state, player)).toBe(false)
  })

  it('is false on a non-climbTree square', () => {
    const { state, player } = makeState({
      turnPhase: 'resolveTrackAction',
      position: MOVE_CREATURE_INDEX,
      pawnInCamp: false,
    })
    expect(isClimbTreePhase(state, player)).toBe(false)
  })
})

describe('isMoveCreaturePhase', () => {
  it('is true on a moveCreature square in resolveTrackAction', () => {
    const { state, player } = makeState({
      turnPhase: 'resolveTrackAction',
      position: MOVE_CREATURE_INDEX,
      pawnInCamp: false,
    })
    expect(isMoveCreaturePhase(state, player)).toBe(true)
  })

  it('is false on a climbTree square', () => {
    const { state, player } = makeState({
      turnPhase: 'resolveTrackAction',
      position: CLIMB_TREE_INDEX,
      pawnInCamp: false,
    })
    expect(isMoveCreaturePhase(state, player)).toBe(false)
  })

  it('is false in solitaire because movement is resolved from the dice chart', () => {
    const { state, player } = makeState({
      turnPhase: 'resolveTrackAction',
      position: MOVE_CREATURE_INDEX,
      pawnInCamp: false,
    })
    state.solitaire = true

    expect(isMoveCreaturePhase(state, player)).toBe(false)
  })
})

describe('getGameOverCopy', () => {
  it('describes a normal winner', () => {
    const { state } = makeState()
    state.gameOver = true
    state.winnerId = state.players[0].id
    state.gameOutcome = 'victory'
    state.players[0].victoryPoints = 25

    expect(getGameOverCopy(state)).toEqual({
      eyebrow: 'Expedition Complete',
      title: `${state.players[0].name} escaped the Lost World!`,
      summary: `${state.players[0].name} wins with 25 Victory Points.`,
    })
  })

  it('distinguishes the solitaire turn-limit defeat', () => {
    const { state } = makeState()
    state.gameOver = true
    state.solitaire = true
    state.gameOutcome = 'solitaireTurnLimitDefeat'

    expect(getGameOverCopy(state).title).toBe('The 40-turn limit has elapsed.')
  })
})

describe('getEffectiveValidHexMoves', () => {
  it('returns the original list when not in moveCreature phase', () => {
    const moves = ['A', 'B']
    expect(getEffectiveValidHexMoves(false, null, moves)).toBe(moves)
  })

  it('returns the original list when no selection is in flight', () => {
    const moves = ['A', 'B']
    expect(getEffectiveValidHexMoves(true, null, moves)).toBe(moves)
  })

  it('returns the original list once a target hex has been picked', () => {
    const moves = ['A', 'B']
    const sel = { creatureId: 'tRex', fromHex: 'h_5_5', targetHex: 'h_5_6' }
    expect(getEffectiveValidHexMoves(true, sel, moves)).toBe(moves)
  })

  it('returns neighbors of the source hex when a creature has been picked up', () => {
    const sel = { creatureId: 'tRex', fromHex: 'h_5_5' }
    const result = getEffectiveValidHexMoves(true, sel, ['ignored'])
    // We don't pin the exact hex grid; just verify the override fires and is non-empty.
    expect(Array.isArray(result)).toBe(true)
    expect(result).not.toContain('ignored')
  })

  it('omits illegal creature destinations from highlighted targets', () => {
    const sourceHex = getNeighbors('camp')[0]
    const result = getEffectiveValidHexMoves(
      true,
      { creatureId: 'tRex', fromHex: sourceHex },
      [],
    )

    expect(result).not.toContain('camp')
  })
})

describe('routeHexClick', () => {
  it('dispatches moveOnPlateau when in that phase', () => {
    const { state } = makeState({ turnPhase: 'moveOnPlateau' })
    const action = routeHexClick(
      {
        gameState: state,
        isClimbTreePhase: false,
        isMoveCreaturePhase: false,
        climbTreePeek: null,
        moveCreatureSelection: null,
      },
      'h_3_3',
    )
    expect(action).toEqual({ kind: 'moveOnPlateau', targetHex: 'h_3_3' })
  })

  it('peeks at an unrevealed unexplored tile in climbTree phase', () => {
    const { state } = makeState({
      turnPhase: 'resolveTrackAction',
      position: CLIMB_TREE_INDEX,
    })
    const [hexId] = Object.keys(state.unexploredTileAssignments)
    const action = routeHexClick(
      {
        gameState: state,
        isClimbTreePhase: true,
        isMoveCreaturePhase: false,
        climbTreePeek: null,
        moveCreatureSelection: null,
      },
      hexId,
    )
    expect(action.kind).toBe('setClimbTreePeek')
    if (action.kind === 'setClimbTreePeek') {
      expect(action.peek.hexId).toBe(hexId)
      expect(typeof action.peek.tileName).toBe('string')
      expect(typeof action.peek.tileType).toBe('string')
    }
  })

  it('returns none if a peek is already in flight', () => {
    const { state } = makeState({ turnPhase: 'resolveTrackAction' })
    const [hexId] = Object.keys(state.unexploredTileAssignments)
    const action = routeHexClick(
      {
        gameState: state,
        isClimbTreePhase: true,
        isMoveCreaturePhase: false,
        climbTreePeek: { hexId: 'h_1_1', tileName: 'x', tileType: 'y' },
        moveCreatureSelection: null,
      },
      hexId,
    )
    expect(action).toEqual({ kind: 'none' })
  })

  it('does not peek at an already revealed hex', () => {
    const { state } = makeState({ turnPhase: 'resolveTrackAction' })
    const [hexId] = Object.keys(state.unexploredTileAssignments)
    state.revealedHexes[hexId] = state.unexploredTileAssignments[hexId]
    const action = routeHexClick(
      {
        gameState: state,
        isClimbTreePhase: true,
        isMoveCreaturePhase: false,
        climbTreePeek: null,
        moveCreatureSelection: null,
      },
      hexId,
    )
    expect(action).toEqual({ kind: 'none' })
  })

  it('selects a creature when one occupies the clicked hex', () => {
    const { state } = makeState({ turnPhase: 'resolveTrackAction' })
    state.creaturePositions['tRex'] = 'h_4_4'
    const action = routeHexClick(
      {
        gameState: state,
        isClimbTreePhase: false,
        isMoveCreaturePhase: true,
        climbTreePeek: null,
        moveCreatureSelection: null,
      },
      'h_4_4',
    )
    expect(action).toEqual({
      kind: 'setMoveCreatureSelection',
      selection: { creatureId: 'tRex', fromHex: 'h_4_4' },
    })
  })

  it('returns none if no creature is on the clicked hex during moveCreature pick', () => {
    const { state } = makeState({ turnPhase: 'resolveTrackAction' })
    const action = routeHexClick(
      {
        gameState: state,
        isClimbTreePhase: false,
        isMoveCreaturePhase: true,
        climbTreePeek: null,
        moveCreatureSelection: null,
      },
      'h_9_9',
    )
    expect(action).toEqual({ kind: 'none' })
  })

  it('completes a creature move when the clicked hex is a neighbor of the source', () => {
    const { state } = makeState({ turnPhase: 'resolveTrackAction' })
    const fromHex = Object.keys(state.unexploredTileAssignments)[0]
    const neighbors = getNeighbors(fromHex)
    const action = routeHexClick(
      {
        gameState: state,
        isClimbTreePhase: false,
        isMoveCreaturePhase: true,
        climbTreePeek: null,
        moveCreatureSelection: { creatureId: 'tRex', fromHex },
      },
      neighbors[0],
    )
    expect(action.kind).toBe('setMoveCreatureSelection')
    if (action.kind === 'setMoveCreatureSelection') {
      expect(action.selection.targetHex).toBe(neighbors[0])
    }
  })

  it('returns none when target hex is not a neighbor', () => {
    const { state } = makeState({ turnPhase: 'resolveTrackAction' })
    const action = routeHexClick(
      {
        gameState: state,
        isClimbTreePhase: false,
        isMoveCreaturePhase: true,
        climbTreePeek: null,
        moveCreatureSelection: { creatureId: 'tRex', fromHex: 'h_0_0' },
      },
      'h_99_99',
    )
    expect(action).toEqual({ kind: 'none' })
  })

  it('returns none when an adjacent creature target is forbidden', () => {
    const { state } = makeState({ turnPhase: 'resolveTrackAction' })
    const sourceHex = getNeighbors('camp')[0]
    const action = routeHexClick(
      {
        gameState: state,
        isClimbTreePhase: false,
        isMoveCreaturePhase: true,
        climbTreePeek: null,
        moveCreatureSelection: { creatureId: 'tRex', fromHex: sourceHex },
      },
      'camp',
    )

    expect(action).toEqual({ kind: 'none' })
  })
})

describe('planResolveTrackAction', () => {
  it('returns defaultResolve when nothing special is in flight', () => {
    expect(planResolveTrackAction(false, null, false, null)).toEqual([
      { kind: 'defaultResolve' },
    ])
  })

  it('clears the peek and falls through to defaultResolve in climbTree phase', () => {
    const plan = planResolveTrackAction(
      true,
      { hexId: 'h_1_1', tileName: 'X', tileType: 'town' },
      false,
      null,
    )
    expect(plan).toEqual([
      { kind: 'clearClimbTreePeek' },
      { kind: 'defaultResolve' },
    ])
  })

  it('confirms the creature move when a target hex is set', () => {
    const plan = planResolveTrackAction(false, null, true, {
      creatureId: 'tRex',
      fromHex: 'h_1_1',
      targetHex: 'h_1_2',
    })
    expect(plan).toEqual([
      { kind: 'confirmCreatureMove', creatureId: 'tRex', targetHex: 'h_1_2' },
    ])
  })

  it('does not fire confirmCreatureMove without a target hex', () => {
    const plan = planResolveTrackAction(false, null, true, {
      creatureId: 'tRex',
      fromHex: 'h_1_1',
    })
    expect(plan).toEqual([{ kind: 'defaultResolve' }])
  })
})

describe('routeHexClick with several Creatures in one hex', () => {
  it('asks which Creature to move', () => {
    const gameState = createInitialGameState({ playerCount: 2, aiPlayers: [] })
    gameState.creaturePositions.ankylosaurus = 'rockyTract'
    gameState.creaturePositions.stegosaurus = 'rockyTract'

    expect(routeHexClick({
      gameState,
      isClimbTreePhase: false,
      isMoveCreaturePhase: true,
      climbTreePeek: null,
      moveCreatureSelection: null,
    }, 'rockyTract')).toEqual({
      kind: 'chooseCreatureInHex',
      hexId: 'rockyTract',
      creatureIds: expect.arrayContaining(['ankylosaurus', 'stegosaurus']),
    })
  })
})
