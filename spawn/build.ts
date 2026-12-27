// Bundle the game's own components for Spawn. No browser or framework runtime is shipped.
import { resolve, basename } from 'node:path'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { art, fonts } from './art.mjs'
import postcss from 'postcss'
const root = resolve('spawn')
const output = resolve('dist/spawn')
const css = new Map<string, string>()
const read = (path: string) => readFileSync(path, 'utf8')
function styles(path: string) {
  const ns = basename(path).split('.')[0] + '_'
  const names: Record<string, string> = {}
  const tree = postcss.parse(read(path))
  tree.walkRules((rule) => {
    rule.selector = rule.selector.replace(/\.([a-zA-Z_][\w-]*)/g, (_, key) => {
      names[key] ??= ns + key
      return '.' + ns + key
    })
    rule.walkDecls('composes', (decl) => {
      const key = rule.selector.slice(ns.length + 1)
      const [classes, other] = decl.value.split(/\s+from\s+/)
      names[key] +=
        ' ' +
        classes
          .split(/\s+/)
          .map((c) => (other ? 'common_' : ns) + c)
          .join(' ')
      decl.remove()
    })
  })
  tree.walkComments((c) => {
    c.remove()
  })
  css.set(ns, tree.toString())
  return names
}
styles('src/styles/common.module.css')
const result = await Bun.build({
  entrypoints: [root + '/table.tsx'],
  target: 'browser',
  format: 'esm',
  minify: { whitespace: false, identifiers: false, syntax: true },
  define: { 'import.meta.env.DEV': 'false' },
  plugins: [
    {
      name: 'spawn',
      setup(b) {
        b.onLoad({ filter: /\/src\/.*\.tsx?$/ }, ({ path }) => {
          const text = read(path)
          if (!/\b(window|document)\./.test(text)) return
          return {
            contents:
              'import {platform as window, platform as document} from ' +
              JSON.stringify(root + '/view.ts') +
              ';\n' +
              text,
            loader: path.endsWith('tsx') ? 'tsx' : 'ts',
          }
        })
        b.onResolve(
          { filter: /^(react|react-dom|react\/jsx(-dev)?-runtime)$/ },
          () => ({ path: root + '/view.ts' }),
        )
        b.onResolve({ filter: /\/canvas\/BoardCanvas$/ }, () => ({
          path: root + '/board.tsx',
        }))
        b.onResolve({ filter: /^\.\/ai$/ }, () => ({ path: root + '/bots.ts' }))
        b.onLoad({ filter: /\.module\.css$/ }, ({ path }) => ({
          contents: 'export default ' + JSON.stringify(styles(path)),
          loader: 'js',
        }))
      },
    },
  ],
})
if (!result.success) throw new AggregateError(result.logs, 'Spawn build failed')
const vars =
  read('src/styles/theme.css')
    .match(/--[\w-]+\s*:[^;]+;/g)
    ?.join('') || ''
const assets = Object.fromEntries(
  art.map(({ key, asset }) => [key, 'cdn/' + asset]),
)
// Spawn loads a CDN font as a family by its asset name. Each weight
// has its own file, so a CSS weight alone cannot select the bold cut.
const fontVars = fonts
  .map(
    ({ variable, asset }) =>
      '--font-' + variable + ':"cdn/' + asset + '", Georgia, serif;',
  )
  .join('')
const sheet =
  vars +
  'color:#2d1b00;font-family:var(--font-body); & * {color:inherit;} .button {display:flex;align-items:center;justify-content:center;text-align:center;} ' +
  fontVars +
  [...css.entries()]
    .sort(([a], [b]) =>
      a === 'common_' ? -1 : b === 'common_' ? 1 : a.localeCompare(b),
    )
    .map(([, text]) => text)
    .join('\n') +
  read('spawn/layout.css')
mkdirSync(output, { recursive: true })
writeFileSync(
  output + '/table.js',
  'const lwSheet=' +
    JSON.stringify(sheet) +
    ',lwArt=' +
    JSON.stringify(assets) +
    ';\n' +
    (await result.outputs[0].text()),
)
for (const name of ['world.yml', 'world.config.yaml', 'save.js', 'save.yml'])
  writeFileSync(output + '/' + name, read('spawn/' + name))
