import { useState } from 'react'
import { HEX_MAP, getUnexploredSiteHexIds } from '../engine/hexMap'
import { getTileById } from '../engine/tiles'
import type { GameState } from '../engine/gameState'
import styles from './SitePicker.module.css'

// Number by the original site order, so exploring one never renumbers the rest.
const siteIds = getUnexploredSiteHexIds()
const landmarks: Record<string, string> = {
  centralLake: 'Lake', pinnacle: 'Peak', rockyTract: 'Rock',
  wateringPlace: 'Pool', marsh: 'Marsh', camp: 'Camp', indianCaves: 'Caves',
}
const cells = Object.values(HEX_MAP).map(({ id, coord: { q, r } }) => ({
  id,
  number: siteIds.indexOf(id) + 1,
  style: { left: (q + r / 2 + 4.5) * 10 + '%', top: (r + 3) * 100 / 7 + '%' },
}))

interface SitePickerProps {
  state: GameState
  onReveal: (ids: string[]) => void
  onDone: (ids: string[]) => void
}

export function SitePicker({ state, onReveal, onDone }: SitePickerProps) {
  const saved = state.pendingDecision
  const [chosen, setChosen] = useState<string[]>(saved?.kind === 'sites' ? saved.hexIds : [])
  const [revealed, setRevealed] = useState(saved?.kind === 'sites')
  return (
    <section className={styles.panel}>
      <h2 className={styles.title}>Tallest Tree on the Plateau</h2>
      <p>{revealed ? 'Keep these discoveries private.' : 'Choose up to five sites. Once you look, your choice is final.'}</p>
      <div className={styles.map}>
        {cells.map(({ id, number, style }) => {
          const active = chosen.includes(id)
          if (!state.unexploredTileAssignments[id] || (revealed && !active)) {
            return <span key={id} className={styles.land} style={style}>{landmarks[id]}</span>
          }
          return (
            <button key={id} style={style} aria-label={`Site ${number}`} aria-pressed={active}
              disabled={revealed || (!active && chosen.length === 5)}
              className={active ? styles.selected : styles.site}
              onClick={() => setChosen(active ? chosen.filter(x => x !== id) : [...chosen, id])}>
              {number}
            </button>
          )
        })}
      </div>
      {revealed && chosen.map(id => (
        <p key={id}>{`Site ${siteIds.indexOf(id) + 1} · ${getTileById(state.unexploredTileAssignments[id]).name}`}</p>
      ))}
      <button className={styles.confirm} onClick={() => {
        if (revealed || !chosen.length) return onDone(chosen)
        onReveal(chosen)
        setRevealed(true)
      }}>
        {revealed ? 'Done' : !chosen.length ? 'Look at none' : `Look at ${chosen.length} ${chosen.length === 1 ? 'site' : 'sites'}`}
      </button>
    </section>
  )
}
