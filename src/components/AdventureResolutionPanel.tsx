import type { GameState } from '../engine/gameState'
import type { PendingAdventureResolutionAction } from '../engine/adventures'
import { getAdventure } from '../engine/adventureData'
import { getExperienceCard } from '../engine/cards'
import { groupToolLots } from '../engine/tools'
import styles from './AdventureResolutionPanel.module.css'

interface AdventureResolutionPanelProps {
  gameState: GameState
  onResolve: (action: PendingAdventureResolutionAction) => void
}

export function AdventureResolutionPanel({
  gameState,
  onResolve,
}: AdventureResolutionPanelProps) {
  const resolution = gameState.pendingAdventureResolution
  if (!resolution) return null

  const player = gameState.players[resolution.playerIndex]
  const adventure = getAdventure(resolution.adventureId)
  const frame = adventure.frames[resolution.frameNumber - 1]
  const loadedRifles = player.rifleAmmo.flatMap((ammo, index) => (ammo > 0 ? [index] : []))
  const rifleLabel = (rifleIndex: number) => {
    const clips = player.rifleAmmo[rifleIndex]
    return loadedRifles.length > 1
      ? `Rifle ${rifleIndex + 1} (${clips} ${clips === 1 ? 'clip' : 'clips'})`
      : `your Rifle (${clips} ${clips === 1 ? 'clip' : 'clips'})`
  }

  return (
    <div className={styles.backdrop} role="presentation">
      <section
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="adventure-resolution-title"
      >
        <span className={styles.eyebrow}>
          Adventure {adventure.id} · Frame {resolution.frameNumber}
        </span>
        <h2 id="adventure-resolution-title">
          {resolution.kind === 'loseAmmoOrExit'
            ? 'Stay or leave?'
            : resolution.kind === 'chooseForwardMove'
              ? 'How far will you move?'
              : resolution.kind === 'loseAdventureItem'
                ? 'What will you give up?'
                : 'Play a card or return to Camp?'}
        </h2>
        <p className={styles.rules}>{frame.description}</p>

        {resolution.kind === 'loseAmmoOrExit' ? (
          <div className={styles.choices}>
            {loadedRifles.length > 0 ? loadedRifles.map((rifleIndex) => (
              <button key={`rifle-${rifleIndex}`} onClick={() => onResolve({
                type: 'resolveAmmoOrExit',
                choice: 'loseAmmo',
                rifleIndex,
              })}>
                Lose 1 round from {rifleLabel(rifleIndex)}
              </button>
            )) : (
              <button onClick={() => onResolve({ type: 'resolveAmmoOrExit', choice: 'loseAmmo' })}>
                No ammunition: lose 1 VP instead
              </button>
            )}
            <button onClick={() => onResolve({ type: 'resolveAmmoOrExit', choice: 'exit' })}>
              Exit Adventure
            </button>
          </div>
        ) : resolution.kind === 'chooseForwardMove' ? (
          <div className={styles.choices}>
            {resolution.options.map((frames) => (
              <button key={frames} onClick={() => onResolve({ type: 'resolveForwardMove', frames })}>
                Move forward {frames} {frames === 1 ? 'Frame' : 'Frames'}
              </button>
            ))}
          </div>
        ) : resolution.kind === 'loseAdventureItem' ? (
          <div className={styles.choices}>
            {resolution.itemTypes.includes('ammo') && loadedRifles.map((rifleIndex) => (
              <button key={`ammo-${rifleIndex}`} onClick={() => onResolve({
                type: 'resolveAdventureItemLoss',
                itemType: 'ammo',
                itemIndex: rifleIndex,
              })}>
                Lose 1 round from {rifleLabel(rifleIndex)}
              </button>
            ))}
            {/* One choice per Tool: a combined marker is one Tool (§2.61). */}
            {resolution.itemTypes.includes('tool') && groupToolLots(player.tools).map((lot) => (
              <button key={`tool-${lot.anchorIndex}`} onClick={() => onResolve({
                type: 'resolveAdventureItemLoss',
                itemType: 'tool',
                itemId: lot.toolIds[0],
                itemIndex: lot.anchorIndex,
              })}>
                Lose {lot.label}
              </button>
            ))}
            {resolution.itemTypes.includes('experienceCard') && player.experienceCards.map((cardId, index) => (
              <button key={`card-${cardId}-${index}`} onClick={() => onResolve({
                type: 'resolveAdventureItemLoss',
                itemType: 'experienceCard',
                itemId: cardId,
                itemIndex: index,
              })}>
                Lose {getExperienceCard(cardId).name}
              </button>
            ))}
          </div>
        ) : (
          <div className={styles.choices}>
            {player.experienceCards.map((cardId, index) => (
              <button key={`${cardId}-${index}`} onClick={() => onResolve({
                type: 'resolveAdventureCardOrCamp',
                choice: 'playExperienceCard',
                cardId,
              })}>
                Play {getExperienceCard(cardId).name} ({getExperienceCard(cardId).movementValue})
              </button>
            ))}
            <button onClick={() => onResolve({
              type: 'resolveAdventureCardOrCamp',
              choice: 'returnToCamp',
            })}>
              Return to Camp
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
