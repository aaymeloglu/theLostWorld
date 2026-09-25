# Trading (§11) — Design

Implements rules-reference §11 Trading, the last unimplemented rule before v1.

## Rule summary

> Whenever an Expedition ends its move in the same hex occupied by one or more other
> Expeditions, it may attempt to trade Tools, Escape items, VP, or Experience Cards with one or
> more of those Expeditions (even if one or more of those Expeditions has currently lost its
> turn). He may strike as many bargains as he can make, but he cannot trade Event Cards
> [Exception: Escape items; cards 21, 22, and 23]. Regardless of whether any trades are made, he
> may then attack one Expedition in the same hex (unless in Camp)…

## Decisions

| Question | Decision |
|---|---|
| AI participation | AIs **respond** to offers (accept/decline) but never initiate — mirrors expedition attacks, which AIs also never declare. |
| Hidden Experience Cards | The proposer asks for a **count** of the partner's Experience Cards; the partner picks which on acceptance. The proposer names their own outgoing cards exactly. Hidden-hand rules from #71 stay intact. |
| Architecture | Offer is **engine state** (`pendingTrade`), like `pendingExpeditionCombat` — serializable, routed through `getInteractionPlayerIndex`, save/load safe. |
| Counter-offers | Out of scope. The partner declines; the mover may propose again. |

## Rules as implemented

- **Timing:** only in the mover's `endTurn` phase, while no attack has been declared this turn
  (`hasDeclaredAttackThisTurn === false`). §11's "then attack" means trading closes once an
  attack starts. Unlimited offers per turn.
- **Partners:** any other expedition whose `pawnHexId` equals the mover's, **including Camp**
  (§11 only excludes Camp from attacks) and including expeditions with `lostTurn`.
- **Blocked:** solitaire games (no partners exist anyway), and while the mover is
  `capturedByApemen` (same restriction the attack has).
- **Tradeable:** Tools (`tools`, rifles carry their remaining `rifleAmmo` entry), Escape items
  (`escapeItems`: `lostMap`, `tarpaulin`, `rope`, `evt_21`/`evt_22`/`evt_23`), VP, Experience
  Cards. **Not** tradeable: unplayed Event Cards, Allies.
- **Offer validity** (checked on propose and again on accept):
  - at least one item/VP changes hands (a one-sided gift is legal);
  - each side actually holds what it gives (by index for tools so duplicate rifles are
    unambiguous);
  - VP given ≤ VP held (no negative VP);
  - neither hand ends above 5 Experience Cards. Rule 14.4's sixth-card allowance applies to
    draws "when instructed", which a voluntary trade is not.

## Engine

### State

```ts
// gameState.ts
pendingTrade: PendingTrade | null

// trading.ts
export interface TradeSide {
  toolIndices: number[]        // indices into player.tools
  escapeItems: string[]
  victoryPoints: number
  experienceCardIds: string[]  // proposer side only; exact cards
}
export interface TradeOffer {
  partnerIndex: number
  give: TradeSide                              // from the proposer
  request: Omit<TradeSide, 'experienceCardIds'> & { experienceCardCount: number }
}
export interface PendingTrade extends TradeOffer { proposerIndex: number }
```

### Actions (`turnMachine.ts`)

| Action | Phase | Effect |
|---|---|---|
| `proposeTrade { offer }` | `endTurn` | Validates; sets `pendingTrade`; logs the offer. |
| `respondToTrade { accept: false }` | `endTurn` | Clears `pendingTrade`; logs decline. |
| `respondToTrade { accept: true, experienceCardIds }` | `endTurn` | Partner supplies exactly `experienceCardCount` of their own cards; re-validates; swaps; clears. |
| `cancelTrade` | `endTurn` | Proposer withdraws the offer. |

While `pendingTrade` is set, every other action throws (same guard style as
`pendingEventResolution`), so `endTurn`/`declareExpeditionAttack` cannot slip past an open offer.

