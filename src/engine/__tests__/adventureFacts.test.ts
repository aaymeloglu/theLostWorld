import { describe, expect, it } from 'vitest'

import { getAdventure } from '../adventureData'

describe('Adventure source facts', () => {
  it('Adventure A frame 1 preserves the source text and battle target', () => {
    const frame = getAdventure('A').frames[0]

    expect(frame.text).toEqual([
      'Carnivores hunt here!',
      'Battle Tyrannosaurus.',
    ])
    expect(frame.effects).toContainEqual({
      type: 'battle',
      target: 'tyrannosaurus',
    })
  })

  it('Adventure F frame 14 preserves the ally gain completion frame', () => {
    const frame = getAdventure('F').frames[13]

    expect(frame.text).toEqual([
      'Befriend Indian Chief.',
      'Score 4 VP; gain Indian Allies; complete Adventure.',
    ])
    expect(frame.effects).toContainEqual({
      type: 'gainVP',
      amount: 4,
    })
    expect(frame.effects).toContainEqual({
      type: 'gainAlly',
      ally: 'indians',
    })
    expect(frame.effects).toContainEqual({
      type: 'completeAdventure',
    })
  })

  it('Adventure C frame 3 preserves the forced canoe loss exit frame', () => {
    const frame = getAdventure('C').frames[2]

    expect(frame.text).toEqual([
      'Overturned by a Tylosaurus!',
      'Lose Canoe; exit Adventure.',
    ])
    expect(frame.effects).toContainEqual({
      type: 'loseItem',
      itemType: 'tool',
    })
    expect(frame.effects).toContainEqual({
      type: 'exitAdventure',
    })
  })

  it('Adventure B frame 13 preserves the Ape alliance reward', () => {
    const frame = getAdventure('B').frames[12]

    expect(frame.text).toEqual([
      'Head Ape befriends you.',
      'Score 2 VP; receive Apemen Allies.',
    ])
    expect(frame.effects).toContainEqual({
      type: 'gainVP',
      amount: 2,
    })
    expect(frame.effects).toContainEqual({
      type: 'gainAlly',
      ally: 'apemen',
    })
  })

  it('Adventure G frame 1 preserves the immediate volcano exit', () => {
    const frame = getAdventure('G').frames[0]

    expect(frame.text).toEqual([
      'The Volcano erupts.',
      'Exit Adventure.',
    ])
    expect(frame.effects).toContainEqual({
      type: 'exitAdventure',
    })
  })

  it('Adventure H frame 13 preserves the nest-egg completion reward', () => {
    const frame = getAdventure('H').frames[12]

    expect(frame.text).toEqual([
      'Collect Phorusrhacos eggs...',
      'Score 4 VP; complete Adventure.',
    ])
    expect(frame.effects).toContainEqual({
      type: 'gainVP',
      amount: 4,
    })
    expect(frame.effects).toContainEqual({
      type: 'completeAdventure',
    })
  })

  it('Adventure I frame 14 preserves the rope-bridge escape ending', () => {
    const frame = getAdventure('I').frames[13]

    expect(frame.text).toEqual([
      'Build and cross Rope Bridge to Pinnacle...',
      'Complete Adventure; escape if you have Rope/Event Card 21 and 25 VP.',
    ])
    expect(frame.effects).toContainEqual({
      type: 'completeAdventure',
    })
  })

  it('Adventure J frame 12 preserves the egg-collection completion reward', () => {
    const frame = getAdventure('J').frames[11]

    expect(frame.text).toEqual([
      'Collect eggs...',
      'Score 4 VP; complete Adventure.',
    ])
    expect(frame.effects).toContainEqual({
      type: 'gainVP',
      amount: 4,
    })
    expect(frame.effects).toContainEqual({
      type: 'completeAdventure',
    })
  })
})
