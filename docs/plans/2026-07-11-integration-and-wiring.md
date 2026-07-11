# Integration & Wiring Plan (Phase 19)

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Wire the engine subsystems that were built and unit-tested but never integrated into
the turn machine / UI, so that a game of The Lost World can actually be played to completion:
victory can be reached, event cards resolve, AI players take turns, solitaire works, and all
three combat-initiation routes exist.

**Context:** The 2026-07-11 audit ([`2026-07-11-bug-audit.md`](./2026-07-11-bug-audit.md))
found that PROGRESS.md Phases 7 (partially), 8 (partially), 9, 12, and 13 were checked off with
the engine modules written but their integration steps skipped. This plan is that missing
integration work. **Plain bugs are NOT in this plan** — they are GitHub issues #49–#73 and can
be fixed independently/in parallel (see the audit doc's issue index). Where a task here touches
the same code as an issue, the task notes it.

**Architecture reminders:**
- Engine stays pure: `advanceTurn(state, action) => newState`; all player/AI/UI interaction goes
  through `TurnAction` objects (`src/engine/turnMachine.ts:19-32`). New interactive flows mean
  new `TurnAction` variants, not direct engine calls from components.
- Write **integration tests through `advanceTurn` / the controller**, not direct calls to the
  module being wired — direct-call unit tests are exactly how this work got marked done without
  working. Never seed state a real game can't produce (e.g. phantom tile IDs); build it via
  `revealTile`, `drawEventCard`, etc.
- Check LSP diagnostics after every edit; run `npx vitest run` before each commit.

**Recommended order:** 19.1 → 19.2 → 19.3 → 19.4 → 19.5 → 19.6 → 19.7. 19.1 first because
nothing else matters while the game cannot end. 19.5 (AI) benefits from 19.2-19.4 existing so
the AI has complete flows to drive.

---

## Task 19.1: Victory & escape

**Rule:** §13. Escape adventures are D (Geyser), F (Indian Caves), I (Pinnacle); frames flagged
`isEscapeFrame` in data (D f15, F f16, I f14) — currently read by nothing.

**Wire:**
1. In `completeAdventure` (`src/engine/adventures.ts:450-489`): when the completed frame has
   `isEscapeFrame`, check ≥25 VP **at that moment** (win even if the adventure started with
   fewer, §13) AND possession of the escape item matching this landmark (tiles Lost Map /
   Tarpaulin / Rope in `player.escapeItems`, or a declared evt_21/22/23). On success set
   `gameOver = true`, `winnerId`, log it. On failure: normal completion, "not escaped, may
   retry" log (§13 allows repeating — see 19.7 for the no-VP-on-repeat rule, issue #57).
2. Decide the fate of `checkVictory`/`attemptEscape`/`canAttemptEscape`
   (`src/engine/victory.ts:76-140`): fold their logic into the step above and delete the dead
   `pawnHexId === 'escaped'` design, or rework them to be the helpers `completeAdventure` calls.
   Do not leave dead exports with tests pinning dead behavior. Note `attemptEscape` currently
   gates on 25 VP up-front, contradicting §13 — don't copy that.
3. Turn machine: once `gameOver` is set, `advanceTurn` should reject further actions.
4. UI: game-over view (winner banner, final VP table, back-to-menu) in `GameView.tsx` /
   `ActionPanel.tsx`; controller must stop the turn loop.

**Acceptance:** integration test drives a real adventure run on chart I via `advanceTurn` to the
escape frame with 25+ VP and a Rope → `gameOver`/`winnerId` set; same run with 24 VP or no item
→ no win, adventure completable, retry allowed. UI test: game-over view renders and blocks input.

## Task 19.2: Event-card resolution

**Rule:** §15.2. The engine half exists (`pendingEventResolution`, `resolvePendingEvent` in
`src/engine/cards.ts:417+`); nothing consumes it.

**Wire:**
1. Add a `TurnAction` variant (e.g. `{ type: 'resolveEvent', action: PendingEventAction }`)
   that routes to `resolvePendingEvent`, legal only while `state.pendingEventResolution` is set;
   while set, block other actions (the card must resolve first, §15.2).
2. Track Event square (`trackActions.ts:100-147`) and adventure `drawEventCard` frames must NOT
   auto-advance the phase while a pending resolution exists.
3. Fix the combat entries while here: evt_10/19/29 handlers set `turnPhase='combat'` without
   `combatSubPhase='creatureRoll'` (`cards.ts:483-488, 562-566, 680-690`) — mirror
   `adventures.ts:302-303`. Otherwise wiring this task converts silent no-ops into soft-locks.
4. Deck conservation: every drawn immediate card must end in `eventDiscard` (or become an
   escape item) after resolution — today it leaks out of the game.
5. UI: ActionPanel section rendering the pending card's text and choice buttons (camp-or-battle,
   pay-or-suffer, target selection, ...) driving the new action.

