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
})
