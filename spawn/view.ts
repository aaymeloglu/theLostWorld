// Minimal JSX host for the existing game components. An instance owns a list
// of hooks and lives only as long as its keyed path in the visible tree.
type Slot = { value?: unknown; deps?: unknown[]; dispose?: () => void }
type Instance = { slots: Slot[]; cursor: number }
const mounted = new Map<string, Instance>()
let current: Instance
let serial = 0,
  dirty = true
let seen = new Set<string>()
const pending: Array<() => void> = []
export const Fragment = Symbol('group')
export const jsx = (type: unknown, props: unknown, key?: string) => ({
  type,
  props,
  key,
})
export const jsxDEV = jsx,
  jsxs = jsx
// A modal must escape its parent's scroll clip. Collect it during traversal
// and render it at the screen root, after the ordinary page controls.
const Portal = Symbol('portal')
const portals: { children: unknown; id: string }[] = []
export const createPortal = (children: unknown) => jsx(Portal, { children })
function slot() {
  const i = current.cursor++
  return (current.slots[i] ??= {} as Slot)
}
export function useState(initial: unknown) {
  const s = slot()
  if (!('value' in s))
    s.value = typeof initial === 'function' ? initial() : initial
  return [
    s.value,
    (change: unknown) => {
      const next = typeof change === 'function' ? change(s.value) : change
      if (!Object.is(next, s.value)) {
        s.value = next
        dirty = true
      }
    },
  ]
}
function changed(s: Slot, deps?: unknown[]) {
  const old = s.deps
  s.deps = deps
  return (
    !old ||
    !deps ||
    deps.length !== old.length ||
    deps.some((v, i) => !Object.is(v, old[i]))
  )
}
export function memoize(fn: () => unknown, deps: unknown[]) {
  const s = slot()
  if (changed(s, deps)) s.value = fn()
  return s.value
}
export const useMemo = memoize
export const useCallback = (fn: unknown, deps: unknown[]) =>
  memoize(() => fn, deps)
