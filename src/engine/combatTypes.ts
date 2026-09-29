/** Serializable combat contracts shared by state, engine, UI, and AI layers. */

export type WeaponChoice =
  | { type: 'rifle'; rifleIndex: number }
  | { type: 'gasBomb' }
  | { type: 'ally'; allyIndex: number }
  | { type: 'craftedBow' }

export interface ExperienceSpecialIntent {
  cardId: string
  rerollDieIndex?: number
}

export interface ExperienceSpecialPlay extends ExperienceSpecialIntent {
  replacementRoll?: number
}

/** What a caught expedition abandons on the Chase Track (§9.2). */
export type ChaseDropChoice =
  | { kind: 'tool'; toolIndex: number }
  | { kind: 'experience'; cardId: string }

export type ExpeditionCombatLootChoice =
  /** Drawn unseen from the loser's hand (they are held face down). */
  | { type: 'experienceCard' }
  | { type: 'nonWeaponTool'; itemId: string }
  | { type: 'escapeEventCard'; itemId: string }

export interface PendingExpeditionCombat {
  attackerIndex: number
  defenderIndex: number
  subPhase: 'attackerWeapons' | 'defenderWeapons' | 'loot' | 'result'
  attackerWeapons: WeaponChoice[]
  result: {
    outcome: 'attackerWins' | 'defenderWins' | 'draw'
    attackerStrength: number
    defenderStrength: number
    winnerIndex: number | null
    loserIndex: number | null
    /** Crevices Offer Refuge (evt_25): the defender avoided the attack. */
    avoided?: boolean
  } | null
}
