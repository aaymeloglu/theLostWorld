/**
 * Core game state types and initialization for Dinosaurs of the Lost World.
 *
 * GameState is the central type — every game action reads it and produces a new one.
 * It is fully JSON-serializable for save/load and multiplayer sync.
 */

import type { ToolId } from './tools'
import type { PendingExpeditionCombat } from './combatTypes'
import type { PendingTrade } from './trading'
import { TOOL_MARKER_IDS, validateToolSelection } from './tools'
import { getUnexploredSiteHexIds } from './hexMap'
import { createShuffledTileDeck } from './tiles'
import { createExperienceDeck, createEventDeck } from './cards'

// --- Turn Phase ---

export type TurnPhase =
  | 'rollDice'           // Player must roll 2d6
  | 'moveOnTrack'        // Player chooses where to move on Movement Track
  | 'resolveTrackAction' // Resolve the action on the landed square
  | 'moveOnPlateau'      // Move pawn on Lost World hexes
  | 'combat'             // Battle in progress
  | 'chase'              // Chase Track sequence
  | 'adventure'          // Currently in an Adventure
  | 'adventureEnd'       // Landed on exit/complete frame, awaiting player acknowledgement
  | 'resolveAdventure'   // An Adventure frame is awaiting a player choice
  | 'resolveEvent'       // An immediate Event Card is awaiting required input
  | 'endTurn'            // Cleanup, advance to next player

export type GameOutcome =
  | 'victory'
  | 'solitaireEscapeTie'
  | 'solitaireTurnLimitDefeat'
  | 'solitaireVolcanoDefeat'
  | 'solitaireExpeditionKilled'
  | null

// --- Player State ---

export type PlayerColor = 'red' | 'blue' | 'green' | 'yellow'

export type AllyType = 'indianAlly' | 'apemenAlly'
export type TrackDirection = 1 | -1
export type AdventureMoveRequirement = 'backward' | 'experienceCard' | null

export const PLAYER_COLORS: PlayerColor[] = ['red', 'blue', 'green', 'yellow']

export interface PlayerState {
  id: number
  name: string
  color: PlayerColor
  isAI: boolean
  victoryPoints: number
  movementTrackPosition: number  // index into MOVEMENT_TRACK
  pawnHexId: string              // current hex on Lost World
  pawnInCamp: boolean            // true at start and when sent back to camp
  experienceCards: string[]      // card IDs
  eventCards: string[]           // card IDs
  tools: string[]                // ToolId[]
  rifleAmmo: number[]            // ammo remaining per rifle (e.g., [5, 5] for 2 rifles)
  allies: AllyType[]
  allyUses: Record<AllyType, number>
  escapeItems: string[]          // discovery items or declared Event Cards evt_21/22/23
  protectedFromAttacksIn: string[]
  avoidNextAttack: boolean
  nextAdventureMoveBonus: { adventureId: string; maxFrames: number } | null
  plateauMovementPenalty: number
  mustEndTurnInWater: boolean
  cannotPlayTrackExperienceCards: boolean
  capturedByApemen: boolean
  blockedAllies: Array<'indianAlly' | 'apemenAlly'>
  craftedBattleBonus: { sourceCardId: 'evt_28'; remainingUses: number } | null
  lostTurn: boolean              // flipped on side, skip next turn
  currentAdventure: string | null  // adventure chart ID if in adventure
  currentAdventureFrame: number    // 0 if not in adventure
  adventureMoveRequirement: AdventureMoveRequirement
  completedAdventures: string[]    // adventure IDs completed (can't repeat)
  turnsSinceStart: number          // for solitaire tracking
  cornersUnlocked: number[]        // corner indices the player has passed through (each can be passed only once)
  movementTrackDirection: TrackDirection
}

// --- Chase State ---

export interface ChaseState {
  fleeingPlayerId: number
  pursuingCreatureId: string
  expeditionPosition: number     // position on chase track
  creaturePosition: number       // position on chase track
  /** Caught with a choice to make: the owner picks what to abandon before rolling on (§9.2). */
  awaitingDrop?: boolean
}

