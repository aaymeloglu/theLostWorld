/**
 * JevAI — an AI opponent whose judgment calls are made by TypeSafe's Jev model.
 *
 * Jev returns typed decisions (Choice / Noul) over a compact JSON description of
 * the board, several times a second, for a fraction of a cent per call. This
 * class builds that description for each decision point in `AIDecision`,
 * validates Jev's answer against the legal options, and falls back to a
 * deterministic AI when Jev is unavailable, unsure, or answers off-menu.
 *
 * Fairness: the descriptions never reveal face-down tile identities
 * (`unexploredTileAssignments`), so the AI sees exactly what a human would.
 */

import type { AIDecision } from './aiPlayer'
import type { JevClient, JevChoiceAnswer, JevNoulAnswer, JevQuestion } from './jevClient'
import type { GameState, PlayerState } from '../engine/gameState'
import type { WeaponChoice } from '../engine/combat'
import type { TrackActionChoice } from '../engine/trackActions'
import { getHex, getNeighbors, hexDistance } from '../engine/hexMap'
import { getSquare } from '../engine/board'
import { getValidCreatureMoveTargets } from '../engine/creatureMovement'
import { canEscapeFromAdventure, isEscapeAdventure } from '../engine/victory'
import { getTileById } from '../engine/tiles'
import { CREATURES, type CreatureId } from '../engine/creatures'
import { TOOLS, type ToolId } from '../engine/tools'
import { ADVENTURES } from '../engine/adventureData'
import { getAvailableAdventureId } from '../engine/adventures'
import { calculateCreatureStrength } from '../engine/combat'
import { canUseAllyHere } from '../engine/allies'
import { getEscapeItemName } from '../engine/cards'
import { getToolLots, validateTradeAcceptance, type PendingTrade } from '../engine/trading'
import { chooseCardsToHandOver, type TradeResponse } from './tradeEvaluation'

export const VICTORY_TARGET_VP = 25

export interface JevAIOptions {
  client: JevClient
  /** Used when Jev errors, is below the confidence floor, or picks an illegal option. */
  fallback: AIDecision
  /**
   * Choice answers below this confidence defer to the fallback. Default 0:
   * the fallback is random, so even a low-confidence on-menu pick from Jev
   * is at least as good, and the confidence is written to the game log.
   */
  confidenceFloor?: number
  /**
   * After this many consecutive request failures JevAI stops calling the API
   * for the rest of the session and plays as the fallback. Default 3.
   */
  maxConsecutiveFailures?: number
}

// ---------------------------------------------------------------------------
// State description helpers (pure)
// ---------------------------------------------------------------------------

function toolNames(ids: string[]): string[] {
  return ids.map((id) => TOOLS[id as ToolId]?.name ?? id)
}

function creatureLabel(creatureId: string): string {
  const c = CREATURES[creatureId as CreatureId]
  return c ? `${c.name} (strength ${c.strength})` : creatureId
}

function creaturesAt(state: GameState, hexId: string): string[] {
  return Object.entries(state.creaturePositions)
    .filter(([, pos]) => pos === hexId)
    .map(([id]) => creatureLabel(id))
}

function rivalsAt(state: GameState, hexId: string, selfIndex: number): string[] {
  return state.players
    .filter((p, i) => i !== selfIndex && p.pawnHexId === hexId && !p.pawnInCamp)
    .map((p) => p.name)
}

function adventureStatus(adventureId: string | undefined, player: PlayerState): string | null {
  if (!adventureId) return null
  const adv = ADVENTURES[adventureId]
  if (!adv) return null
  return player.completedAdventures.includes(adventureId)
    ? `adventure "${adv.name}" already completed by us`
    : `adventure "${adv.name}" can be started from here on a later turn`
}

/**
 * One-line, human-style description of a hex as seen by `player`.
 * Never reveals the identity of a face-down tile.
 */
