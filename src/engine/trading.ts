/**
 * Trading between Expeditions (rules §11).
 *
 * At the end of the mover's turn, before any attack is declared, the mover may
 * offer trades to other Expeditions in the same hex (Camp included). Tools,
 * Escape items, VP, and Experience Cards may change hands; unplayed Event
 * Cards and Allies may not.
 *
 * Rivals' Experience Cards are hidden (#71), so an offer asks the partner for a
 * *number* of cards and the partner chooses which ones when accepting.
 */

import type { GameState, PlayerState } from './gameState'
import { getEscapeItemName, MAX_EXPERIENCE_HAND_SIZE } from './cards'
import { TOOLS, type ToolId } from './tools'

/** What the proposer hands over. Tools are identified by lot anchor index. */
export interface TradeGive {
  toolIndices: number[]
  escapeItems: string[]
  victoryPoints: number
  experienceCardIds: string[]
}

/** What the proposer asks for. Experience Cards are a blind count. */
export interface TradeRequest {
  toolIndices: number[]
  escapeItems: string[]
  victoryPoints: number
  experienceCardCount: number
}

export interface TradeOffer {
  partnerIndex: number
  give: TradeGive
  request: TradeRequest
}

export interface PendingTrade extends TradeOffer {
  proposerIndex: number
}

/**
 * One tradeable Tool unit. A combined marker (Food Stores & Flashlight,
 * Hose & Protective Clothing) counts as a single Tool, so both halves travel
 * together. `anchorIndex` is the index offers use to name the lot.
 */
export interface ToolLot {
  anchorIndex: number
  indices: number[]
  toolIds: ToolId[]
  label: string
}

export function getToolLots(player: PlayerState): ToolLot[] {
  const claimed = new Set<number>()
  const lots: ToolLot[] = []
  player.tools.forEach((toolId, index) => {
    if (claimed.has(index)) return
    claimed.add(index)
    const indices = [index]
    const partnerId = TOOLS[toolId as ToolId]?.setWith
    if (partnerId) {
      const partnerIndex = player.tools.findIndex(
        (candidate, i) => candidate === partnerId && !claimed.has(i),
      )
      if (partnerIndex >= 0) {
        claimed.add(partnerIndex)
        indices.push(partnerIndex)
      }
    }
    const toolIds = indices.map((i) => player.tools[i] as ToolId)
    lots.push({
      anchorIndex: index,
      indices,
      toolIds,
      label: toolIds.map((id) => TOOLS[id]?.name ?? id).join(' & '),
    })
  })
  return lots
}

/** Whether the current player may open a new trade offer right now. */
export function canProposeTrade(state: GameState): boolean {
  const mover = state.players[state.currentPlayerIndex]
  return Boolean(
    mover &&
    !state.gameOver &&
    !state.solitaire &&
    state.turnPhase === 'endTurn' &&
    !state.pendingTrade &&
    !state.pendingEventResolution &&
    !state.hasDeclaredAttackThisTurn &&
    !mover.capturedByApemen,
  )
}

/** Indices of Expeditions the current player may offer a trade to. */
export function getTradePartners(state: GameState): number[] {
  if (!canProposeTrade(state)) return []
  const mover = state.players[state.currentPlayerIndex]
  return state.players.flatMap((player, index) =>
    index !== state.currentPlayerIndex && player.pawnHexId === mover.pawnHexId ? [index] : [],
  )
}

function isWholeAmount(value: number): boolean {
  return Number.isInteger(value) && value >= 0
}

/** True when every entry of `wanted` can be matched to a distinct entry of `held`. */
function holdsAll(held: readonly string[], wanted: readonly string[]): boolean {
  const remaining = [...held]
  for (const item of wanted) {
    const index = remaining.indexOf(item)
    if (index < 0) return false
    remaining.splice(index, 1)
  }
  return true
}

