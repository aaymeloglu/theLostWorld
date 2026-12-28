import type { GameState } from './gameState'
import type { WeaponChoice } from './combatTypes'
import { getExpeditionCombatDiceCount } from './combat'
import { getSquare } from './board'

// A result the player has already seen, but has yet to use. Never roll or
// reveal again on Continue. Older saves can omit this field.
export type Decision =
  | { kind: 'movement'; dice: [number, number] }
  | { kind: 'tree'; hexId: string }
  | { kind: 'sites'; hexIds: string[] }
  | { kind: 'battle'; weapons: WeaponChoice[]; dice: number[] }
  | { kind: 'duel'; weapons: WeaponChoice[]; attackerDice: number[]; defenderDice: number[] }
  | { kind: 'chase'; expeditionDieRoll: number; creatureDieRoll: number }

const die = (n: number) => Number.isInteger(n) && n >= 1 && n <= 6
const dice = (values: number[]) => Array.isArray(values) && values.length > 0 && values.every(die)
const weapons = (choices: WeaponChoice[]) => Array.isArray(choices) && choices.every(w =>
  w?.type === 'craftedBow' || (w?.type === 'rifle' && Number.isInteger(w.rifleIndex)) ||
  (w?.type === 'ally' && Number.isInteger(w.allyIndex)))

export function validDecision(state: GameState, decision: Decision): boolean {
  const hidden = (id: string) => typeof id === 'string' &&
    typeof state.unexploredTileAssignments[id] === 'string' && !state.revealedHexes[id]
  switch (decision?.kind) {
    case 'movement':
      return state.turnPhase === 'rollDice' && dice(decision.dice) && decision.dice.length === 2
    case 'tree': {
      const player = state.players[state.currentPlayerIndex]
      return state.turnPhase === 'resolveTrackAction' && !!player && !player.pawnInCamp &&
        getSquare(player.movementTrackPosition)?.type === 'climbTree' && hidden(decision.hexId)
    }
    case 'sites':
      return state.turnPhase === 'resolveEvent' && state.pendingEventResolution?.kind === 'peekUnexploredSites' &&
        Array.isArray(decision.hexIds) && decision.hexIds.length > 0 && decision.hexIds.length <= 5 &&
        new Set(decision.hexIds).size === decision.hexIds.length && decision.hexIds.every(hidden)
    case 'battle':
      return state.turnPhase === 'combat' && state.combatSubPhase === 'weaponSelect' &&
        !!state.pendingCreatureAttack && weapons(decision.weapons) && dice(decision.dice) &&
        decision.dice.length === getExpeditionCombatDiceCount(decision.weapons)
    case 'duel':
      return state.turnPhase === 'combat' && state.pendingExpeditionCombat?.subPhase === 'defenderWeapons' &&
        weapons(state.pendingExpeditionCombat.attackerWeapons) &&
        weapons(decision.weapons) && dice(decision.attackerDice) && dice(decision.defenderDice) &&
        decision.attackerDice.length === getExpeditionCombatDiceCount(state.pendingExpeditionCombat.attackerWeapons) &&
        decision.defenderDice.length === getExpeditionCombatDiceCount(decision.weapons)
    case 'chase':
      return state.turnPhase === 'chase' && !!state.chaseState && !state.chaseState.awaitingDrop &&
        die(decision.expeditionDieRoll) && die(decision.creatureDieRoll)
    default:
      return false
  }
}