export function describeHex(state: GameState, hexId: string, playerIndex: number): string {
  const player = state.players[playerIndex]
  const hex = getHex(hexId)
  const parts: string[] = []

  if (hexId === 'camp') {
    parts.push('Base Camp: safe, but track-square actions are skipped while the pawn is in Camp')
  } else if (hex?.isLandmark) {
    parts.push(`Landmark: ${hex.landmarkId}`)
    const adv = adventureStatus(hex.adventureChartId, player)
    if (adv) parts.push(adv)
  } else if (state.unexploredTileAssignments[hexId] && !state.revealedHexes[hexId]) {
    parts.push(
      'Unexplored Site: face-down tile revealed on entry (may be a new landmark worth 1 VP with an adventure, a useful discovery, a hazard, or nothing)',
    )
  } else if (state.revealedHexes[hexId]) {
    const tile = getTileById(state.revealedHexes[hexId])
    if (tile.type === 'landmark') {
      parts.push(`Discovered landmark: ${tile.name}`)
      const adv = adventureStatus(tile.adventureChartId, player)
      if (adv) parts.push(adv)
    } else if (tile.type === 'hazard') {
      parts.push(`Known hazard: ${tile.name} (re-entering it hurts: ${tile.hazardEffect ?? 'penalty'})`)
    } else {
      parts.push(`Explored: ${tile.name}`)
    }
  } else {
    parts.push(hex?.isLakeshore ? 'Open lakeshore ground' : 'Open ground')
  }

  const creatures = creaturesAt(state, hexId)
  if (creatures.length) parts.push(`creatures here: ${creatures.join(', ')} (entering risks a battle)`)
  const rivals = rivalsAt(state, hexId, playerIndex)
  if (rivals.length) parts.push(`rival expeditions here: ${rivals.join(', ')}`)

  const fromHere = hexDistance(player.pawnHexId, hexId)
  if (fromHere >= 0) parts.push(`${fromHere} hex${fromHere === 1 ? '' : 'es'} from our pawn`)

  return parts.join('; ')
}

export function describeExpedition(state: GameState, playerIndex: number) {
  const p = state.players[playerIndex]
  return {
    name: p.name,
    victoryPoints: p.victoryPoints,
    victoryTarget: VICTORY_TARGET_VP,
    turnNumber: state.turnNumber,
    pawnInCamp: p.pawnInCamp,
    currentHex: p.pawnHexId,
    tools: toolNames(p.tools),
    rifleAmmoClips: p.rifleAmmo,
    allies: p.allies,
    escapeItems: p.escapeItems,
    experienceCards: p.experienceCards.length,
    completedAdventures: p.completedAdventures.map((id) => ADVENTURES[id]?.name ?? id),
  }
}

function toolLotLabels(player: PlayerState, anchorIndices: number[]): string[] {
  const lots = getToolLots(player)
  return anchorIndices.map((anchor) => lots.find((lot) => lot.anchorIndex === anchor)?.label ?? 'a Tool')
}

/**
 * A trade offer as seen by the partner answering it. Experience Cards appear
 * only as counts: the proposer's hand is hidden until the cards change hands.
 */
export function describeTradeOffer(state: GameState, trade: PendingTrade) {
  const proposer = state.players[trade.proposerIndex]
  const partner = state.players[trade.partnerIndex]
  const { give, request } = trade
  const escapeItemsAfter = [...partner.escapeItems]
  for (const item of request.escapeItems) escapeItemsAfter.splice(escapeItemsAfter.indexOf(item), 1)
  escapeItemsAfter.push(...give.escapeItems)
  return {
    offeredBy: proposer.name,
    weReceive: {
      tools: toolLotLabels(proposer, give.toolIndices),
      escapeItems: give.escapeItems.map(getEscapeItemName),
      experienceCards: give.experienceCardIds.length,
      victoryPoints: give.victoryPoints,
    },
    weGive: {
      tools: toolLotLabels(partner, request.toolIndices),
      escapeItems: request.escapeItems.map(getEscapeItemName),
      experienceCards: request.experienceCardCount,
      victoryPoints: request.victoryPoints,
    },
    afterTrade: {
      ourVictoryPoints: partner.victoryPoints + give.victoryPoints - request.victoryPoints,
      theirVictoryPoints: proposer.victoryPoints - give.victoryPoints + request.victoryPoints,
      ourEscapeItems: escapeItemsAfter.map(getEscapeItemName),
    },
  }
}

