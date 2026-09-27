import { describe, expect, it } from 'vitest'
import { ADVENTURES, getAdventure, type AdventureEffect } from '../adventureData'
import { createInitialGameState, type GameState, type PlayerState } from '../gameState'
import { advanceTurn } from '../turnMachine'
import { chooseAIAction, RandomAI } from '../../ai/aiPlayer'

/** An expedition about to land on `frameNumber` of an Adventure with a roll of 1. */
function landOn(adventureId: string, frameNumber: number, player: Partial<PlayerState> = {}): GameState {
  const state = createInitialGameState({ playerCount: 2, aiPlayers: [] }, () => 0.5)
  Object.assign(state.players[0], {
    pawnHexId: getAdventure(adventureId).landmarkId,
    pawnInCamp: false,
    currentAdventure: adventureId,
    currentAdventureFrame: frameNumber - 1,
    tools: [],
    rifleAmmo: [],
    experienceCards: [],
    victoryPoints: 5,
    ...player,
  })
  state.turnPhase = 'adventure'
  return advanceTurn(state, { type: 'rollAdventureDie', dieRoll: 1 })
}

const resolve = (state: GameState, action: Parameters<typeof advanceTurn>[1] extends infer A
  ? A extends { type: 'resolveAdventureChoice'; action: infer R } ? R : never : never) =>
  advanceTurn(state, { type: 'resolveAdventureChoice', action })

describe('Adventure frames do what their printed text says', () => {
  it('A6 "Lose 1 ammo or 1 Experience Card" offers ammunition too', () => {
    const state = landOn('A', 6, { tools: ['rifle'], rifleAmmo: [3], experienceCards: ['exp_01'] })
    expect(state.pendingAdventureResolution).toMatchObject({ kind: 'loseAdventureItem', itemTypes: ['ammo', 'experienceCard'] })

    const after = resolve(state, { type: 'resolveAdventureItemLoss', itemType: 'ammo', itemIndex: 0 })
    expect(after.players[0].rifleAmmo).toEqual([2])
    expect(after.players[0].experienceCards).toEqual(['exp_01'])
    expect(landOn('A', 6).players[0].victoryPoints).toBe(4)
  })

  it('B9 "Move forward 1 or 2 Frames" lets the player choose', () => {
    const state = landOn('B', 9)
    expect(state.pendingAdventureResolution).toMatchObject({ kind: 'chooseForwardMove', options: [1, 2] })
    expect(() => resolve(state, { type: 'resolveForwardMove', frames: 3 })).toThrow('Move forward 1 or 2')

    expect(resolve(state, { type: 'resolveForwardMove', frames: 2 }).players[0].currentAdventureFrame).toBe(11)
  })

  it.each([['B', 10], ['H', 8]] as const)('%s%d draws the top Tool from the pile', (adventureId, frameNumber) => {
    const before = createInitialGameState({ playerCount: 2, aiPlayers: [] }).toolPile.length
    const state = landOn(adventureId, frameNumber)
    expect(state.players[0].tools.length).toBeGreaterThan(0)
    expect(state.toolPile.length).toBe(before - 1)
  })

  it('C3 "Lose Canoe" loses the Canoe, not another Tool', () => {
    const state = landOn('C', 3, { tools: ['camera', 'canoe'] })
    expect(state.players[0].tools).toEqual(['camera'])
    expect(state.turnPhase).toBe('adventureEnd')
  })

  it.each([['C', 6], ['F', 3], ['H', 4], ['J', 4]] as const)(
    '%s%d "Lose 1 round of ammo or exit" is a choice, not a free pass',
    (adventureId, frameNumber) => {
      const state = landOn(adventureId, frameNumber, { tools: ['rifle'], rifleAmmo: [5] })
      expect(state.pendingAdventureResolution).toMatchObject({ kind: 'loseAmmoOrExit' })

      const stayed = resolve(state, { type: 'resolveAmmoOrExit', choice: 'loseAmmo', rifleIndex: 0 })
      expect(stayed.players[0].rifleAmmo).toEqual([4])
      expect(stayed.turnPhase).toBe('adventure')

      const left = advanceTurn(resolve(state, { type: 'resolveAmmoOrExit', choice: 'exit' }), { type: 'endAdventure' })
      expect(left.players[0].currentAdventure).toBeNull()
      expect(left.players[0].rifleAmmo).toEqual([5])
    },
  )

  it('costs a VP to stay without ammunition (§16.3)', () => {
    const state = landOn('C', 6)
    expect(resolve(state, { type: 'resolveAmmoOrExit', choice: 'loseAmmo' }).players[0].victoryPoints).toBe(4)
  })

  it.each([
    ['C', 7, 'binoculars', 2, 1],
    ['J', 8, 'lariat', 2, 1],
    ['H', 6, 'net', 2, 0],
    ['H', 6, 'lariat', 2, 0],
  ] as const)('%s%d scores its bonus only with the %s', (adventureId, frameNumber, toolId, withTool, without) => {
    expect(landOn(adventureId, frameNumber, { tools: [toolId] }).players[0].victoryPoints).toBe(5 + withTool)
    expect(landOn(adventureId, frameNumber).players[0].victoryPoints).toBe(5 + without)
  })

  it('D5 makes 2 Gas Bombs only with a Hose', () => {
    expect(landOn('D', 5, { tools: ['hose', 'protectiveClothing'] }).players[0].tools)
      .toEqual(['hose', 'protectiveClothing', 'gasBomb', 'gasBomb'])
    expect(landOn('D', 5).players[0].tools).toEqual([])
  })

  it('F11 draws an Experience Card only with a Flashlight', () => {
    expect(landOn('F', 11, { tools: ['foodStores', 'flashlight'] }).players[0].experienceCards).toHaveLength(1)
    expect(landOn('F', 11).players[0].experienceCards).toHaveLength(0)
  })

  it.each([['L', 1, 0], ['L', 6, 1], ['M', 1, 0], ['M', 2, 1]] as const)(
    '%s%d loses %d round(s) of ammo, as printed',
    (adventureId, frameNumber, rounds) => {
      expect(landOn(adventureId, frameNumber, { tools: ['rifle'], rifleAmmo: [5] }).players[0].rifleAmmo)
        .toEqual([5 - rounds])
    },
  )

  it('lets the AI answer the new choices legally', () => {
    const ai = new RandomAI(() => 0.5)
    for (const state of [landOn('C', 6, { tools: ['rifle'], rifleAmmo: [2] }), landOn('C', 6), landOn('B', 9)]) {
      const action = chooseAIAction(state, ai)
      expect(action).not.toBeNull()
      expect(() => advanceTurn(state, action as never)).not.toThrow()
    }
  })
})

