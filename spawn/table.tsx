import App from '../src/App'
import { render, storage, tick, handlers } from './view'
import type { Panel } from './view'
declare const lwSheet: string
type Scroll = { y: number; end: number }
type Box = { children: Box[]; press: { pressed: boolean }; scroll?: Scroll }
type RecordBook = { player: unknown; save: { data: number[] } }
declare const me: unknown,
  having: (property: string) => Iterable<RecordBook>,
  spawn: (x: Panel) => Box,
  destroy: (t: Box) => void
let root: Box,
  ready = false
// Spawn lays boxes out after step. Wait for the new scroll extent, and
// leave the reader in place if they scrolled back to an earlier turn.
let journal: Scroll | undefined
let followJournal = true
let lastEnd = 0
const buttons = new Map<Box, () => void>()
function bind(box: Box, node: Panel) {
  if (node.class?.includes('GameLog_scrollArea')) journal = box.scroll
  const handler = handlers.get(node)
  if (handler) buttons.set(box, handler)
  node.children?.forEach((child, i) => bind(box.children[i], child))
}
export function step(dt: number) {
  for (const t of having('save')) {
    if (t.player !== me) continue
    if (!ready) {
      storage(t.save.data)
      ready = true
    }
    if (journal && journal.end > 0) {
      if (lastEnd === journal.end) followJournal = journal.y >= journal.end - 2
      if (followJournal) journal.y = journal.end
      lastEnd = journal.end
    }
    for (const [box, run] of buttons)
      if (box.press.pressed) {
        run()
        break
      }
    tick(dt)
    const children = render(<App />)
    if (children) {
      const next: Panel = {
        style: 'position:absolute;inset:0;overflow:auto;' + lwSheet,
        children,
      }
      buttons.clear()
      journal = undefined
      lastEnd = 0
      if (root) destroy(root)
      root = spawn(next)
      bind(root, next)
      if (!journal) followJournal = true
    }
    const snapshot = storage()
    if (snapshot) t.save.data = snapshot
    break
  }
}