export function describeRivals(state: GameState, playerIndex: number) {
  return state.players
    .filter((_, i) => i !== playerIndex)
    .map((p) => ({
      name: p.name,
      victoryPoints: p.victoryPoints,
      location: p.pawnInCamp ? 'Base Camp' : p.pawnHexId,
      completedAdventures: p.completedAdventures.length,
    }))
}

// ---------------------------------------------------------------------------
// JevAI
// ---------------------------------------------------------------------------

export class JevAI implements AIDecision {
  private client: JevClient
  private fallback: AIDecision
  private confidenceFloor: number
  private maxConsecutiveFailures: number
  private consecutiveFailures = 0
  private disabled = false
  private notes: string[] = []

  constructor(options: JevAIOptions) {
    this.client = options.client
    this.fallback = options.fallback
    this.confidenceFloor = options.confidenceFloor ?? 0
    this.maxConsecutiveFailures = options.maxConsecutiveFailures ?? 3
  }

  /** True once repeated failures have switched this AI over to its fallback. */
  get isDisabled(): boolean {
    return this.disabled
  }

  private recordSuccess() {
    this.consecutiveFailures = 0
  }

  /** Log the failure; after too many in a row, stop calling Jev for this session. */
  private recordFailure(e: unknown) {
    this.consecutiveFailures++
    if (this.consecutiveFailures >= this.maxConsecutiveFailures && !this.disabled) {
      this.disabled = true
      this.note(`unavailable (${errorText(e)}); playing the rest of the game without Jev`)
    } else {
      this.note(`unavailable (${errorText(e)}), using fallback`)
    }
  }

  /** Human-readable notes about recent decisions, for the game log. */
  drainNotes(): string[] {
    const out = this.notes
    this.notes = []
    return out
  }

  private note(text: string) {
    this.notes.push(`Jev: ${text}`)
  }

  private async askChoice(
    state: unknown,
    instructions: string,
    criteria: Record<string, string>,
  ): Promise<JevChoiceAnswer | null> {
    const questions: Record<string, JevQuestion> = {
      pick: { type: 'choice', instructions, criteria },
    }
    const res = await this.client.ask(state, questions)
    this.recordSuccess()
    const answer = res.answers.pick
    if (!answer || answer.type !== 'choice') return null
    // hasOwn, not `in`: an answer like "toString" must not count as on the menu.
    if (!Object.hasOwn(criteria, answer.choice)) {
      this.note(`answered off-menu ("${answer.choice}"), using fallback`)
      return null
    }
    if (answer.confidence < this.confidenceFloor) {
      this.note(`unsure (confidence ${pct(answer.confidence)}), using fallback`)
      return null
    }
    return answer
  }

  private async askNouls(
    state: unknown,
    nouls: Record<string, { instructions: string; criteria?: { true: string; false: string } }>,
  ): Promise<Record<string, number>> {
    const questions: Record<string, JevQuestion> = {}
    for (const [id, q] of Object.entries(nouls)) {
      questions[id] = { type: 'noul', instructions: q.instructions, criteria: q.criteria }
    }
    const res = await this.client.ask(state, questions)
    this.recordSuccess()
    const out: Record<string, number> = {}
    for (const id of Object.keys(nouls)) {
      const a = res.answers[id] as JevNoulAnswer | undefined
      if (a && a.type === 'noul' && typeof a.noul === 'number') out[id] = a.noul
    }
    return out
  }

  // --- Track move: the engine yields exactly one legal destination, so no call.

