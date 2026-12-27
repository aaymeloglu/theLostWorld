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
click(/^Use Roll$/i)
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
assert.ok(moves.length)
press(moves[0])
assert.equal(read().turnPhase, 'resolveTrackAction')
assert.equal(read().players[0].name, 'Ned')
click(/^Continue$/)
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
  click(/^Use Roll$/)
  press(buttons().find((n) => n.class?.includes('trackSquare reachable')))
  click(/^Continue$/)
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
