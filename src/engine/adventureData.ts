/**
 * Adventure chart data for Dinosaurs of the Lost World.
 *
 * Adventures are stored as one JSON file per chart (A through O) and
 * validated as they are loaded into the engine.
 */

import adventureAData from './adventures/A.json'
import adventureBData from './adventures/B.json'
import adventureCData from './adventures/C.json'
import adventureDData from './adventures/D.json'
import adventureEData from './adventures/E.json'
import adventureFData from './adventures/F.json'
import adventureGData from './adventures/G.json'
import adventureHData from './adventures/H.json'
import adventureIData from './adventures/I.json'
import adventureJData from './adventures/J.json'
import adventureKData from './adventures/K.json'
import adventureLData from './adventures/L.json'
import adventureMData from './adventures/M.json'
import adventureNData from './adventures/N.json'
import adventureOData from './adventures/O.json'

// --- Types ---

export type FrameAction =
  | { type: 'nothing' }
  | { type: 'gainVP'; amount: number }
  | { type: 'drawExperienceCard'; count: number }
  | { type: 'drawEventCard' }
  | { type: 'battle'; creatureId: string }
  | { type: 'loseItem'; itemType: 'tool' | 'experienceCard' | 'vp' }
  | { type: 'exit' }
  | { type: 'moveBackward'; frames: number }
  | { type: 'gainAlly'; allyType: string }
  | { type: 'filming'; vpAmount: number }

export type AdventureEffect =
  | { type: 'nothing' }
  | { type: 'gainVP'; amount: number }
  | { type: 'drawExperienceCard'; count: number }
  | { type: 'drawEventCard' }
  | { type: 'battle'; target: string }
  | { type: 'loseItem'; itemType: 'tool' | 'experienceCard' | 'vp' }
  | { type: 'loseAmmo'; amount: number }
  | { type: 'exitAdventure' }
  | { type: 'moveBackward'; frames: number }
  | { type: 'gainAlly'; ally: string }
  | { type: 'filming'; vpAmount: number }
  | { type: 'completeAdventure' }
  | {
    type: 'conditionalTool'
    requiredTool: string
    ifPresent?: AdventureEffect[]
    ifAbsent?: AdventureEffect[]
  }

export interface AdventureFrame {
  number: number
  text: string[]
  effects: AdventureEffect[]
  description: string
  action: FrameAction
  hasCamera?: boolean
  isExit?: boolean
  isComplete?: boolean
  isEscapeFrame?: boolean
}

export interface AdventureChart {
  id: string
  name: string
  landmarkId: string
  totalFrames: number
  usefulTools: string[]
  experienceCardBonus: Record<string, number>
  frames: AdventureFrame[]
}

interface LegacyAdventureFrame {
  number: number
  description: string
  action: FrameAction
  hasCamera?: boolean
  isExit?: boolean
  isComplete?: boolean
  isEscapeFrame?: boolean
}

const RAW_ADVENTURES = {
  A: adventureAData,
  B: adventureBData,
  C: adventureCData,
  D: adventureDData,
  E: adventureEData,
  F: adventureFData,
  G: adventureGData,
  H: adventureHData,
  I: adventureIData,
  J: adventureJData,
  K: adventureKData,
  L: adventureLData,
  M: adventureMData,
  N: adventureNData,
  O: adventureOData,
}

function validateAdventureChart(expectedId: string, chart: unknown): AdventureChart {
  if (!chart || typeof chart !== 'object') {
    throw new Error(`Adventure ${expectedId} did not load as an object`)
  }

  const candidate = chart as Partial<AdventureChart>

  if (!Array.isArray(candidate.frames)) {
    throw new Error(`Adventure ${expectedId} is missing a frames array`)
  }

  if (typeof candidate.totalFrames !== 'number') {
    throw new Error(`Adventure ${expectedId} is missing totalFrames`)
  }

  if (typeof candidate.id !== 'string') {
    throw new Error(`Adventure ${expectedId} is missing id`)
  }

  if (candidate.id !== expectedId) {
    throw new Error(
      `Adventure ${expectedId} has mismatched id "${candidate.id}"`,
    )
  }

  if (candidate.frames.length !== candidate.totalFrames) {
    throw new Error(
      `Adventure ${expectedId} expected ${candidate.totalFrames} frames but loaded ${candidate.frames.length}`,
    )
  }

  candidate.frames = candidate.frames.map((frame, index) => {
    const expectedFrameNumber = index + 1
    if (!frame || typeof frame !== 'object') {
      throw new Error(`Adventure ${expectedId} frame ${expectedFrameNumber} is invalid`)
    }

    const candidateFrame = normalizeFrame(frame as Partial<AdventureFrame>, expectedFrameNumber)
    if (candidateFrame.number !== expectedFrameNumber) {
      throw new Error(
        `Adventure ${expectedId} frame ${index} is numbered ${candidateFrame.number}; expected ${expectedFrameNumber}`,
      )
    }

    if (candidateFrame.text.length === 0) {
      throw new Error(`Adventure ${expectedId} frame ${expectedFrameNumber} is missing text`)
    }

    if (candidateFrame.effects.length === 0) {
      throw new Error(`Adventure ${expectedId} frame ${expectedFrameNumber} is missing effects`)
    }

    return candidateFrame
  })

  return candidate as AdventureChart
}