export const useRef = (current: unknown) => memoize(() => ({ current }), [])
export const useId = () => memoize(() => 'exp-' + ++serial, [])
export function useEffect(fn: () => undefined | (() => void), deps: unknown[]) {
  const s = slot()
  if (changed(s, deps))
    pending.push(() => {
      s.dispose?.()
      s.dispose = fn()
    })
}
const dialogs = new Set<string>()
let editor: { text: string; commit: (name: string) => void } | undefined
let preview: string | undefined
function overlay() {
  const panelStyle = {
    position: 'absolute',
    inset: '0',
    zIndex: 9900,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#17130dcc',
    color: '#fff',
  }
  if (preview)
    return jsx('div', {
      style: panelStyle,
      onClick: () => {
        preview = undefined
        dirty = true
      },
      children: jsx('img', {
        src: preview,
        style: { width: '85%', height: '92%' },
      }),
    })
  if (!editor) return
  const field = editor
  const keys = [
    ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
    'Space',
    'Delete',
    'Clear',
    'Cancel',
    'Done',
  ]
  return jsx('div', {
    style: panelStyle,
    children: jsx('div', {
      style: {
        width: 'min(520px,95%)',
        padding: '16px',
        background: '#31200f',
        border: '2px solid #ccac66',
      },
      children: [
        jsx('div', {
          style: { textAlign: 'center', fontSize: '24px', padding: '16px' },
          children: field.text + '▏',
        }),
        jsx('div', {
          style: {
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
          },
          children: keys.map((k) =>
            jsx('button', {
              children: k,
              style: {
                margin: '3px',
                minWidth: '34px',
                color: '#201300',
                padding: '9px',
                background: '#f4e4c1',
              },
              onClick: () => {
                if (k === 'Done' || k === 'Cancel') {
                  if (k === 'Done' && field.text.trim())
                    field.commit(field.text.trim())
                  editor = undefined
                } else if (k === 'Delete') field.text = field.text.slice(0, -1)
                else if (k === 'Clear') field.text = ''
                else if (field.text.length < 20)
                  field.text +=
                    k === 'Space'
                      ? ' '
                      : field.text && !field.text.endsWith(' ')
                        ? k.toLowerCase()
                        : k
                dirty = true
              },
            }),
          ),
        }),
      ],
    }),
  })
}
const timers = new Map<number, { fn: () => void; ms: number }>()
let values: Record<string, string> = {}
let modified = false
export function storage(data?: number[]) {
  if (data) {
    values = data.length
      ? JSON.parse(Array.from(data, (c) => String.fromCharCode(c)).join(''))
      : {}
    modified = false
    dirty = true
  }
  if (!modified) return
  const json = JSON.stringify(values)
  modified = false
  return Array.from({ length: json.length }, (_, i) => json.charCodeAt(i))
}
export const platform = {
  localStorage: {
    getItem: (key: string) => values[key] ?? null,
    setItem: (key: string, value: string) => {
      values[key] = value
      modified = true
    },
    removeItem: (key: string) => {
      delete values[key]
      modified = true
    },
  },
  setTimeout(fn: () => void, ms: number) {
    timers.set(++serial, { fn, ms })
    return serial
  },
  clearTimeout(id: number) {
    timers.delete(id)
  },
  addEventListener() {},
  removeEventListener() {},
  body: {},
}
export function tick(dt: number) {
  for (const [id, t] of [...timers])
    if ((t.ms -= dt * 1000) <= 0) {
      timers.delete(id)
      t.fn()
    }
}
export type Panel = {
  style: string
  class?: string
  text?: string
  children?: Panel[]
  press?: Record<string, never>
  scroll?: Record<string, never>
}
const css = (style: unknown) =>
  Object.entries(style || {})
    .map(([name, value]) => {
      const unit =
        typeof value === 'number' &&
        !/^(flex|flexGrow|flexShrink|opacity|lineHeight|fontWeight|zIndex|order)$/.test(
          name,
        )
          ? 'px'
          : ''
      return value == null
        ? ''
        : name.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()) +
            ':' +
            value +
            unit +
            ';'
    })
    .join('')