### Pure module `src/engine/trading.ts`

- `getTradePartners(state): number[]`
- `validateTradeOffer(state, proposerIndex, offer): string | null` — error message or null.
- `applyTrade(state, pending, partnerCardIds): GameState` — moves items, keeps
  `tools`/`rifleAmmo` in sync, conserves every card and VP.
- `describeTrade(state, pending): string` — log text; Experience Cards shown as counts only.

### Interaction routing

`getInteractionPlayerIndex` returns `pendingTrade.partnerIndex` while an offer is open. The
existing UI (player panel shows the interaction player's hand) and AI controller
(`isInteractionPlayerAI`) then work unchanged.

### Save/load

`SAVE_SCHEMA_VERSION` 4 → 5. Validation requires `pendingTrade` to be a nullable record;
version 2–4 saves migrate with `pendingTrade: null`.

## AI

AIs answer offers but never propose them. `AIDecision` gains
`respondToTrade(state, trade)`, called from `chooseAIAction` while `pendingTrade` is open.

- **RandomAI** uses the deterministic value check in `src/ai/tradeEvaluation.ts`:
  - values: VP = 2, Escape item = 5, Tool = 1, Experience Card = 1;
  - accept when received value ≥ given value;
  - always decline if the trade would give away the AI's **only** Escape item.
- **JevAI** asks Jev a single Noul (`acceptTrade`, accept at ≥ 0.5) over the offer described
  from its own side (`describeTradeOffer`: what it receives and gives, VP and Escape items
  afterwards; Experience Cards as counts only). Illegal offers are declined without a call; on
  errors or when Jev is disabled it uses RandomAI's value check. The production proxy guard
  allows the `acceptTrade` question id and the `trade` state key.
- Either way, the Experience Cards handed over are the lowest-movement-value ones.

## UI

- **ActionPanel (`endTurn`):** one "Trade with {name}" button per partner, next to the
  existing "Attack {name}" buttons, hidden once an attack is declared.
- **`TradeDialog`** (modal, proposer): two columns — *You give* (your tools, escape items,
  exact Experience Cards, VP stepper) and *You ask for* (partner's tools and escape items,
  VP stepper, Experience Card count stepper bounded by partner's hand). Live validation
  message from `validateTradeOffer`; *Propose* disabled when invalid.
  Logic in `tradeDialogLogic.ts`; styles in `TradeDialog.module.css`.
- **`TradeResponsePanel`** (bottom panel while `pendingTrade`, partner is a human): names the
  partner ("{partner}, {proposer} offers a trade"), lists both sides, *Accept*/*Decline*; on
  accept with a card count > 0, the partner picks exactly that many of their own cards. The
  proposer can *Withdraw offer*. While an AI partner is deciding, the usual AI-thinking
  indicator shows instead.
- **Rules guide:** replace the "Trading is not yet available" paragraph under *Cards &
  equipment → Trading* in `rulesContent.tsx` with how trading works here.

## Testing

- `trading.test.ts`: partner legality (same hex, Camp allowed, lost-turn partner allowed,
  captured mover blocked, after-attack blocked), every validation limit, rifle ammo transfer,
  conservation of cards/tools/VP.
- `turnMachine` tests: propose → accept / decline / cancel, other actions blocked while
  pending, return to `endTurn`, attack still available afterward.
- `tradeEvaluation.test.ts`: accept/decline thresholds, only-escape-item guard, card choice.
- `jevAI.test.ts`: Jev yes/no, offer description hides cards, request passes the proxy guard,
  fallback on failure, illegal offers skip the call.
- AI controller: human proposes to AI partner → AI answers → control returns to proposer.
- Save/load: mid-offer round trip; v4 save migrates with `pendingTrade: null`.
- `tradeDialogLogic.test.ts` and a `TradeDialog` component smoke test.

## Out of scope

Counter-offers; AI-initiated trades; trading outside the mover's own `endTurn` phase.
