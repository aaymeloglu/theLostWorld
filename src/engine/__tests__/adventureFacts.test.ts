import { describe, expect, it } from 'vitest'

import { ADVENTURES, getAdventure } from '../adventureData'
import { TOOLS, type ToolId } from '../tools'

describe('Adventure source facts', () => {
  it('Adventure A frame 1 preserves the source text and battle target', () => {
    const frame = getAdventure('A').frames[0]

    expect(frame.text).toEqual([
      'Carnivores hunt here!',
      'Battle Tyrannosaurus.',
    ])
    expect(frame.artDescription).toBe(
      "A towering Tyrannosaurus charges tiny explorers through reeds at the swamp's edge.",
    )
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
    expect(frame.artDescription).toBe(
      'An erupting volcano towers above dark jungle silhouettes, ash billowing across the sky.',
    )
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

  it('Adventure K frame 16 preserves the tyrannosaurus completion ambush', () => {
    const frame = getAdventure('K').frames[15]

    expect(frame.text).toEqual([
      'Big Trouble!',
      'Battle Tyrannosaurus; complete Adventure.',
    ])
    expect(frame.effects).toContainEqual({
      type: 'battle',
      target: 'tyrannosaurus',
    })
    expect(frame.effects).toContainEqual({
      type: 'completeAdventure',
    })
  })

  it('Adventure L frame 13 preserves the stegosaurus capture reward', () => {
    const frame = getAdventure('L').frames[12]

    expect(frame.text).toEqual([
      'Capture a young Stegosaurus...',
      'Score 5 VP; complete Adventure.',
    ])
    expect(frame.effects).toContainEqual({
      type: 'gainVP',
      amount: 5,
    })
    expect(frame.effects).toContainEqual({
      type: 'completeAdventure',
    })
  })

  it('Adventure M frame 14 preserves the Lepidodendron completion reward', () => {
    const frame = getAdventure('M').frames[13]

    expect(frame.text).toEqual([
      'Collecting Lepidodendron.',
      'Score 3 VP; complete Adventure.',
    ])
    expect(frame.effects).toContainEqual({
      type: 'gainVP',
      amount: 3,
    })
    expect(frame.effects).toContainEqual({
      type: 'completeAdventure',
    })
  })

  it('Adventure N frame 16 preserves the chased-from-the-nest completion ambush', () => {
    const frame = getAdventure('N').frames[15]

    expect(frame.text).toEqual([
      'Chased from the nest!',
      'Battle Triceratops; complete Adventure.',
    ])
    expect(frame.artDescription).toBe(
      'A triceratops head fills the frame as an explorer flees across the clearing.',
    )
    expect(frame.effects).toContainEqual({
      type: 'battle',
      target: 'triceratops',
    })
    expect(frame.effects).toContainEqual({
      type: 'completeAdventure',
    })
  })

  it('Adventure O frame 6 preserves the machete setback text', () => {
    const frame = getAdventure('O').frames[5]

    expect(frame.text).toEqual([
      'Tough going.',
      'Move backwards if without Machete.',
    ])
  })

  it('Adventure O frame 15 preserves the egg-collection completion reward', () => {
    const frame = getAdventure('O').frames[14]

    expect(frame.text).toEqual([
      'Collect eggs.',
      'Score 8 VP; complete Adventure.',
    ])
    expect(frame.artDescription).toBe(
      'Three expedition members gather oversized eggs, posed together in a brushy clearing.',
    )
    expect(frame.effects).toContainEqual({
      type: 'gainVP',
      amount: 8,
    })
    expect(frame.effects).toContainEqual({
      type: 'completeAdventure',
    })
  })
})

describe('Adventure Tool checks', () => {
  it('check the Tool that each frame prints', () => {
    const mismatches: string[] = []
    const visit = (value: unknown, frameText: string, where: string) => {
      if (Array.isArray(value)) {
        value.forEach((item) => visit(item, frameText, where))
      } else if (value && typeof value === 'object') {
        const record = value as Record<string, unknown>
        if (record.type === 'conditionalTool') {
          const name = TOOLS[record.requiredTool as ToolId]?.name ?? String(record.requiredTool)
          if (!frameText.toLowerCase().includes(name.toLowerCase())) {
            mismatches.push(`${where} checks ${name}: "${frameText}"`)
          }
        }
        Object.values(record).forEach((child) => visit(child, frameText, where))
      }
    }
    for (const adventure of Object.values(ADVENTURES)) {
      for (const frame of adventure.frames) {
        visit(frame.effects, frame.description, `${adventure.id}${frame.number}`)
      }
    }

    expect(mismatches).toEqual([])
  })
})