**Acceptance:** integration test sweeps ALL immediate event cards through a track Event square
draw with a seeded deck: each resolves through the new action, ends in discard/escape items,
and combat cards produce a resolvable combat. Deck size invariant: 34 cards accounted for
across deck+discard+hands+escape items at all times.

## Task 19.3: Playing optional (black) event cards

**Rule:** §15.2. `playEventCard` (`cards.ts:939`) and `canPlayEventCard` exist with zero callers;
13 optional cards including escape items evt_21/22/23 are stuck in hands forever.

**Wire:** `TurnAction` `{ type: 'playEventCard', cardId }`; hand UI (CardInventoryPopover /
PlayerPanel) gets a Play button enabled per `canPlayEventCard`; played escape cards display in
the owner's `escapeItems` (feeds 19.1). Timing: rules allow playing at the player's option —
define legal phases explicitly (start with the player's own turn phases; document the choice).

**Acceptance:** integration test: evt_21 performed-task card played → appears in escapeItems →
usable to win via 19.1. Cards with unmet conditions can't be played (issue #60's phantom-ID
fixes make the conditions actually satisfiable — coordinate).

## Task 19.4: Missing combat routes (§8.1B, §8.1C)

1. **Move-a-Creature attack** (§5.33): `resolveTrackAction` (`trackActions.ts:62-79`) currently
   drops `attackExpeditionId`. Implement: after the optional 1-hex move (and/or without moving,
   §8.2), if `attackExpeditionId` targets an expedition in the creature's hex, set
   `pendingCreatureAttack` + `turnPhase='combat'` + `combatSubPhase='creatureRoll'` with the
   **defender** as the fighting player. Note the defender-not-current-player case: combat code
   and UI currently assume the current player fights — audit `resolveCombat`'s player indexing.
   Add the target-legality checks of issue #67 (Camp §10.1, Central Lake §16.2, Elasmosaurus
   §16.1) in the same function.
2. **Expedition vs expedition** (§8.1C, §8.42): add a `TurnAction` to declare an attack when
   ending hex movement in a rival's hex (not Camp, §10.1). Wire `resolveExpeditionCombat`
   (`combat.ts:287-317`) — and FIX its loot rules first: winner takes one Experience Card, one
   non-weapon Tool, or one **declared** Escape event card (from `escapeItems`) of the
   **winner's choice** — never hidden hand event cards (current code shifts them). Loser
   returns to camp and loses next turn. Attacker announces weapons first, then defender (§8.6).
3. **Trading** (§11) is a stretch goal — if skipped, log it in PROGRESS as explicitly deferred.

**Acceptance:** integration tests for both routes end-to-end through `advanceTurn`, including
loser-to-camp + lost turn, and loot constrained to legal items chosen by the winner.

## Task 19.5: AI turn driver

**Was Task 12.3.** `executeAITurn` (`src/ai/aiPlayer.ts`) has zero production callers; GameSetup
defaults players 2-4 to AI.

