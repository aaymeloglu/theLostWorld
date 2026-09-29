import { useState } from 'react'
import type { GameState } from '../engine/gameState'
import {
  getEscapeItemName,
  getEventCard,
  getExperienceCard,
  getSummonableDefenders,
  type PendingEventResolutionAction,
} from '../engine/cards'
import { CREATURES } from '../engine/creatures'
import { getTileById } from '../engine/tiles'
import { getToolMarkerName, groupToolLots, SELECTABLE_TOOLS, type ToolId } from '../engine/tools'
import styles from './EventResolutionPanel.module.css'

interface EventResolutionPanelProps {
  gameState: GameState
  onResolve: (action: PendingEventResolutionAction) => void
}

export function EventResolutionPanel({ gameState, onResolve }: EventResolutionPanelProps) {
  const resolution = gameState.pendingEventResolution
  const [selectedHexes, setSelectedHexes] = useState<string[]>([])
  const [sitesRevealed, setSitesRevealed] = useState(false)
  const [rifleChoice, setRifleChoice] = useState<number | null>(null)
  const [lostToolChoice, setLostToolChoice] = useState<ToolId | null>(null)

  if (!resolution) return null

  const card = getEventCard(resolution.cardId)
  const player = gameState.players[resolution.playerIndex]
  // One choice per Tool: a combined marker (Hose & Protective Clothing) is one Tool (§2.61).
  const toolLots = groupToolLots(player.tools)
  const isWeapon = (toolId: string) => toolId === 'rifle' || toolId === 'gasBomb'
  const nonWeaponLots = toolLots.filter((lot) => !lot.toolIds.some(isWeapon))

  // Rifles with a clip left, for the cards that let the expedition add one die.
  const loadedRifles = player.rifleAmmo.flatMap((ammo, index) => (ammo > 0 ? [index] : []))
  const rifleIndex = rifleChoice !== null && loadedRifles.includes(rifleChoice)
    ? rifleChoice
    : loadedRifles[0]
  const riflePicker = loadedRifles.length > 1 && (
    <label className={styles.field}>
      Rifle to fire
      <select value={rifleIndex} onChange={(event) => setRifleChoice(Number(event.target.value))}>
        {loadedRifles.map((index) => (
          <option key={index} value={index}>Rifle {index + 1} ({player.rifleAmmo[index]} clips)</option>
        ))}
      </select>
    </label>
  )
  const lostToolId = lostToolChoice !== null && player.tools.includes(lostToolChoice)
    ? lostToolChoice
    : player.tools[0] as ToolId | undefined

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
        if (resolution.awaitingIndiansOrApemen) {
          return (
            <div className={styles.choices}>
              <p>The Creature Chart rolled a 10: choose who is tracking you.</p>
              {(['indians', 'apemen'] as const).map((creatureId) => (
                <button key={creatureId} onClick={() => onResolve({
                  type: 'resolveChoiceReturnToCampOrBattleCreature',
                  choice: 'chooseIndiansOrApemen',
                  creatureId,
                })}>
                  Battle the {CREATURES[creatureId].name}
                </button>
              ))}
            </div>
          )
        }
        return (
          <div className={styles.choices}>
            <button onClick={() => onResolve({
              type: 'resolveChoiceReturnToCampOrBattleCreature',
              choice: 'returnToCamp',
            })}>
              Return to Camp and lose a turn
            </button>
            <button onClick={() => onResolve({
              type: 'resolveChoiceReturnToCampOrBattleCreature',
              choice: 'battleCreature',
            })}>
              Roll on the Creature Chart and fight
            </button>
          </div>
        )

      case 'loseNonWeaponTool':
        return (
          <div className={styles.choices}>
            {nonWeaponLots.length > 0 ? nonWeaponLots.map((lot) => (
              <button key={lot.anchorIndex} onClick={() => onResolve({
                type: 'resolveLoseNonWeaponTool',
                toolId: lot.toolIds[0],
              })}>
                Lose {lot.label}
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
          <button onClick={() => onResolve({ type: 'resolveForcedCreatureBattleLoseFutureAlliance' })}>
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
            <button onClick={() => onResolve({
              type: 'resolveChoiceReturnToCampOrRollEncounter',
              choice: 'rollEncounter',
            })}>
              Roll the die and face it
            </button>
          </div>
        )

      case 'randomLoseVP':
        return (
          <button onClick={() => onResolve({ type: 'resolveRandomLoseVP' })}>
            Roll the die
          </button>
        )

      case 'forcedExpeditionMovement': {
        const distance = resolution.distance ?? 0
        const hexes = `${distance} ${distance === 1 ? 'hex' : 'hexes'}`
        if (gameState.solitaire || resolution.chooserIndex === resolution.playerIndex) {
          return (
            <p className={styles.instruction}>
              Your expedition wanders {hexes}. Click the highlighted hex to move it there.
            </p>
          )
        }
        const chooser = gameState.players[resolution.chooserIndex ?? resolution.playerIndex]
        return (
          <p className={styles.instruction}>
            {chooser.name}: move {player.name}'s expedition {hexes}. Click a highlighted hex.
          </p>
        )
      }

      case 'peekUnexploredSites': {
        // Choose first, then look: once the tiles are shown the choice is
        // locked, so unticking and re-ticking can't reveal more than five.
        const unexploredHexIds = Object.keys(gameState.unexploredTileAssignments)
        if (sitesRevealed) {
          return (
            <div className={styles.choices}>
              <p>You see (keep these to yourself):</p>
              <ul className={styles.siteList}>
                {selectedHexes.map((hexId) => (
                  <li key={hexId}>
                    {hexId} — {getTileById(gameState.unexploredTileAssignments[hexId]).name}
                  </li>
                ))}
              </ul>
              <button onClick={() => onResolve({ type: 'resolvePeekUnexploredSites', hexIds: selectedHexes })}>
                Done
              </button>
            </div>
          )
        }
        return (
          <div className={styles.choices}>
            <p>Choose up to five sites to look at. Once you look, the choice is final.</p>
            <div className={styles.siteList}>
              {unexploredHexIds.map((hexId) => {
                const selected = selectedHexes.includes(hexId)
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
                    {hexId}
                  </label>
                )
              })}
            </div>
            <button onClick={() => setSitesRevealed(true)}>
              {selectedHexes.length === 0 ? 'Look at none' : `Look at ${selectedHexes.length} ${selectedHexes.length === 1 ? 'site' : 'sites'}`}
            </button>
          </div>
        )
      }

      case 'interveneInAllyBattle': {
        const alliedIndians = player.allies.includes('indianAlly')
        const alliedApemen = player.allies.includes('apemenAlly')
        const stayOut = (
          <button onClick={() => onResolve({ type: 'resolveInterveneInAllyBattle', side: 'none' })}>
            Stay out of the battle
          </button>
        )
        if (alliedIndians && alliedApemen) {
          return <div className={styles.choices}><p>You are allied to both sides.</p>{stayOut}</div>
        }
        const requiredSide: 'indians' | 'apemen' | null = alliedIndians ? 'indians' : alliedApemen ? 'apemen' : null
        const sides: Array<'indians' | 'apemen'> = requiredSide ? [requiredSide] : ['indians', 'apemen']
        const fight = (side: 'indians' | 'apemen', withRifle: boolean) => onResolve({
          type: 'resolveInterveneInAllyBattle',
          side,
          ...(withRifle ? { rifleIndex } : {}),
          ...(lostToolId ? { lostToolId } : {}),
        })
        return (
          <div className={styles.choices}>
            {requiredSide && <p>You must fight alongside your {CREATURES[requiredSide].name} Allies.</p>}
            {!requiredSide && loadedRifles.length === 0 && <p>Intervening takes a clip of Rifle ammunition.</p>}
            {riflePicker}
            {(requiredSide || loadedRifles.length > 0) && player.tools.length > 0 && (
              <label className={styles.field}>
                Tool lost if your side loses or ties
                <select value={lostToolId} onChange={(event) => setLostToolChoice(event.target.value as ToolId)}>
                  {toolLots.map((lot) => (
                    <option key={lot.anchorIndex} value={lot.toolIds[0]}>{lot.label}</option>
                  ))}
                </select>
              </label>
            )}
            {sides.flatMap((side) => [
              ...(requiredSide ? [(
                <button key={`${side}-bare`} onClick={() => fight(side, false)}>
                  Fight for the {CREATURES[side].name}
                </button>
              )] : []),
              ...(loadedRifles.length > 0 ? [(
                <button key={`${side}-rifle`} onClick={() => fight(side, true)}>
                  Fire a Rifle for the {CREATURES[side].name}
                </button>
              )] : []),
            ])}
            {!requiredSide && stayOut}
          </div>
        )
      }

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

      case 'rescueIndianPrince': {
        const keepCard = (
          <button onClick={() => onResolve({ type: 'resolveRescueIndianPrince', choice: 'keepCard' })}>
            Keep the card for later
          </button>
        )
        if (player.allies.includes('apemenAlly')) {
          return (
            <div className={styles.choices}>
              {player.tools.length === 0 && <p>A Tool is required to make the trade.</p>}
              {toolLots.map((lot) => (
                <button key={lot.anchorIndex} onClick={() => onResolve({
                  type: 'resolveRescueIndianPrince',
                  choice: 'tradeTool',
                  tradedToolId: lot.toolIds[0],
                })}>
                  Trade {lot.label}
                </button>
              ))}
              {keepCard}
            </div>
          )
        }
        return (
          <div className={styles.choices}>
            <button onClick={() => onResolve({ type: 'resolveRescueIndianPrince', choice: 'battleApemen' })}>
              Attack the Apemen
            </button>
            {keepCard}
          </div>
        )
      }

      case 'aidIndiansUnderAttack': {
        const attacker = resolution.attackerCreatureId
          ? CREATURES[resolution.attackerCreatureId as keyof typeof CREATURES]
          : null
        return (
          <div className={styles.choices}>
            <p>
              {attacker
                ? `The ${attacker.name} is attacking the Indians.`
                : 'A Creature is attacking the Indians.'}
            </p>
            {riflePicker}
            {loadedRifles.length > 0 && (
              <button onClick={() => onResolve({ type: 'resolveAidIndiansUnderAttack', aid: 'rifle', rifleIndex })}>
                Fire a Rifle for the Indians
              </button>
            )}
            {player.tools.includes('gasBomb') && (
              <button onClick={() => onResolve({ type: 'resolveAidIndiansUnderAttack', aid: 'gasBomb' })}>
                Use a Gas Bomb (automatic victory)
              </button>
            )}
            <button onClick={() => onResolve({ type: 'resolveAidIndiansUnderAttack', aid: 'none' })}>
              Stay out of the battle
            </button>
          </div>
        )
      }

      case 'summonDefenderCreature':
        return (
          <div className={styles.choices}>
            <div className={styles.choiceGrid}>
              {getSummonableDefenders(gameState, resolution.playerIndex, resolution.cardId).map((creatureId) => (
                <button key={creatureId} onClick={() => onResolve({
                  type: 'resolveSummonDefenderCreature',
                  defenderCreatureId: creatureId,
                })}>
                  Summon the {CREATURES[creatureId].name}
                </button>
              ))}
            </div>
            <button onClick={() => onResolve({ type: 'resolveSummonDefenderCreature', defenderCreatureId: null })}>
              Keep the card for later
            </button>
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
            <p>You also roll one die and steal up to that many VP.</p>
            {targets.flatMap((target) => [
              <button key={`${target.id}-vp-only`} onClick={() => onResolve({
                type: 'resolveStealFromExpedition',
                targetPlayerIndex: gameState.players.indexOf(target),
              })}>
                Take only VP from {target.name}
              </button>,
              ...groupToolLots(target.tools).filter((lot) => !lot.toolIds.some(isWeapon)).map((lot) => (
                <button key={`${target.id}-tool-${lot.anchorIndex}`} onClick={() => onResolve({
                  type: 'resolveStealFromExpedition',
                  targetPlayerIndex: gameState.players.indexOf(target),
                  stolenToolId: lot.toolIds[0],
                  })}>
                  Take {lot.label} from {target.name}
                </button>
              )),
              ...target.escapeItems.map((itemId) => (
                <button key={`${target.id}-escape-${itemId}`} onClick={() => onResolve({
                  type: 'resolveStealFromExpedition',
                  targetPlayerIndex: gameState.players.indexOf(target),
                  stolenEscapeItemId: itemId,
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
