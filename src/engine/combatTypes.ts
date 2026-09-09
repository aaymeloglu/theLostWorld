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

export type ExpeditionCombatLootChoice =
  | { type: 'experienceCard'; itemId: string }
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
  } | null
}
