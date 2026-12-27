import App from '../src/App'
import { render, storage, tick, handlers } from './view'
import type { Panel } from './view'
declare const lwSheet: string
type Box = { children: Box[]; press: { pressed: boolean } }
type RecordBook = { player: unknown; save: { data: number[] } }
declare const me: unknown,
  having: (property: string) => Iterable<RecordBook>,
  spawn: (x: Panel) => Box,
  destroy: (t: Box) => void
let root: Box,
  ready = false
const buttons = new Map<Box, () => void>()
function bind(box: Box, node: Panel) {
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
      if (root) destroy(root)
      root = spawn(next)
      bind(root, next)
    }
    const snapshot = storage()
    if (snapshot) t.save.data = snapshot
    break
  }
}