  chooseTrackMove(state: GameState, validMoves: number[]): number {
    if (validMoves.length === 1) return validMoves[0]
    return this.fallback.chooseTrackMove(state, validMoves) as number
  }

  // --- Hex move: Choice over the legal destinations.

  async chooseHexMove(state: GameState, validHexes: string[]): Promise<string> {
    if (validHexes.length === 0) throw new Error('JevAI: no valid hexes to choose from')
    if (validHexes.length === 1) return validHexes[0]
    if (this.disabled) return this.fallback.chooseHexMove(state, validHexes)
    const playerIndex = state.currentPlayerIndex

    const criteria: Record<string, string> = {}
    for (const hexId of validHexes.slice(0, 255)) {
      criteria[hexId] = describeHex(state, hexId, playerIndex)
    }

    try {
      const answer = await this.askChoice(
        {
          expedition: describeExpedition(state, playerIndex),
          rivals: describeRivals(state, playerIndex),
          goal: `First expedition to reach ${VICTORY_TARGET_VP} victory points and escape wins. Victory points come from discovering landmarks and completing adventures at them. Creatures block passage and may attack; losing a battle sends the expedition back to Base Camp and costs a turn.`,
        },
        'Which hex should the expedition move its pawn to this turn?',
        criteria,
      )
      if (answer) {
        this.note(`moves to ${answer.choice} (${pct(answer.probabilities[answer.choice])} likely best, confidence ${pct(answer.confidence)})`)
        return answer.choice
      }
    } catch (e) {
      this.recordFailure(e)
    }
    return this.fallback.chooseHexMove(state, validHexes)
  }

  // --- Combat: rifles are always worth a die; gas bomb and allies are the judgment calls.

  async chooseCombatWeapons(state: GameState, playerIndex: number): Promise<WeaponChoice[]> {
    const player = state.players[playerIndex]
    const attack = state.pendingCreatureAttack
    const choices: WeaponChoice[] = []

    for (let i = 0; i < Math.min(player.rifleAmmo.length, 2); i++) {
      if (player.rifleAmmo[i] > 0) choices.push({ type: 'rifle', rifleIndex: i })
    }
    if (player.craftedBattleBonus) choices.push({ type: 'craftedBow' })

    // Expedition-vs-expedition combat has no pending creature attack; rifles
    // (and the bow) are the only sensible picks there, so no call needed.
    const hasGasBomb = player.tools.includes('gasBomb')
    const usableAlly = player.allies.findIndex((ally) => canUseAllyHere(player, ally))
    const hasAllies = usableAlly !== -1
    if (!attack || (!hasGasBomb && !hasAllies) || this.disabled) return choices

    const creature = CREATURES[attack.creatureId as CreatureId]
    const creatureRoll = state.combatCreatureDieRoll ?? 0
    const creatureTotal = creature ? calculateCreatureStrength(creature, creatureRoll) : 0

    const nouls: Record<string, { instructions: string; criteria?: { true: string; false: string } }> = {}
    if (hasGasBomb) {
      nouls.useGasBomb = {
        instructions: 'The expedition should spend its single-use Gas Bomb now to win this battle automatically.',
        criteria: {
          true: 'The battle is too risky to leave to dice, or losing it would be very costly right now',
          false: 'The expedition can likely win on dice alone, so the bomb should be saved for a stronger creature',
        },
      }
    }
    if (hasAllies) {
      nouls.commitAllies = {
        instructions: 'The expedition should commit an ally to this battle (it adds one die and has limited uses).',
      }
    }

    try {
      const answers = await this.askNouls(
        {
          battle: {
            creature: creature?.name ?? attack.creatureId,
            creatureTotalStrength: creatureTotal,
            expeditionDiceWithoutExtras: 1 + choices.length,
            expeditionMustRollAbove: creatureTotal,
            ruleNote: 'Each die shows 1-6. The expedition wins if its dice total exceeds the creature total; a tie is a standoff; a loss means fleeing down the chase track back to Base Camp and losing the next turn.',
          },
          expedition: describeExpedition(state, playerIndex),
          inAdventure: player.currentAdventure ? ADVENTURES[player.currentAdventure]?.name : null,
          rivals: describeRivals(state, playerIndex),
        },
        nouls,
      )
      if (hasGasBomb && (answers.useGasBomb ?? 0) >= 0.5) {
        this.note(`uses the Gas Bomb (${pct(answers.useGasBomb)})`)
        return [{ type: 'gasBomb' }]
      }
      if (hasAllies && (answers.commitAllies ?? 0) >= 0.5) {
        // Rule 8.53: at most one Allies weapon per battle.
        choices.push({ type: 'ally', allyIndex: usableAlly })
        this.note(`commits an ally to the fight (${pct(answers.commitAllies)})`)
      } else {
        this.note(`fights with ${choices.length ? `${choices.length} rifle(s)` : 'bare hands'}`)
      }
      return choices
    } catch (e) {
      this.recordFailure(e)
      return this.fallback.chooseCombatWeapons(state, playerIndex)
    }
  }

