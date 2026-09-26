import { useState } from 'react'
import type { GameState } from '../engine/gameState'
import {
  getEscapeItemName,
  getEventCard,
  getExperienceCard,
  type PendingEventResolutionAction,
} from '../engine/cards'
import { CREATURES } from '../engine/creatures'
import { getTileById } from '../engine/tiles'
import { getToolMarkerName, SELECTABLE_TOOLS, TOOLS, type ToolId } from '../engine/tools'
import styles from './EventResolutionPanel.module.css'

interface EventResolutionPanelProps {
  gameState: GameState
  onResolve: (action: PendingEventResolutionAction) => void
}

type RecordedOutcome = 'win' | 'tie' | 'lose'

export function EventResolutionPanel({ gameState, onResolve }: EventResolutionPanelProps) {
  const resolution = gameState.pendingEventResolution
  const [outcome, setOutcome] = useState<RecordedOutcome>('win')
  const [vpRoll, setVpRoll] = useState(1)
  const [selectedHexes, setSelectedHexes] = useState<string[]>([])

  if (!resolution) return null

  const card = getEventCard(resolution.cardId)
  const player = gameState.players[resolution.playerIndex]
  const nonWeaponTools = player.tools.filter((toolId) =>
    toolId !== 'rifle' && toolId !== 'gasBomb',
  )

  const outcomePicker = (
    <label className={styles.field}>
      Recorded battle outcome
      <select value={outcome} onChange={(event) => setOutcome(event.target.value as RecordedOutcome)}>
        <option value="win">Win</option>
        <option value="tie">Tie</option>
        <option value="lose">Loss</option>
      </select>
    </label>
  )

  const renderChoices = () => {
    switch (resolution.kind) {
      case 'choiceLoseExperienceOrReturnToCamp':
        return (
          <div className={styles.choices}>
            {player.experienceCards.map((cardId) => (
              <button key={cardId} onClick={() => onResolve({
                type: 'resolveChoiceLoseExperienceOrReturnToCamp',
                choice: 'loseExperienceCard',
                experienceCardId: cardId,
              })}>
                Discard {getExperienceCard(cardId).name}
              </button>
            ))}
            <button onClick={() => onResolve({
              type: 'resolveChoiceLoseExperienceOrReturnToCamp',
              choice: 'returnToCamp',
            })}>
              Return to Camp and lose a turn
            </button>
          </div>
        )

      case 'choiceReturnToCampOrBattleCreature':
        return (
          <div className={styles.choices}>
            <button onClick={() => onResolve({
              type: 'resolveChoiceReturnToCampOrBattleCreature',
              choice: 'returnToCamp',
            })}>
              Return to Camp and lose a turn
            </button>
            <p>After consulting the Creature Chart, select the creature rolled:</p>
            <div className={styles.choiceGrid}>
              {Object.values(CREATURES).filter((creature) => creature.diceRoll !== null).map((creature) => (
                <button key={creature.id} onClick={() => onResolve({
                  type: 'resolveChoiceReturnToCampOrBattleCreature',
                  choice: 'battleCreature',
                  creatureId: creature.id,
                })}>
                  Battle {creature.name}
                </button>
              ))}
            </div>
          </div>
        )

      case 'loseNonWeaponTool':
        return (
          <div className={styles.choices}>
            {nonWeaponTools.length > 0 ? nonWeaponTools.map((toolId, index) => (
              <button key={`${toolId}-${index}`} onClick={() => onResolve({
                type: 'resolveLoseNonWeaponTool',
                toolId,
              })}>
                Lose {TOOLS[toolId as ToolId]?.name ?? toolId}
              </button>
            )) : (
              <button onClick={() => onResolve({ type: 'resolveLoseNonWeaponTool', toolId: '' })}>
                No non-weapon Tool — lose 1 VP
              </button>
            )}
          </div>
        )

      case 'forcedCreatureBattleLoseFutureAlliance':
        return (
          <button onClick={() => onResolve({
            type: 'resolveForcedCreatureBattleLoseFutureAlliance',
            outcome: 'win',
          })}>
            Face the Indians
          </button>
        )

      case 'choiceReturnToCampOrRollEncounter':
        return (
          <div className={styles.choices}>
            <button onClick={() => onResolve({
              type: 'resolveChoiceReturnToCampOrRollEncounter',
              choice: 'returnToCamp',
            })}>
              Return to Camp and lose a turn
            </button>
            <p>Roll one die, then choose the matching result:</p>
            <div className={styles.dieChoices}>
              {[1, 2, 3, 4, 5, 6].map((dieRoll) => (
                <button key={dieRoll} onClick={() => onResolve({
                  type: 'resolveChoiceReturnToCampOrRollEncounter',
                  choice: 'rollEncounter',
                  dieRoll,
                })}>
                  {dieRoll}
                </button>
              ))}
            </div>
          </div>
        )

      case 'randomLoseVP':
        return (
          <div className={styles.choices}>
            <p>Roll one die, then choose the result:</p>
            <div className={styles.dieChoices}>
              {[1, 2, 3, 4, 5, 6].map((dieRoll) => (
                <button key={dieRoll} onClick={() => onResolve({
                  type: 'resolveRandomLoseVP',
                  dieRoll,
                })}>
                  {dieRoll}
                </button>
              ))}
            </div>
          </div>
        )

      case 'forcedExpeditionMovement':
        return <p className={styles.instruction}>Select the expedition's destination on the board.</p>

      case 'peekUnexploredSites': {
        const unexploredHexIds = Object.keys(gameState.unexploredTileAssignments)
        return (
          <div className={styles.choices}>
            <p>Select up to five sites. Selected tile identities are shown only in this dialog.</p>
            <div className={styles.siteList}>
              {unexploredHexIds.map((hexId) => {
                const selected = selectedHexes.includes(hexId)
                const tileId = gameState.unexploredTileAssignments[hexId]
                return (
                  <label key={hexId}>
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={!selected && selectedHexes.length >= 5}
                      onChange={() => setSelectedHexes((current) =>
                        selected ? current.filter((id) => id !== hexId) : [...current, hexId],
                      )}
                    />
                    {hexId}{selected ? ` — ${getTileById(tileId).name}` : ''}
                  </label>
                )
              })}
            </div>
            <button onClick={() => onResolve({ type: 'resolvePeekUnexploredSites', hexIds: selectedHexes })}>
              Finish peeking
            </button>
          </div>
        )
      }

      case 'interveneInAllyBattle':
        return (
          <div className={styles.choices}>
            {outcomePicker}
            {(['indians', 'apemen'] as const).flatMap((chosenSide) => {
              const losses = outcome === 'win' || player.tools.length === 0
                ? [undefined]
                : player.tools
              return losses.map((lostToolId, index) => (
                <button key={`${chosenSide}-${lostToolId ?? 'vp'}-${index}`} onClick={() => onResolve({
                  type: 'resolveInterveneInAllyBattle',
                  chosenSide,
                  outcome,
                  lostToolId: lostToolId as ToolId | undefined,
                })}>
                  Resolve for {chosenSide === 'indians' ? 'Indians' : 'Apemen'}
                  {outcome !== 'win' && ` — lose ${lostToolId ? TOOLS[lostToolId as ToolId]?.name ?? lostToolId : '1 VP'}`}
                </button>
              ))
            })}
          </div>
        )

      case 'chooseAdventureMove':
        return (
          <div className={styles.dieChoices}>
            {Array.from({ length: resolution.maxFrames }, (_, index) => index + 1).map((frames) => (
              <button key={frames} onClick={() => onResolve({
                type: 'resolveChooseAdventureMove',
                frames,
              })}>
                {frames}
              </button>
            ))}
          </div>
        )

      case 'rescueIndianPrince':
        if (player.allies.includes('apemenAlly')) {
          return (
            <div className={styles.choices}>
              {player.tools.length === 0 && <p>A Tool is required to make the trade.</p>}
              {player.tools.map((toolId, index) => (
                <button key={`${toolId ?? 'vp'}-${index}`} onClick={() => onResolve({
                  type: 'resolveRescueIndianPrince',
                  outcome: 'win',
                  tradedToolId: toolId as ToolId,
                })}>
                  Trade {TOOLS[toolId as ToolId]?.name ?? toolId}
                </button>
              ))}
              <button onClick={() => onResolve({
                type: 'resolveRescueIndianPrince',
                outcome: 'lose',
              })}>
                Keep the card for later
              </button>
            </div>
          )
        }
        return (
          <div className={styles.choices}>
            {outcomePicker}
            <button onClick={() => onResolve({
              type: 'resolveRescueIndianPrince',
              outcome,
            })}>
              Resolve Apemen battle
            </button>
          </div>
        )

      case 'aidIndiansUnderAttack':
        return (
          <div className={styles.choices}>
            {outcomePicker}
            <p>After consulting the Creature Chart, select the attacker:</p>
            <div className={styles.choiceGrid}>
              {Object.values(CREATURES).filter((creature) => creature.diceRoll !== null).map((creature) => (
                <button key={creature.id} onClick={() => onResolve({
                  type: 'resolveAidIndiansUnderAttack',
                  creatureId: creature.id,
                  outcome,
                })}>
                  {creature.name}
                </button>
              ))}
            </div>
          </div>
        )

      case 'summonDefenderCreature':
        return (
          <div className={styles.choices}>
            {outcomePicker}
            <div className={styles.choiceGrid}>
              {Object.values(CREATURES).map((creature) => (
                <button key={creature.id} onClick={() => onResolve({
                  type: 'resolveSummonDefenderCreature',
                  defenderCreatureId: creature.id,
                  outcome,
                })}>
                  {creature.name}
                </button>
              ))}
            </div>
          </div>
        )

      case 'gainChosenToolAtHex':
        return (
          <div className={styles.choiceGrid}>
            {SELECTABLE_TOOLS.map((toolId) => (
              <button key={toolId} onClick={() => onResolve({
                type: 'resolveGainChosenToolAtHex',
                toolId,
              })}>
                {getToolMarkerName(toolId)}
              </button>
            ))}
          </div>
        )

      case 'stealFromExpedition': {
        const targets = gameState.players.filter((target) =>
          target.id !== player.id && !target.pawnInCamp && target.pawnHexId === player.pawnHexId,
        )
        return (
          <div className={styles.choices}>
            <label className={styles.field}>
              VP die roll
              <select value={vpRoll} onChange={(event) => setVpRoll(Number(event.target.value))}>
                {[1, 2, 3, 4, 5, 6].map((roll) => <option key={roll}>{roll}</option>)}
              </select>
            </label>
            {targets.flatMap((target) => [
              <button key={`${target.id}-vp-only`} onClick={() => onResolve({
                type: 'resolveStealFromExpedition',
                targetPlayerIndex: gameState.players.indexOf(target),
                vpRoll,
              })}>
                Take only VP from {target.name}
              </button>,
              ...target.tools.filter((toolId) => toolId !== 'rifle' && toolId !== 'gasBomb').map((toolId, index) => (
                <button key={`${target.id}-tool-${toolId}-${index}`} onClick={() => onResolve({
                  type: 'resolveStealFromExpedition',
                  targetPlayerIndex: gameState.players.indexOf(target),
                  stolenToolId: toolId,
                  vpRoll,
                })}>
                  Take {TOOLS[toolId as ToolId]?.name ?? toolId} from {target.name}
                </button>
              )),
              ...target.escapeItems.map((itemId) => (
                <button key={`${target.id}-escape-${itemId}`} onClick={() => onResolve({
                  type: 'resolveStealFromExpedition',
                  targetPlayerIndex: gameState.players.indexOf(target),
                  stolenEscapeItemId: itemId,
                  vpRoll,
                })}>
                  Take {getEscapeItemName(itemId)} from {target.name}
                </button>
              )),
            ])}
          </div>
        )
      }
    }
  }

  // Board-target events are resolved by clicking a hex, so the panel docks over
  // the right-hand column instead of covering the map.
  const targetsBoard = resolution.kind === 'forcedExpeditionMovement'

  return (
    <div
      className={`${styles.backdrop} ${targetsBoard ? styles.boardTargetBackdrop : ''}`}
      role="dialog"
      aria-modal={!targetsBoard}
      aria-labelledby="event-title"
    >
      <section className={`${styles.panel} ${targetsBoard ? styles.dockedPanel : ''}`}>
        {!targetsBoard && (
          <img
            className={styles.cardArt}
            src={`/assets/cards/event/${card.id}.webp`}
            alt={`${card.name} card artwork`}
          />
        )}
        <div className={styles.eventBody}>
          <span className={styles.eyebrow}>Immediate Event Card</span>
          <h2 id="event-title">{card.name}</h2>
          <p className={styles.rules}>{card.rulesText ?? card.description}</p>
          {renderChoices()}
        </div>
      </section>
    </div>
  )
}