**Wire:**
1. Controller effect in `useGameController.ts`: when `state.players[currentPlayerIndex].isAI`
   and not `gameOver`, step the AI turn with short delays for readability (Task 12.3's spec).
   Guard re-entrancy (StrictMode double-invoke, saves/loads mid-AI-turn).
2. Complete the AI's coverage of decision points so it can never stall: adventure play
   (`skipToAdventure` currently dead-ends — `aiPlayer.ts:172-177`), pending event resolutions
   (19.2), playing/declining optional cards (19.3), being the defender in 19.4 combat, chases.
   RandomAI legal-random choices are fine; the requirement is completeness, not skill.
3. The AI must only produce legal actions: fix `chooseTrackActionTarget` to respect the
   creature-movement legality rules once #67 lands; `startAdventure`'s throw path
   (`mustEndTurnInWater`) must be handled, not thrown.

**Acceptance:** simulation test: 4-player all-AI game runs N full rounds (and to `gameOver` once
19.1 exists) with a seeded RNG, no exceptions, no stalls — assert the turn index always
advances. This test is the single best regression net this codebase can have; make it fast and
keep it in CI.

## Task 19.6: Solitaire wiring

**Was Phase 13.** Module exists (`src/engine/solitaire.ts`) with zero callers. Prereq: issue
#54 (solo `turnNumber` frozen) — nothing here works until the counter advances.

**Wire (rules §17):**
1. After each Movement Track dice roll in a 1-player game: `applySolitaireCreatureMovement`
   with the same dice total (§17.4; skipped when moving by Experience Card). On Move-a-Creature
   squares the selected creature moves directly toward the player (§17.4 EXCEPTION).
2. Turn boundaries: `checkSolitaireDefeat` (>40 turns = loss, §17.1; Find-a-Trail/Shortcut
   extra turns don't count); lost turns still record a turn (§17.3.2).
3. Volcano (§17.2): replace the invented `turnNumber + 5` cap in the evt card handler
   (`cards.ts:1062-1064`) with the real rule — card has no effect until the Lava Pit is
   discovered; once active, destruction immediately follows any 11/12 track roll; sub-25-VP
   escape allowed and counts as a tie. Set/consume `volcanoActive`.
4. Tool-loss death (§17.3.1): losing a tool with none in possession kills the expedition —
   route the loss paths through the shared helper from issue #63 so solitaire can branch.
5. Fix the latent bugs inside the module while wiring (they're untestable until now):
   - Die-to-direction indexes the FILTERED neighbor list → wrong compass directions at map
     edges (`solitaire.ts:59-64`). Map die → fixed axial direction, then check the map.
   - Implement "alters direction one hexside to the Creature's right until it can continue"
     (§17.4) instead of `break`ing at obstacles.
   - Creature attacks when its number is rolled while already in the player's hex (§17.5) —
     currently it moves away instead.
   - Creature pathing must ignore unexplored-tile and creature blocking (§17.4) and must not
     use `getHexPath`'s canoe check (`hexMovement.ts:142` is any-player and tool-based; lake
     entry for creatures is the §16.2 species whitelist). Creatures never enter Camp (§10.1).
   - Combat entry must set `pendingCreatureAttack` + `combatSubPhase`, not just
     `turnPhase='combat'` (`solitaire.ts:141-157`) — that's a soft-lock as written.
6. Loss/tie UI states (plateau destroyed, expedition killed, escaped-with-life tie).

**Acceptance:** integration test: seeded solitaire game where creatures move per chart each
roll; a 41st turn triggers defeat; volcano sequence (Lava Pit discovered → card drawn → 11
roll) destroys the plateau; test drives everything through `advanceTurn`/controller.

## Task 19.7: Remaining adventure semantics (carried from Task 15.4)

The last open slice of the old plan, now precisely mapped:

1. **Next-move requirements/penalties**: 5 move-backward-next-move frames (A f7, B f8, F f7,
   G f6, O f6) and 7 play-Experience-Card-to-leave frames (A f3, C f4, E f8, I f5, L f4, O f2,
   O f12) are encoded as `effects: [nothing]`. The `moveBackward` handler only logs and no data
   references it — re-encode the data AND implement the semantics: backward movement past
   frame 1 exits the adventure (§7.5); playing-a-card-to-leave falls back to a die roll plus
   1 VP loss when the player has no card (§14.2 — use the §16.3 helper from issue #63).
2. **Explicit player choices**: G f3 "Lose a Tool OR an Experience Card" (encoded as forced
   tool loss), N f7 "Play an Experience Card or return to camp" (encoded as nothing), and
   `loseItem`'s choice of WHICH tool/card (coordinates with issues #59/#63/#64 — build one
   pending-choice mechanism, reuse the 19.2 pattern).
3. **No-VP-on-repeated-escape-adventures** (§7.7): coordinate with issue #57 — track completed
   adventures and suppress `gainVP`/`filming`/completion-card on repeats of D/F/I.
4. evt_08's "move up to six frames" player choice (`nextAdventureMoveBonus.maxFrames`) —
   currently applied as nothing; needs a choice input on the next adventure move (coordinate
   with issue #60's fix of its wrong `adventureId`).

**Acceptance:** each re-encoded frame has an integration test entering it via a real die-roll
path; the §7.5 backward-exit rule is covered; repeated Pinnacle run yields 0 VP.

---

## Explicitly deferred (unchanged from prior plans)

- Phase 16-18: art assets, UI polish, adventure illustrations
  (see [`2026-03-15-remaining-implementation.md`](./2026-03-15-remaining-implementation.md)).
- Trading (§11) unless picked up in 19.4.
- Multiplayer sync (needs issue #73's injectable RNG first).

## Definition of done for this plan

A 2-player human game and a 4-player AI game can each be played from setup to a declared winner
without dead ends; a solitaire game can be won, lost to the clock, or tied via volcano escape;
`npx vitest run` passes with the new integration suites; PROGRESS.md Phase 19 boxes checked
honestly — a box is checked only when the feature works through `advanceTurn`/the UI, not when
its module merely exists.
