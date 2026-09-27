import { describe, expect, it } from 'vitest'
import { ADVENTURES, getAdventure } from '../adventureData'
import { createInitialGameState, type PlayerState } from '../gameState'
import { advanceTurn } from '../turnMachine'

function beforeFrame(
  adventureId: string,
  frameNumber: number,
  playerOverrides: Partial<PlayerState> = {},
) {
  const state = createInitialGameState({ playerCount: 2, aiPlayers: [] }, () => 0.5)
  const player = state.players[0]
  player.pawnHexId = getAdventure(adventureId).landmarkId
  player.pawnInCamp = false
  player.currentAdventure = adventureId
  player.currentAdventureFrame = frameNumber - 1
  Object.assign(player, playerOverrides)
  state.turnPhase = 'adventure'
  return state
}

describe('remaining Adventure semantics through advanceTurn', () => {
  it.each([
    ['A', 7],
    ['B', 8],
    ['F', 7],
    ['G', 6],
    ['O', 6],
  ] as const)('records the backward-next-move instruction at %s%d', (adventureId, frameNumber) => {
    const state = advanceTurn(
      beforeFrame(adventureId, frameNumber),
      { type: 'rollAdventureDie', dieRoll: 1 },
    )

    expect(state.players[0].currentAdventureFrame).toBe(frameNumber)
    expect(state.players[0].adventureMoveRequirement).toBe('backward')
  })

  it('does not impose A7 or O6 backward movement when the required Tool is present', () => {
    const withCanoe = advanceTurn(
      beforeFrame('A', 7, { tools: ['canoe'] }),
      { type: 'rollAdventureDie', dieRoll: 1 },
    )
    expect(withCanoe.players[0].currentAdventureFrame).toBe(9)
    expect(withCanoe.players[0].adventureMoveRequirement).toBeNull()

    const withMachete = advanceTurn(
      beforeFrame('O', 6, { tools: ['machete'] }),
      { type: 'rollAdventureDie', dieRoll: 1 },
    )
    expect(withMachete.players[0].currentAdventureFrame).toBe(6)
    expect(withMachete.players[0].adventureMoveRequirement).toBeNull()
  })

  it.each([6, 11])('keeps a Protective Cage holder in the Pterodactyl Rookery at J%d', (frameNumber) => {
    const withCage = advanceTurn(
      beforeFrame('J', frameNumber, { tools: ['protectiveCage'] }),
      { type: 'rollAdventureDie', dieRoll: 1 },
    )
    expect(withCage.players[0].currentAdventure).toBe('J')
    expect(withCage.players[0].currentAdventureFrame).toBe(frameNumber)
    expect(withCage.turnPhase).toBe('adventure')

    // The Hose & Protective Clothing set is not a Protective Cage.
    const withClothing = advanceTurn(
      beforeFrame('J', frameNumber, { tools: ['hose', 'protectiveClothing'] }),
      { type: 'rollAdventureDie', dieRoll: 1 },
    )
    expect(withClothing.turnPhase).toBe('adventureEnd')
  })

  it('moves backward by the next roll and exits when that movement passes frame 1', () => {
    let state = advanceTurn(
      beforeFrame('G', 6),
      { type: 'rollAdventureDie', dieRoll: 1 },
    )
    state = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 6 })

    expect(state.players[0].currentAdventure).toBeNull()
    expect(state.players[0].currentAdventureFrame).toBe(0)
    expect(state.players[0].adventureMoveRequirement).toBeNull()
    expect(state.turnPhase).toBe('endTurn')
    expect(state.gameLog).toContainEqual(expect.stringContaining('Forced backward past the start'))
  })

  it('uses an Experience Card movement value backward when required', () => {
    let state = advanceTurn(
      beforeFrame('B', 8, { experienceCards: ['exp_05'] }),
      { type: 'rollAdventureDie', dieRoll: 1 },
    )
    state = advanceTurn(state, {
      type: 'useAdventureExperienceCard',
      cardId: 'exp_05',
    })

    expect(state.players[0].currentAdventureFrame).toBe(6)
    expect(state.players[0].adventureMoveRequirement).toBeNull()
    expect(state.experienceDiscard).toContain('exp_05')
  })

  it.each([
    ['A', 3],
    ['C', 4],
    ['E', 8],
    ['I', 5],
    ['L', 4],
    ['O', 2],
    ['O', 12],
  ] as const)('records the Experience-Card requirement at %s%d', (adventureId, frameNumber) => {
    const state = advanceTurn(
      beforeFrame(adventureId, frameNumber),
      { type: 'rollAdventureDie', dieRoll: 1 },
    )

    expect(state.players[0].currentAdventureFrame).toBe(frameNumber)
    expect(state.players[0].adventureMoveRequirement).toBe('experienceCard')
  })

  it('requires an owned Experience Card to leave a constrained frame', () => {
    let state = advanceTurn(
      beforeFrame('A', 3, { experienceCards: ['exp_05'] }),
      { type: 'rollAdventureDie', dieRoll: 1 },
    )

    expect(() => advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 2 }))
      .toThrow('An Experience Card must be played')

    state = advanceTurn(state, {
      type: 'useAdventureExperienceCard',
      cardId: 'exp_05',
    })
    expect(state.players[0].currentAdventureFrame).toBe(5)
    expect(state.players[0].adventureMoveRequirement).toBeNull()
  })

  it('falls back to a die roll and one VP loss when no Experience Card is owned', () => {
    let state = advanceTurn(
      beforeFrame('C', 4, { victoryPoints: 3 }),
      { type: 'rollAdventureDie', dieRoll: 1 },
    )
    state = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 2 })

    expect(state.players[0].currentAdventureFrame).toBe(6)
    expect(state.players[0].victoryPoints).toBe(2)
    expect(state.players[0].adventureMoveRequirement).toBeNull()
  })

  it('lets G3 choose the exact Tool to lose', () => {
    let state = advanceTurn(
      beforeFrame('G', 3, {
        tools: ['machete', 'camera'],
        experienceCards: ['exp_01'],
      }),
      { type: 'rollAdventureDie', dieRoll: 1 },
    )

    expect(state.pendingAdventureResolution?.kind).toBe('loseAdventureItem')
    expect(state.turnPhase).toBe('resolveAdventure')
    state = advanceTurn(state, {
      type: 'resolveAdventureChoice',
      action: {
        type: 'resolveAdventureItemLoss',
        itemType: 'tool',
        itemId: 'camera',
      },
    })

    expect(state.players[0].tools).toEqual(['machete'])
    expect(state.players[0].experienceCards).toEqual(['exp_01'])
    expect(state.pendingAdventureResolution).toBeNull()
    expect(state.turnPhase).toBe('adventure')
  })

  it('lets G3 choose the exact Experience Card to lose', () => {
    let state = advanceTurn(
      beforeFrame('G', 3, { experienceCards: ['exp_01', 'exp_05'] }),
      { type: 'rollAdventureDie', dieRoll: 1 },
    )
    state = advanceTurn(state, {
      type: 'resolveAdventureChoice',
      action: {
        type: 'resolveAdventureItemLoss',
        itemType: 'experienceCard',
        itemId: 'exp_05',
      },
    })

    expect(state.players[0].experienceCards).toEqual(['exp_01'])
    expect(state.experienceDiscard).toContain('exp_05')
  })

  it('resumes an exit frame after its chosen Tool loss is resolved', () => {
    // F8 "Rockslide! Lose a tool and exit Adventure."
    let state = advanceTurn(
      beforeFrame('F', 8, { tools: ['camera'] }),
      { type: 'rollAdventureDie', dieRoll: 1 },
    )
    expect(state.pendingAdventureResolution).toMatchObject({
      kind: 'loseAdventureItem',
      itemTypes: ['tool'],
      resumePhase: 'adventureEnd',
    })

    state = advanceTurn(state, {
      type: 'resolveAdventureChoice',
      action: {
        type: 'resolveAdventureItemLoss',
        itemType: 'tool',
        itemId: 'camera',
      },
    })
    expect(state.turnPhase).toBe('adventureEnd')

    state = advanceTurn(state, { type: 'endAdventure' })
    expect(state.players[0].currentAdventure).toBeNull()
    expect(state.turnPhase).toBe('endTurn')
  })

  it('removes the ammo record for the specific duplicate Rifle selected', () => {
    let state = advanceTurn(
      beforeFrame('C', 9, {
        tools: ['rifle', 'camera', 'rifle'],
        rifleAmmo: [1, 5],
      }),
      { type: 'rollAdventureDie', dieRoll: 1 },
    )
    state = advanceTurn(state, {
      type: 'resolveAdventureChoice',
      action: {
        type: 'resolveAdventureItemLoss',
        itemType: 'tool',
        itemId: 'rifle',
        itemIndex: 2,
      },
    })

    expect(state.players[0].tools).toEqual(['rifle', 'camera'])
    expect(state.players[0].rifleAmmo).toEqual([1])
  })

  it('applies the normal VP fallback at G3 when no eligible item exists', () => {
    const state = advanceTurn(
      beforeFrame('G', 3, { victoryPoints: 2 }),
      { type: 'rollAdventureDie', dieRoll: 1 },
    )

    expect(state.players[0].victoryPoints).toBe(1)
    expect(state.pendingAdventureResolution).toBeNull()
    expect(state.turnPhase).toBe('adventure')
  })

  it('lets N7 play a chosen Experience Card to continue', () => {
    let state = advanceTurn(
      beforeFrame('N', 7, { experienceCards: ['exp_01'] }),
      { type: 'rollAdventureDie', dieRoll: 1 },
    )
    expect(state.pendingAdventureResolution?.kind).toBe('playExperienceOrReturnToCamp')

    state = advanceTurn(state, {
      type: 'resolveAdventureChoice',
      action: {
        type: 'resolveAdventureCardOrCamp',
        choice: 'playExperienceCard',
        cardId: 'exp_01',
      },
    })

    expect(state.players[0].currentAdventureFrame).toBe(8)
    expect(state.players[0].victoryPoints).toBe(2)
    expect(state.experienceDiscard).toContain('exp_01')
    expect(state.pendingAdventureResolution).toBeNull()
  })

  it('lets N7 return to Camp instead of playing a card', () => {
    let state = advanceTurn(
      beforeFrame('N', 7),
      { type: 'rollAdventureDie', dieRoll: 1 },
    )
    state = advanceTurn(state, {
      type: 'resolveAdventureChoice',
      action: {
        type: 'resolveAdventureCardOrCamp',
        choice: 'returnToCamp',
      },
    })

    expect(state.players[0].pawnInCamp).toBe(true)
    expect(state.players[0].pawnHexId).toBe('camp')
    expect(state.players[0].currentAdventure).toBeNull()
    expect(state.turnPhase).toBe('endTurn')
  })

  it('drives the evt_08 one-to-six frame choice through the turn machine', () => {
    let state = beforeFrame('G', 2, { eventCards: ['evt_08'] })
    state = advanceTurn(state, { type: 'playEventCard', cardId: 'evt_08' })
    expect(state.pendingEventResolution?.kind).toBe('chooseAdventureMove')

    state = advanceTurn(state, {
      type: 'resolveEvent',
      action: { type: 'resolveChooseAdventureMove', frames: 4 },
    })

    expect(state.players[0].currentAdventureFrame).toBe(5)
    expect(state.eventDiscard).toContain('evt_08')
  })

  it('awards zero VP across a repeated Pinnacle run', () => {
    let state = createInitialGameState({ playerCount: 2, aiPlayers: [] }, () => 0.5)
    const player = state.players[0]
    player.pawnHexId = ADVENTURES.I.landmarkId
    player.pawnInCamp = false
    player.completedAdventures = ['I']
    player.victoryPoints = 0

    state = advanceTurn(state, { type: 'skipToAdventure' })
    state = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 2 })
    state = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 6 })
    state = advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 6 })
    state = advanceTurn(state, { type: 'endAdventure' })

    expect(state.players[0].victoryPoints).toBe(0)
    expect(state.players[0].experienceCards).toEqual([])
  })
})