describe('Adventure chart data', () => {
  function effectTypes(effects: AdventureEffect[]): string[] {
    return effects.flatMap((effect) => [
      effect.type,
      ...(effect.type === 'conditionalTool'
        ? effectTypes([...(effect.ifPresent ?? []), ...(effect.ifAbsent ?? [])])
        : []),
    ])
  }

  it.each([
    [/lose 1 (round of )?ammo/i, ['loseAmmo', 'loseAmmoOrExit', 'chooseLoseItem']],
    [/(draw|find) a tool/i, ['drawTool']],
    [/move forward 1 or 2/i, ['chooseForwardMove']],
    [/if (you have|without)/i, ['conditionalTool', 'filming']],
  ] as const)('matches the printed "%s" to an effect', (phrase, types) => {
    const mismatches: string[] = []
    for (const adventure of Object.values(ADVENTURES)) {
      for (const frame of adventure.frames) {
        // Escape frames' "if you have ... and 25 VP" is the escape check (victory.ts).
        const printed = phrase.test(frame.description) && !frame.isEscapeFrame
        const modelled = effectTypes(frame.effects).some((type) => (types as readonly string[]).includes(type))
        if (printed && !modelled) mismatches.push(`${adventure.id}${frame.number}: "${frame.description}"`)
      }
    }
    expect(mismatches).toEqual([])
  })

  it('only loses ammunition on frames that print it', () => {
    const extra: string[] = []
    for (const adventure of Object.values(ADVENTURES)) {
      for (const frame of adventure.frames) {
        if (effectTypes(frame.effects).includes('loseAmmo') && !/ammo/i.test(frame.description)) {
          extra.push(`${adventure.id}${frame.number}`)
        }
      }
    }
    expect(extra).toEqual([])
  })
})