export type PendingEventResolution =
  | {
    kind: 'summonDefenderCreature'
    cardId: 'evt_01' | 'evt_02' | 'evt_03'
    playerIndex: number
  }
  | {
    kind: 'gainChosenToolAtHex'
    cardId: 'evt_07'
    playerIndex: number
  }
  | {
    kind: 'choiceLoseExperienceOrReturnToCamp'
    cardId: 'evt_04' | 'evt_11'
    playerIndex: number
  }
  | {
    kind: 'choiceReturnToCampOrBattleCreature'
    cardId: 'evt_10'
    playerIndex: number
    /** Set when the Creature Chart roll was a 10 and the player must pick Indians or Apemen (§16.7). */
    awaitingIndiansOrApemen?: boolean
  }
  | {
    kind: 'interveneInAllyBattle'
    cardId: 'evt_17'
    playerIndex: number
  }
  | {
    kind: 'forcedCreatureBattleLoseFutureAlliance'
    cardId: 'evt_19'
    playerIndex: number
  }
  | {
    kind: 'loseNonWeaponTool'
    cardId: 'evt_15'
    playerIndex: number
  }
  | {
    kind: 'stealFromExpedition'
    cardId: 'evt_27'
    playerIndex: number
  }
  | {
    kind: 'aidIndiansUnderAttack'
    cardId: 'evt_26'
    playerIndex: number
    /** Rolled on the Creature Chart when the card is drawn, before the player decides to aid. */
    attackerCreatureId?: string
  }
  | {
    kind: 'choiceReturnToCampOrRollEncounter'
    cardId: 'evt_29'
    playerIndex: number
  }
  | {
    kind: 'peekUnexploredSites'
    cardId: 'evt_31'
    playerIndex: number
  }
  | {
    kind: 'randomLoseVP'
    cardId: 'evt_33'
    playerIndex: number
  }
  | {
    kind: 'forcedExpeditionMovement'
    cardId: 'evt_30'
    playerIndex: number
    /** Rolled when drawn: how many hexes the expedition is moved. */
    distance?: number
    /** Who moves it: the player on the drawer's right (the previous seat). */
    chooserIndex?: number
    /** Solitaire: the rolled direction for §17.4 movement. */
    directionDie?: number
  }
  | {
    kind: 'chooseAdventureMove'
    cardId: 'evt_08'
    playerIndex: number
    maxFrames: number
  }
  | {
    kind: 'rescueIndianPrince'
    cardId: 'evt_22'
    playerIndex: number
  }

export type PendingAdventureResolution =
  | {
    kind: 'loseAdventureItem'
    adventureId: string
    frameNumber: number
    playerIndex: number
    itemTypes: Array<'tool' | 'experienceCard' | 'ammo'>
    resumePhase: 'adventure' | 'adventureEnd'
  }
  | {
    /** "Lose 1 round of ammo or exit Adventure". */
    kind: 'loseAmmoOrExit'
    adventureId: string
    frameNumber: number
    playerIndex: number
  }
  | {
    /** "Move forward 1 or 2 Frames". */
    kind: 'chooseForwardMove'
    adventureId: string
    frameNumber: number
    playerIndex: number
    options: number[]
  }
  | {
    kind: 'playExperienceOrReturnToCamp'
    adventureId: string
    frameNumber: number
    playerIndex: number
  }

// --- Game State ---

export interface GameState {
  pendingDecision?: import('./decision').Decision
  players: PlayerState[]
  currentPlayerIndex: number
  turnPhase: TurnPhase
  turnNumber: number
  revealedHexes: Record<string, string>  // hexId -> tileId (revealed tiles)
  unexploredTileAssignments: Record<string, string>  // hexId -> tileId (face-down assignments)
  creaturePositions: Record<string, string>  // creatureId -> hexId (or '' if off-board)
  toolPile: string[]             // remaining face-down tool markers
  experienceDeck: string[]
  experienceDiscard: string[]
  eventDeck: string[]
  eventDiscard: string[]
  currentDiceRoll: [number, number] | null
  chaseState: ChaseState | null
  pendingCreatureAttack: {
    creatureId: string
    playerIndex: number
    /** evt_22: the rescue card riding on this battle, granted on a win and returned to hand otherwise. */
    rescueCardId?: 'evt_22'
  } | null
  combatResumePhase: TurnPhase | null
  combatSubPhase: 'creatureRoll' | 'weaponSelect' | 'result' | null
  combatCreatureDieRoll: number | null
  lastCombatResult: {
    outcome: 'win' | 'lose' | 'draw'
    creatureStrength: number
    expeditionStrength: number
    /** Primeval Struggle (evt_01-03): a summoned Creature fought the attacker instead of the Expedition. */
    summonedDefender?: { creatureId: string; strength: number }
    /** Crevices Offer Refuge (evt_25): the attack was avoided without a battle. */
    avoided?: boolean
  } | null
  pendingExpeditionCombat: PendingExpeditionCombat | null
  pendingTrade: PendingTrade | null  // open §11 trade offer awaiting the partner's answer
  /** A Tool the expedition must choose to lose (Pit Trap, Carnivorous Plant Patch; §6.12). */
  pendingToolLoss: { playerIndex: number; source: string } | null
  pendingEventResolution: PendingEventResolution | null
  pendingEventResumePhase: TurnPhase | null
  pendingAdventureResolution: PendingAdventureResolution | null
  gameOver: boolean
  winnerId: number | null
  gameOutcome: GameOutcome
  solitaire: boolean
  maxTurns: number               // 40 for solitaire, Infinity for normal
  extraTurn: number               // pending extra turns for the current player
  hasDeclaredAttackThisTurn: boolean
  volcanoActive: boolean          // true once the Volcano Event Card has been drawn (solitaire)
  gameLog: string[]              // human-readable log of game events
  cardNotification: CardNotification | null  // transient: card or tool drawn by the latest action
}