  // --- Adventure or move: a single Noul.

  async chooseAdventureOrMove(state: GameState, playerIndex: number): Promise<'adventure' | 'move'> {
    const player = state.players[playerIndex]
    const adventureId = getAvailableAdventureId(state, playerIndex)
    const adventure = adventureId ? ADVENTURES[adventureId] : null
    if (!adventure || !adventureId) return 'move'

    // Escaping the Lost World is the win condition, not a judgment call.
    if (isEscapeAdventure(adventureId) && canEscapeFromAdventure(player, adventureId)) {
      this.note(`heads for the exit via "${adventure.name}"`)
      return 'adventure'
    }
    if (this.disabled) return this.fallback.chooseAdventureOrMove(state, playerIndex)

    const battles = adventure.frames
      .flatMap((f) => f.effects)
      .filter((e) => e.type === 'battle')
      .map((e) => creatureLabel((e as { target: string }).target))
    const usefulTools = (adventure.usefulTools ?? []).map((id) => ({
      tool: TOOLS[id as ToolId]?.name ?? id,
      owned: player.tools.includes(id),
    }))

    try {
      const answers = await this.askNouls(
        {
          adventure: {
            name: adventure.name,
            frames: adventure.totalFrames,
            battlesAlongTheWay: battles,
            usefulTools,
            ruleNote: 'An adventure is a comic strip of frames advanced by die rolls; frames award victory points, cards, or force battles. Completing it earns an Experience Card and marks it done. Starting it uses this whole turn instead of moving.',
          },
          expedition: describeExpedition(state, playerIndex),
          rivals: describeRivals(state, playerIndex),
        },
        {
          startAdventure: {
            instructions: 'The expedition should start this adventure now rather than rolling to move along the track.',
          },
        },
      )
      const p = answers.startAdventure
      if (typeof p === 'number') {
        const decision = p >= 0.5 ? 'adventure' : 'move'
        this.note(`${decision === 'adventure' ? 'starts' : 'skips'} "${adventure.name}" (${pct(p)} in favour)`)
        return decision
      }
    } catch (e) {
      this.recordFailure(e)
    }
    return this.fallback.chooseAdventureOrMove(state, playerIndex)
  }

  // --- Track action: only Move a Creature is a real choice.

