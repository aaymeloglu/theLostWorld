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

export interface AdventureFrame {
  number: number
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

  candidate.frames.forEach((frame, index) => {
    const expectedFrameNumber = index + 1
    if (!frame || typeof frame !== 'object') {
      throw new Error(`Adventure ${expectedId} frame ${expectedFrameNumber} is invalid`)
    }

    const candidateFrame = frame as Partial<AdventureFrame>
    if (candidateFrame.number !== expectedFrameNumber) {
      throw new Error(
        `Adventure ${expectedId} frame ${index} is numbered ${candidateFrame.number}; expected ${expectedFrameNumber}`,
      )
    }
  })

  return candidate as AdventureChart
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