declare const lwArt: Record<string, string>
function asset(url: string) {
  return lwArt[url] || url
}
// Input is the JSX emitted by Bun. Narrow the untyped element at this boundary.
type ElementProps = {
  children?: unknown
  style?: unknown
  className?: string
  value?: string
  placeholder?: string
  src?: string
  checked?: boolean
  'data-selected'?: boolean
  disabled?: boolean
  type?: string
  ref?: { current: unknown }
  onClick?: (event: unknown) => void
  onChange?: (event: unknown) => void
}
type ElementNode = {
  type: string | symbol | ((props: ElementProps) => unknown)
  props: ElementProps
  key?: unknown
}
function visit(v: unknown, path: string): Panel[] {
  if (v == null || typeof v === 'boolean') return []
  if (typeof v !== 'object')
    return [{ style: 'color:inherit;', text: String(v) }]
  if (Array.isArray(v))
    return v.flatMap((c, i) => visit(c, path + '/' + (c?.key ?? i)))
  const { type, props: p, key } = v as ElementNode
  const id =
    path +
    ':' +
    (typeof type === 'function' ? type.name : String(type)) +
    ':' +
    (key ?? '')
  if (type === Portal) {
    portals.push({ children: p.children, id })
    return []
  }
  if (type === Fragment) return visit(p.children, id)
  if (typeof type === 'function') {
    seen.add(id)
    current = mounted.get(id) ?? { slots: [], cursor: 0 }
    current.cursor = 0
    mounted.set(id, current)
    return visit(type(p), id)
  }
  if (type === 'dialog') {
    p.ref!.current = {
      showModal() {
        dialogs.add(id)
        dirty = true
      },
      close() {
        dialogs.delete(id)
        dirty = true
      },
    }
    if (!dialogs.has(id)) return []
  }
  let style = css(p.style).replace(
    /url\((\/assets\/[^)]+)\)/g,
    (_, url) => 'url(' + asset(url) + ')',
  )
  let children = p.children,
    click = p.onClick
  if (type === 'img' && p.className?.includes('CardArtThumbnail_thumbnail'))
    click = () => {
      preview = p.src
      dirty = true
    }
  if (type === 'img')
    style +=
      'background:url(' + asset(p.src || '') + ') center/contain no-repeat;'
  if (type === 'dialog')
    style +=
      'display:flex;flex-direction:column;position:absolute;inset:4%;z-index:500;background:#faedd0;overflow:auto;'
  if (p.className === 'GameView_currentPlayer')
    style +=
      'color:#f4e4c1;border-bottom:3px solid ' +
      (p.style as { color: string }).color +
      ';'
  if (type === 'button') style += 'cursor:pointer;'
  if (type === 'select') {
    const opts = ([p.children].flat(Infinity) as ElementNode[]).filter(
      (v) => v?.type === 'option',
    )
    const i = opts.findIndex((o) => String(o.props.value) === String(p.value))
    children = [opts[i]?.props.children || p.value, ' ▾']
    click = () =>
      p.onChange?.({
        target: { value: opts[(i + 1) % opts.length].props.value },
      })
  }
  if (type === 'input') {
    if (p.type === 'checkbox') {
      children = p.checked ? '☑' : '☐'
      click = () => p.onChange?.({ target: { checked: !p.checked } })
    } else {
      children = p.value || p.placeholder
      click = () => {
        editor = {
          text: p.value || '',
          commit: (value) => p.onChange?.({ target: { value } }),
        }
        dirty = true
      }
    }
  }
  if (p['data-selected']) style += 'background:#285538;color:#fff;border-color:#183322;'
  if (p.disabled) {
    style += 'opacity:0.48;'
    click = undefined
  }
  const out: Panel = {
    style,
    class: [type, p.className].filter(Boolean).join(' '),
  }
  if (click) {
    const activate = click
    out.press = {}
    handlers.set(out, () =>
      activate({ preventDefault() {}, stopPropagation() {} }),
    )
  }
  if (
    /(mainArea|revealBanner|ActionPanel_container|ExpeditionCombatPanel_container|scroll|slotsContainer|list|inventory|sidebar|journal|dialog|column|panel|content|menu_container|setup_container|selection_container)/i.test(
      out.class!,
    )
  )
    out.scroll = {}
  const parts = [children]
    .flat(Infinity)
    .filter((x) => x != null && typeof x !== 'boolean')
  // Spawn lays out sibling boxes vertically. Keep mixed prose in a single
  // text box, without swallowing controls or separately styled elements.
  if (parts.length > 1) {
    for (const [i, part] of parts.entries()) {
      if (typeof part !== 'object') continue
      const { type, props } = part as ElementNode
      if (
        (type === 'strong' || type === 'em') &&
        Object.keys(props).length === 1 &&
        typeof props.children === 'string'
      ) parts[i] = props.children
    }
  }
  if (parts.every((c) => typeof c !== 'object')) {
    if (parts.length) out.text = parts.join('')
  } else out.children = visit(children, id)
  return [out]
}
export const handlers = new Map<Panel, () => void>()
export function render(node: unknown) {
  if (!dirty) return
  dirty = false
  handlers.clear()
  seen = new Set()
  portals.length = 0
  const tree = visit(node, 'root')
  for (const portal of portals) {
    handlers.clear()
    tree.push(...visit(portal.children, portal.id))
  }
  const top = overlay()
  if (top) {
    handlers.clear()
    tree.push(...visit(top, 'overlay'))
  }
  for (const [id, i] of mounted)
    if (!seen.has(id)) {
      mounted.delete(id)
      for (const s of i.slots) s.dispose?.()
    }
  for (const fn of pending.splice(0)) fn()
  return tree
}
