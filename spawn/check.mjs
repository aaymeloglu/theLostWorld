import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const player = {},
  save = { data: [] }
let tree
Object.assign(globalThis, {
  me: player,
  having: (key) => (key === 'save' ? [{ player, save }] : []),
  spawn: (spec) => (tree = spec),
  destroy: (old) => assert.equal(old, tree),
})
const url = pathToFileURL(resolve('dist/spawn/table.js')).href
let { step } = await import(url)
const all = (n = tree) => [n, ...(n.children || []).flatMap(all)]
const label = (n) =>
  all(n)
    .map((x) => x.text || '')
    .join(' ')
    .trim()
const buttons = () => all().filter((x) => x.press)
function press(button) {
  assert.ok(button)
  button.press.pressed = true
  step(1 / 60)
  button.press.pressed = false
  step(1 / 60)
}
function click(re) {
  const btn = buttons().find((x) => re.test(label(x)))
  assert.ok(
    btn,
    'Missing ' + re + ' among ' + buttons().map(label).slice(0, 15),
  )
  press(btn)
}
step(1 / 60)
click(/^How to Play$/i)
assert.ok(all().find((n) => n.class?.includes('RulesGuide_dialog')))
assert.ok(all().some((n) => n.text?.includes('(VP). You earn points')))
assert.ok(all().some((n) => n.text?.includes('Choose Have Adventure before you roll.')))
click(/victory & escape/i)
assert.ok(all().some((n) => n.class === 'tr' && /Geyser.*Tarpaulin.*Card 23/.test(label(n))))
click(/movement track/i)
assert.match(label(tree), /Find a Path/)
press(buttons().find((n) => n.class?.includes('RulesGuide_closeButton')))
click(/new game/i)
click(/^1$/)
click(/^Explorer 1$/)
for (const key of ['Clear', 'N', 'E', 'D', 'Done'])
  click(new RegExp('^' + key + '$'))
assert.ok(buttons().some((b) => label(b) === 'Ned'))
click(/start expedition/i)
for (let i = 0; i < 8; i++) {
  const rows = all().filter((x) => x.class?.includes('ToolSelection_toolRow'))
  press(all(rows[i]).find((n) => n.press && n.text === '1'))
}
const rand = Math.random
Math.random = () => 0
click(/confirm|begin/i)
assert.equal(
  buttons().filter((n) => n.style.includes('clip-path:polygon')).length,
  60,
)
const stars = () =>
  all()
    .filter((n) => n.class?.includes('chartLetter'))
    .map(label)
    .sort()