function holdsToolLots(player: PlayerState, anchorIndices: readonly number[]): boolean {
  const anchors = new Set(getToolLots(player).map((lot) => lot.anchorIndex))
  return new Set(anchorIndices).size === anchorIndices.length &&
    anchorIndices.every((index) => anchors.has(index))
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

/** Return why an offer is illegal, or null if it may be proposed. */
export function validateTradeOffer(
  state: GameState,
  proposerIndex: number,
  offer: TradeOffer,
): string | null {
  const proposer = state.players[proposerIndex]
  const partner = state.players[offer.partnerIndex]
  if (!proposer || !partner || proposerIndex === offer.partnerIndex) {
    return 'Choose another Expedition to trade with.'
  }
  if (proposer.pawnHexId !== partner.pawnHexId) {
    return 'Trade partners must be in the same hex.'
  }

  const { give, request } = offer
  if (
    !isWholeAmount(give.victoryPoints) ||
    !isWholeAmount(request.victoryPoints) ||
    !isWholeAmount(request.experienceCardCount)
  ) {
    return 'Trade amounts must be whole numbers of zero or more.'
  }

  const itemCount =
    give.toolIndices.length + give.escapeItems.length + give.experienceCardIds.length +
    give.victoryPoints +
    request.toolIndices.length + request.escapeItems.length + request.experienceCardCount +
    request.victoryPoints
  if (itemCount === 0) {
    return 'A trade must exchange at least one item or VP.'
  }

  if (!holdsToolLots(proposer, give.toolIndices)) return `${proposer.name} does not hold that Tool.`
  if (!holdsToolLots(partner, request.toolIndices)) return `${partner.name} does not hold that Tool.`
  if (!holdsAll(proposer.escapeItems, give.escapeItems)) {
    return `${proposer.name} does not hold that Escape item.`
  }
  if (!holdsAll(partner.escapeItems, request.escapeItems)) {
    return `${partner.name} does not hold that Escape item.`
  }
  if (!holdsAll(proposer.experienceCards, give.experienceCardIds)) {
    return `${proposer.name} does not hold that Experience Card.`
  }
  if (request.experienceCardCount > partner.experienceCards.length) {
    return `${partner.name} holds only ${plural(partner.experienceCards.length, 'Experience Card')}.`
  }
  if (give.victoryPoints > proposer.victoryPoints) {
    return `${proposer.name} has only ${proposer.victoryPoints} VP.`
  }
  if (request.victoryPoints > partner.victoryPoints) {
    return `${partner.name} has only ${partner.victoryPoints} VP.`
  }

  const proposerHand =
    proposer.experienceCards.length - give.experienceCardIds.length + request.experienceCardCount
  const partnerHand =
    partner.experienceCards.length - request.experienceCardCount + give.experienceCardIds.length
  if (proposerHand > MAX_EXPERIENCE_HAND_SIZE || partnerHand > MAX_EXPERIENCE_HAND_SIZE) {
    return 'A trade cannot leave an Expedition holding more than five Experience Cards.'
  }

  return null
}

/** Return why the partner cannot accept with these cards, or null if they can. */
export function validateTradeAcceptance(
  state: GameState,
  trade: PendingTrade,
  partnerCardIds: readonly string[],
): string | null {
  const offerError = validateTradeOffer(state, trade.proposerIndex, trade)
  if (offerError) return offerError
  const count = trade.request.experienceCardCount
  if (partnerCardIds.length !== count) {
    return `Choose exactly ${plural(count, 'Experience Card')}.`
  }
  const partner = state.players[trade.partnerIndex]
  if (!holdsAll(partner.experienceCards, partnerCardIds)) {
    return `${partner.name} does not hold that Experience Card.`
  }
  return null
}

interface TradedItems {
  tools: ToolId[]
  rifleAmmo: number[]
  escapeItems: string[]
  experienceCards: string[]
}

function removeFirst(list: string[], item: string): void {
  list.splice(list.indexOf(item), 1)
}

function takeItems(
  player: PlayerState,
  anchorIndices: readonly number[],
  escapeItems: readonly string[],
  experienceCards: readonly string[],
): TradedItems {
  const lots = getToolLots(player)
  const toolIndices = anchorIndices
    .flatMap((anchor) => lots.find((lot) => lot.anchorIndex === anchor)!.indices)
    .sort((a, b) => a - b)

  // Rifles pair with `rifleAmmo` by order of appearance in `tools`.
  const rifleOrdinals: number[] = []
  for (const index of toolIndices) {
    if (player.tools[index] === 'rifle') {
      rifleOrdinals.push(player.tools.slice(0, index).filter((id) => id === 'rifle').length)
    }
  }

  const taken: TradedItems = {
    tools: toolIndices.map((index) => player.tools[index] as ToolId),
    rifleAmmo: rifleOrdinals.map((ordinal) => player.rifleAmmo[ordinal] ?? 0),
    escapeItems: [...escapeItems],
    experienceCards: [...experienceCards],
  }

  for (const index of [...toolIndices].reverse()) player.tools.splice(index, 1)
  for (const ordinal of [...rifleOrdinals].reverse()) player.rifleAmmo.splice(ordinal, 1)
  for (const item of escapeItems) removeFirst(player.escapeItems, item)
  for (const card of experienceCards) removeFirst(player.experienceCards, card)
  return taken
}

function receiveItems(player: PlayerState, items: TradedItems): void {
  // Appending rifles and their ammo in the same order keeps the arrays paired.
  player.tools.push(...items.tools)
  player.rifleAmmo.push(...items.rifleAmmo)
  player.escapeItems.push(...items.escapeItems)
  player.experienceCards.push(...items.experienceCards)
}

/** Carry out an accepted trade. Throws if it is no longer legal. */
export function applyTradeInPlace(
  state: GameState,
  trade: PendingTrade,
  partnerCardIds: readonly string[],
): void {
  const error = validateTradeAcceptance(state, trade, partnerCardIds)
  if (error) throw new Error(error)

  const proposer = state.players[trade.proposerIndex]
  const partner = state.players[trade.partnerIndex]
  const fromProposer = takeItems(
    proposer,
    trade.give.toolIndices,
    trade.give.escapeItems,
    trade.give.experienceCardIds,
  )
  const fromPartner = takeItems(
    partner,
    trade.request.toolIndices,
    trade.request.escapeItems,
    partnerCardIds,
  )
  receiveItems(partner, fromProposer)
  receiveItems(proposer, fromPartner)
  proposer.victoryPoints += trade.request.victoryPoints - trade.give.victoryPoints
  partner.victoryPoints += trade.give.victoryPoints - trade.request.victoryPoints
}

function describeSide(
  player: PlayerState,
  toolIndices: readonly number[],
  escapeItems: readonly string[],
  experienceCardCount: number,
  victoryPoints: number,
): string {
  const lots = getToolLots(player)
  const parts = [
    ...toolIndices.map((anchor) => lots.find((lot) => lot.anchorIndex === anchor)?.label ?? 'a Tool'),
    ...escapeItems.map(getEscapeItemName),
    ...(experienceCardCount > 0 ? [plural(experienceCardCount, 'Experience Card')] : []),
    ...(victoryPoints > 0 ? [`${victoryPoints} VP`] : []),
  ]
  return parts.length > 0 ? parts.join(', ') : 'nothing'
}

/**
 * Describe both sides of a trade for the log and the response panel. Call it
 * before the trade is applied. Experience Cards appear only as counts.
 */
export function describeTrade(state: GameState, trade: PendingTrade): string {
  const proposer = state.players[trade.proposerIndex]
  const partner = state.players[trade.partnerIndex]
  const given = describeSide(
    proposer,
    trade.give.toolIndices,
    trade.give.escapeItems,
    trade.give.experienceCardIds.length,
    trade.give.victoryPoints,
  )
  const requested = describeSide(
    partner,
    trade.request.toolIndices,
    trade.request.escapeItems,
    trade.request.experienceCardCount,
    trade.request.victoryPoints,
  )
  return `${proposer.name} gives ${given}; ${partner.name} gives ${requested}`
}