  async chooseTrackActionTarget(
    state: GameState,
    playerIndex: number,
  ): Promise<TrackActionChoice | undefined> {
    const player = state.players[playerIndex]
    const square = getSquare(player.movementTrackPosition)
    if (square.type !== 'moveCreature' || this.disabled) {
      return this.fallback.chooseTrackActionTarget(state, playerIndex)
    }

    const criteria: Record<string, string> = {}
    const legal = new Map<string, { creatureId: string; targetHex: string }>()
    for (const [creatureId, fromHex] of Object.entries(state.creaturePositions)) {
      if (!fromHex) continue
      for (const targetHex of getValidCreatureMoveTargets(creatureId, fromHex)) {
        const key = `${creatureId}>${targetHex}`
        const rivalsThere = rivalsAt(state, targetHex, playerIndex)
        const rivalsAdjacent = getNeighbors(targetHex)
          .flatMap((n) => rivalsAt(state, n, playerIndex))
        const ourPawn = player.pawnHexId === targetHex && !player.pawnInCamp
        const desc = [
          `Move ${creatureLabel(creatureId)} from ${fromHex} to ${targetHex}`,
          rivalsThere.length ? `rivals on that hex: ${rivalsThere.join(', ')}` : 'no rivals on that hex',
          rivalsAdjacent.length ? `rivals adjacent to it: ${rivalsAdjacent.join(', ')}` : 'no rivals adjacent',
          ourPawn ? 'WARNING our own pawn is on that hex' : '',
        ].filter(Boolean).join('; ')
        criteria[key] = desc
        legal.set(key, { creatureId, targetHex })
        if (legal.size >= 255) break
      }
      if (legal.size >= 255) break
    }
    if (legal.size === 0) return undefined

    try {
      const answer = await this.askChoice(
        {
          expedition: describeExpedition(state, playerIndex),
          rivals: describeRivals(state, playerIndex),
          ruleNote: 'A creature\'s hex cannot be moved through and entering it risks a battle, so creatures placed on or beside a rival hinder that rival.',
        },
        'Which creature relocation best hinders the rival expeditions while keeping creatures away from our own pawn?',
        criteria,
      )
      if (answer) {
        const move = legal.get(answer.choice)!
        this.note(`moves ${creatureLabel(move.creatureId)} to ${move.targetHex} (${pct(answer.probabilities[answer.choice])} likely best, confidence ${pct(answer.confidence)})`)
        return { type: 'moveCreature', ...move }
      }
    } catch (e) {
      this.recordFailure(e)
    }
    return this.fallback.chooseTrackActionTarget(state, playerIndex)
  }

  // --- Trade offer: a single Noul. Which Experience Cards to hand over stays
  // deterministic (lowest movement value first); Jev only decides yes or no.

  async respondToTrade(state: GameState, trade: PendingTrade): Promise<TradeResponse> {
    const experienceCardIds = chooseCardsToHandOver(state, trade)
    if (validateTradeAcceptance(state, trade, experienceCardIds)) return { accept: false }
    if (this.disabled) return this.fallback.respondToTrade(state, trade)

    const proposer = state.players[trade.proposerIndex]
    try {
      const answers = await this.askNouls(
        {
          expedition: describeExpedition(state, trade.partnerIndex),
          rivals: describeRivals(state, trade.partnerIndex),
          trade: describeTradeOffer(state, trade),
          ruleNote: `The first expedition to escape with ${VICTORY_TARGET_VP} victory points wins, and escaping also requires an Escape item (Lost Map, Tarpaulin, Rope, or a played escape Event Card). Tools earn bonuses in specific adventures and Rifles fight creatures; Experience Cards can replace movement rolls or add to battles. A trade that helps a rival close to ${VICTORY_TARGET_VP} VP can hand them the game.`,
        },
        {
          acceptTrade: {
            instructions: 'Accepting this trade offer is good for our expedition.',
            criteria: {
              true: 'What we receive is worth more to us than what we give, and the trade does not let the rival escape before us',
              false: 'What we give is worth more to us than what we receive, or the trade lets the rival escape before us',
            },
          },
        },
      )
      const p = answers.acceptTrade
      if (typeof p === 'number') {
        const accept = p >= 0.5
        this.note(`${accept ? 'accepts' : 'declines'} ${proposer.name}’s trade (${pct(p)} in favour)`)
        return accept ? { accept: true, experienceCardIds } : { accept: false }
      }
    } catch (e) {
      this.recordFailure(e)
    }
    return this.fallback.respondToTrade(state, trade)
  }
}

function pct(p: number | undefined): string {
  return `${Math.round((p ?? 0) * 100)}%`
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}