assert.deepEqual(stars(), ['C', 'F', 'I', 'K'])
const track = buttons().filter((n) => n.class?.includes('trackSquare'))
assert.equal(track.length, 36)
assert.equal(
  all().filter((n) => n.class?.includes('allowanceNumber')).length,
  36,
)
assert.equal(all().filter((n) => n.class?.includes('exitMarker')).length, 3)
assert.equal(
  new Set(track.map((b) => b.style.match(/background:(#[a-f0-9]+)/)?.[1])).size,
  7,
)
assert.ok(track.some((b) => label(b).includes('FIND A TOOL')))
assert.ok(track.some((b) => label(b).includes('EXPERIENCE')))
assert.ok(
  all().some((n) => n.class?.includes('allowanceNumber') && n.text === '0'),
)
assert.equal(new Set(tree.style.match(/cdn\/value\.[a-f0-9]+\.ttf/g)).size, 6)
assert.equal(
  buttons().filter((n) => n.class?.includes('boardHex') && label(n) === '?')
    .length,
  0,
)
click(/^Roll Dice$/i)
assert.ok(!buttons().some((b) => label(b) === 'Use Roll'))
const read = () =>
  JSON.parse(
    JSON.parse(save.data.map((c) => String.fromCharCode(c)).join(''))[
      'lost-world-autosave'
    ],
  ).state
assert.equal(read().turnPhase, 'moveOnTrack')
const moves = buttons().filter((n) =>
  n.class?.includes('trackSquare reachable'),
)
assert.equal(moves.length, 1)
step(0.5)
assert.equal(read().turnPhase, 'resolveTrackAction')
assert.equal(read().players[0].name, 'Ned')
step(0.5)
assert.equal(read().turnPhase, 'moveOnPlateau')
const hex = buttons().find((n) => n.class?.includes('boardHex reachable'))
assert.ok(hex)
press(hex)
assert.equal(read().turnPhase, 'endTurn')
click(/^End Turn$/)
assert.equal(read().turnPhase, 'rollDice')
Math.random = rand
click(/^Save Game$/)
click(/^Save$/)
const saved = JSON.parse(save.data.map((c) => String.fromCharCode(c)).join(''))
assert.ok(saved['lost-world-save-1'])
const completed = read()
const fresh = await import(url + '?reload')
step = fresh.step
step(1 / 60)
assert.ok(buttons().some((n) => label(n) === 'Continue'))
click(/^Continue$/)
assert.equal(read().turnNumber, completed.turnNumber)
assert.ok(buttons().some((n) => label(n) === 'Roll Dice'))
assert.ok(label(tree).includes('Ned'))
console.log('Solo turn, manual save, autosave and reload passed')

// Resume a board with every landmark and hazard face up.
const autosave = JSON.parse(saved['lost-world-autosave'])
const { revealedHexes, unexploredTileAssignments } = autosave.state
for (const [id, tile] of Object.entries(unexploredTileAssignments)) {
  if (!/^(landmark|hazard)-/.test(tile)) continue
  revealedHexes[id] = tile
  delete unexploredTileAssignments[id]
}
autosave.state.players[0].pawnHexId = 'rockyTract'
autosave.state.players[0].pawnInCamp = false
saved['lost-world-autosave'] = JSON.stringify(autosave)
save.data = Array.from(JSON.stringify(saved), (c) => c.charCodeAt(0))
;({ step } = await import(url + '?stars'))
step(1 / 60)
click(/^Continue$/)
assert.deepEqual(stars(), Array.from('ABCDEFGHIJKLMNO'))
click(/^View full chart$/)
const chart=tree.children.find(n=>n.class?.includes('AdventureChartModal_overlay'))
assert.ok(chart, 'Chart must escape the adventure panel')
const grid=all(chart).find(n=>n.class?.includes('AdventureChartModal_scrollGrid'))
assert.ok(grid.scroll)
assert.equal(grid.children.length,16)
assert.match(label(grid), /Exit without Pick/)
assert.match(label(grid), /Battle Phorusrhacos/)
assert.match(label(grid.children[15]), /Battle Tyrannosaurus/)
click(/^×$/)
assert.ok(buttons().some(n=>label(n)==='Have Adventure'))
console.log('Adventure stars and full chart passed')
for (const mode of ['hotseat', 'bot']) {
  save.data = []
  ;({ step } = await import(url + '?' + mode))
  step(1 / 60)
  click(/^New Game$/)
  if (mode === 'hotseat') click(/^AI$/)
  click(/^Start Expedition$/)
  Math.random = () => 0
  for (let j = 0; j < (mode === 'hotseat' ? 2 : 1); j++) {
    for (let i = 0; i < 4; i++) {
      const row = all().filter((x) =>
        x.class?.includes('ToolSelection_toolRow'),
      )[i]
      press(all(row).find((n) => n.press && n.text === '2'))
    }
    click(/^Confirm$/)
  }
  click(/^Roll Dice$/)
  step(0.5)
  step(0.5)
  assert.equal(read().turnPhase, 'moveOnPlateau')
  press(buttons().find((n) => n.class?.includes('boardHex reachable')))
  click(/^End Turn$/)
  assert.equal(read().currentPlayerIndex, 1)
  assert.equal(read().players[1].isAI, mode === 'bot')
  if (mode === 'bot') {
    for (let i = 0; i < 24 && read().currentPlayerIndex === 1; i++) {
      step(0.5)
      await Promise.resolve()
    }
    assert.equal(read().currentPlayerIndex, 0)
  }
  Math.random = rand
  console.log(mode, 'handoff passed')
}