/** Transient notification about a card or tool drawn by the latest action. */
export interface CardNotification {
  cardType: 'event' | 'experience' | 'tool'
  /** Who drew it: Experience Cards and optional Event Cards are hidden from everyone else. */
  playerIndex: number
  cardId: string
  name: string
  description: string
  immediate: boolean             // true if resolved immediately (red event cards)
}

// --- Setup Options ---

export interface GameSetupOptions {
  playerCount: number           // 1-4
  aiPlayers: number[]           // indices of AI-controlled players
  playerNames?: string[]        // optional custom names
  solitaire?: boolean
  toolSelections?: ToolId[][]   // one array per player (picks before expansion)
}

// --- Initial creature placements ---

const INITIAL_CREATURE_PLACEMENTS: Record<string, string> = {
  indians: 'indianCaves',
  elasmosaurus: 'centralLake',
  dimetrodon: 'marsh',
  ankylosaurus: 'rockyTract',
}

// --- Tool pile creation ---

/**
 * Creates the shuffled tool pile of 18 tool markers.
 * Rope and Tarpaulin are found as discovery tiles instead. Combined tools are
 * represented by one canonical marker ID and expanded when acquired.
 */
import { shuffle, type RandomSource } from './utils'

function createShuffledToolPile(random: RandomSource): string[] {
  return shuffle(TOOL_MARKER_IDS, random)
}

// --- Initialization ---

export function createInitialGameState(
  options: GameSetupOptions,
  random: RandomSource = Math.random,
): GameState {
  const { playerCount, aiPlayers, playerNames, solitaire = false } = options
  const aiSet = new Set(aiPlayers)

  // Create players
  const players: PlayerState[] = Array.from({ length: playerCount }, (_, i) => ({
    id: i,
    name: playerNames?.[i] ?? `Expedition ${i + 1}`,
    color: PLAYER_COLORS[i],
    isAI: aiSet.has(i),
    victoryPoints: 0,
    movementTrackPosition: 0,
    pawnHexId: 'camp',
    pawnInCamp: true,
    experienceCards: [],
    eventCards: [],
    tools: [],
    rifleAmmo: [],
    allies: [],
    allyUses: { indianAlly: 0, apemenAlly: 0 },
    escapeItems: [],
    protectedFromAttacksIn: [],
    avoidNextAttack: false,
    nextAdventureMoveBonus: null,
    plateauMovementPenalty: 0,
    mustEndTurnInWater: false,
    cannotPlayTrackExperienceCards: false,
    capturedByApemen: false,
    blockedAllies: [],
    craftedBattleBonus: null,
    lostTurn: false,
    currentAdventure: null,
    currentAdventureFrame: 0,
    adventureMoveRequirement: null,
    completedAdventures: [],
    turnsSinceStart: 0,
    cornersUnlocked: [],
    movementTrackDirection: 1,
  }))

  // Apply tool selections
  if (options.toolSelections) {
    for (let i = 0; i < players.length; i++) {
      const picks = options.toolSelections[i]
      if (picks) {
        const result = validateToolSelection(picks)
        if (result.valid && result.expandedTools) {
          players[i].tools = result.expandedTools
          // Initialize rifle ammo (5 clips per rifle)
          players[i].rifleAmmo = picks
            .filter((t) => t === 'rifle')
            .map(() => 5)
        }
      }
    }
  }

  // Assign tiles to unexplored hexes
  const unexploredHexIds = getUnexploredSiteHexIds()
  const shuffledTiles = createShuffledTileDeck(random)
  const unexploredTileAssignments: Record<string, string> = {}
  for (let i = 0; i < unexploredHexIds.length; i++) {
    unexploredTileAssignments[unexploredHexIds[i]] = shuffledTiles[i].id
  }

  // Place initial creatures
  const creaturePositions: Record<string, string> = {}
  for (const [creatureId, hexId] of Object.entries(INITIAL_CREATURE_PLACEMENTS)) {
    creaturePositions[creatureId] = hexId
  }

  return {
    players,
    currentPlayerIndex: 0,
    turnPhase: 'rollDice',
    turnNumber: 1,
    revealedHexes: {},
    unexploredTileAssignments,
    creaturePositions,
    toolPile: createShuffledToolPile(random),
    experienceDeck: createExperienceDeck(random),
    experienceDiscard: [],
    eventDeck: createEventDeck(random),
    eventDiscard: [],
    currentDiceRoll: null,
    chaseState: null,
    pendingCreatureAttack: null,
    combatResumePhase: null,
    combatSubPhase: null,
    combatCreatureDieRoll: null,
    lastCombatResult: null,
    pendingExpeditionCombat: null,
    pendingTrade: null,
    pendingToolLoss: null,
    pendingEventResolution: null,
    pendingEventResumePhase: null,
    pendingAdventureResolution: null,
    gameOver: false,
    winnerId: null,
    gameOutcome: null,
    solitaire,
    maxTurns: solitaire ? 40 : Number.MAX_SAFE_INTEGER,
    extraTurn: 0,
    hasDeclaredAttackThisTurn: false,
    volcanoActive: false,
    gameLog: [],
    cardNotification: null,
  }
}