function normalizeFrame(
  frame: Partial<AdventureFrame>,
  expectedFrameNumber: number,
): AdventureFrame {
  if (Array.isArray(frame.text) && Array.isArray(frame.effects)) {
    return {
      number: frame.number ?? expectedFrameNumber,
      text: frame.text,
      effects: frame.effects,
      description: frame.description ?? frame.text.join(' '),
      action:
        frame.action ??
        effectToAction(
          frame.effects,
          frame.hasCamera,
          frame.isExit,
          frame.isComplete,
        ),
      hasCamera: frame.hasCamera,
      isExit:
        frame.isExit ??
        frame.effects.some((effect) => effect.type === 'exitAdventure'),
      isComplete:
        frame.isComplete ??
        frame.effects.some((effect) => effect.type === 'completeAdventure'),
      isEscapeFrame: frame.isEscapeFrame,
    }
  }

  const legacyFrame = frame as Partial<LegacyAdventureFrame>
  const description = legacyFrame.description ?? ''
  const action = legacyFrame.action ?? { type: 'nothing' }

  return {
    number: legacyFrame.number ?? expectedFrameNumber,
    text: description ? [description] : [''],
    effects: actionToEffects(action, legacyFrame.isExit, legacyFrame.isComplete),
    description,
    action,
    hasCamera: legacyFrame.hasCamera,
    isExit: legacyFrame.isExit,
    isComplete: legacyFrame.isComplete,
    isEscapeFrame: legacyFrame.isEscapeFrame,
  }
}

function actionToEffects(
  action: FrameAction,
  isExit?: boolean,
  isComplete?: boolean,
): AdventureEffect[] {
  const effects: AdventureEffect[] = []

  switch (action.type) {
    case 'battle':
      effects.push({ type: 'battle', target: action.creatureId })
      break
    case 'gainAlly':
      effects.push({ type: 'gainAlly', ally: action.allyType })
      break
    case 'exit':
      effects.push({ type: 'exitAdventure' })
      break
    default:
      effects.push(action as AdventureEffect)
      break
  }

  if (isExit && !effects.some((effect) => effect.type === 'exitAdventure')) {
    effects.push({ type: 'exitAdventure' })
  }

  if (
    isComplete &&
    !effects.some((effect) => effect.type === 'completeAdventure')
  ) {
    effects.push({ type: 'completeAdventure' })
  }

  return effects
}

function effectToAction(
  effects: AdventureEffect[],
  hasCamera?: boolean,
  isExit?: boolean,
  isComplete?: boolean,
): FrameAction {
  const primary = effects.find(
    (effect) =>
      effect.type !== 'completeAdventure' &&
      effect.type !== 'exitAdventure',
  )

  if (!primary) {
    if (isExit) return { type: 'exit' }
    if (isComplete) {
      return hasCamera ? { type: 'filming', vpAmount: 0 } : { type: 'nothing' }
    }
    return { type: 'nothing' }
  }

  switch (primary.type) {
    case 'battle':
      return { type: 'battle', creatureId: primary.target }
    case 'gainAlly':
      return { type: 'gainAlly', allyType: primary.ally }
    case 'loseAmmo':
    case 'conditionalTool':
      return { type: 'nothing' }
    case 'exitAdventure':
      return { type: 'exit' }
    case 'completeAdventure':
      return hasCamera ? { type: 'filming', vpAmount: 0 } : { type: 'nothing' }
    default:
      return primary as FrameAction
  }
}

export const ADVENTURES: Record<string, AdventureChart> = Object.freeze(
  Object.fromEntries(
    Object.entries(RAW_ADVENTURES).map(([id, chart]) => [
      id,
      validateAdventureChart(id, chart),
    ]),
  ) as Record<string, AdventureChart>,
)

/** Adventures that can be repeated when attempting to escape the Lost World. */
export const REPEATABLE_ESCAPE_ADVENTURES = new Set(['F', 'D', 'I'])

/**
 * Look up an adventure chart by its ID (A-O).
 * Throws if not found.
 */
export function getAdventure(id: string): AdventureChart {
  const adventure = ADVENTURES[id]
  if (!adventure) {
    throw new Error(`Unknown adventure ID: ${id}`)
  }
  return adventure
}
