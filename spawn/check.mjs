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
click(/^Back$/)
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
let hotseat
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
  assert.equal(read().turnPhase, 'rollDice', 'Save immediately after setup')
  if (mode === 'hotseat') hotseat = read()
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

// Reopen the compiled table with only the persisted bytes from the previous one.
let reloadNumber = 0
async function resume(state) {
  if (state) {
    const auto = JSON.stringify({ version: autosave.version, state })
    save.data = Array.from(JSON.stringify({ 'lost-world-autosave': auto }), c => c.charCodeAt(0))
  }
  ;({ step } = await import(url + '?resume' + ++reloadNumber))
  step(1 / 60)
  click(/^Continue$/)
}
const hasButton = (text) => buttons().some(b => label(b) === text)
const reachable = () => buttons().filter(b => b.class?.includes('boardHex reachable'))
const hand = () => all().filter(n => n.class?.includes('CardInventoryPopover_cardName'))
const banner = () => all().find(n => n.class?.includes('GameView_revealTitle'))
const deal = (state, i, id) => {
  state.players[i].experienceCards = [id]
  state.experienceDeck = state.experienceDeck.filter(x => x !== id)
}
const handoff = structuredClone(hotseat)
deal(handoff, 0, 'exp_01')
deal(handoff, 1, 'exp_03')
handoff.turnPhase = 'endTurn'
await resume(handoff)
click(/^Exp: /)
assert.equal(hand().length, 1)
// The side panel scrolls the open hand. A second scroll box would hide its end.
assert.ok(!all().some(n => n.class?.includes('CardInventoryPopover') && n.scroll))
click(/^End Turn$/)
assert.equal(hand().length, 0)
click(/^Exp: /)
assert.equal(hand().length, 1)
const field = structuredClone(hotseat)
field.turnPhase = 'resolveTrackAction'
field.currentDiceRoll = [2, 3]
Object.assign(field.players[0], { pawnHexId: 'pinnacle', pawnInCamp: false, movementTrackPosition: 15 })
await resume(field)
click(/draw experience card/i)
assert.ok(banner())
press(reachable().find(n => label(n).includes('Pinnacle')))
click(/^End Turn$/)
assert.ok(!banner())
console.log('Private cards and draw banners clear at handoff')

const river = structuredClone(hotseat)
deal(river, 0, 'exp_02')
await resume(river)
Math.random = () => 0.01
click(/^Roll Dice$/)
assert.deepEqual(read().pendingDecision, { kind: 'movement', dice: [1, 1] })
click(/^Save Game$/)
click(/^Save$/)
;({ step } = await import(url + '?slot'))
step(1 / 60)
click(/^Load Game$/)
click(/^Load$/)
Math.random = () => 0.99
assert.ok(!hasButton('Roll Dice'))
click(/^Use Roll$/)
assert.deepEqual(read().currentDiceRoll, [1, 1])
assert.ok(!read().pendingDecision)
Math.random = rand
field.players[0].movementTrackPosition = 5
await resume(field)
press(reachable()[0])
const peek = read().pendingDecision
assert.equal(peek.kind, 'tree')
click(/^Menu$/)
click(/^Continue$/)
assert.equal(reachable().length, 1)
assert.deepEqual(read().pendingDecision, peek)
click(/^Done Peeking$/)
assert.ok(!read().pendingDecision)
console.log('Manual load and Menu / Continue keep committed dice and tree peeks')

field.turnPhase = 'resolveEvent'
field.pendingEventResolution = { kind: 'peekUnexploredSites', cardId: 'evt_31', playerIndex: 0, count: 5 }
await resume(field)
for (let i = 1; i <= 5; i++) click(new RegExp('^' + i + '$'))
click(/^Look at 5 sites$/)
assert.equal(read().pendingDecision.hexIds.length, 5)
await resume()
assert.doesNotMatch(label(tree), /hex_-/)
assert.match(label(tree), /Site 5 · /)
click(/^Done$/)
assert.ok(!read().pendingDecision)
const lost = structuredClone(autosave.state)
lost.turnPhase = 'resolveEvent'
lost.players[0].pawnHexId = 'pinnacle'
for (let directionDie = 1; directionDie <= 6; directionDie++) {
  lost.pendingEventResolution = {
    kind: 'forcedExpeditionMovement', cardId: 'evt_30', playerIndex: 0,
    chooserIndex: 0, distance: 1, directionDie,
  }
  await resume(lost)
  assert.equal(reachable().length, 1)
  click(/^Move to highlighted hex$/)
  assert.notEqual(read().pendingEventResolution?.cardId, 'evt_30')
}
console.log('Tallest Tree and all six Lost! directions passed')

const battle = structuredClone(field)
battle.pendingEventResolution = null
battle.turnPhase = 'combat'
battle.pendingCreatureAttack = { creatureId: 'stegosaurus', playerIndex: 0 }
battle.combatSubPhase = 'weaponSelect'
battle.combatCreatureDieRoll = 6
battle.players[0].tools[0] = "rifle"
battle.players[0].rifleAmmo = [5]
await resume(battle)
click(/^Rifle /)
click(/^Roll 2 Dice$/)
assert.equal(read().pendingDecision.kind, 'battle')
await resume()
assert.ok(!hasButton('Roll 2 Dice'))
click(/^Resolve Battle$/)
assert.ok(!read().pendingDecision)

const duel = structuredClone(handoff)
duel.turnPhase = 'combat'
for (const p of duel.players) Object.assign(p, { pawnHexId: 'pinnacle', pawnInCamp: false })
duel.pendingExpeditionCombat = {
  attackerIndex: 0, defenderIndex: 1, subPhase: 'attackerWeapons', attackerWeapons: [], result: null,
}
await resume(duel)
click(/^Exp: /)
assert.equal(hand().length, 1)
click(/^Fight Bare-Handed$/)
assert.equal(hand().length, 0)
click(/^Roll Battle Dice$/)
assert.equal(read().pendingDecision.kind, 'duel')
await resume()
assert.ok(!hasButton('Roll Battle Dice'))
click(/^Resolve Battle$/)
assert.ok(!read().pendingDecision)

const chase = structuredClone(hotseat)
chase.turnPhase = 'chase'
chase.chaseState = {
  fleeingPlayerId: 0, pursuingCreatureId: 'tyrannosaurus',
  expeditionPosition: 0, creaturePosition: -1,
}
await resume(chase)
click(/^Roll to Flee$/)
assert.equal(read().pendingDecision.kind, 'chase')
await resume()
assert.ok(!hasButton('Roll to Flee'))
click(/^Resolve Chase Roll$/)
assert.ok(!read().pendingDecision)
console.log('Battle, defender handoff and chase reload passed')

// Spawn drops attribute selectors, so a chosen trade item needs its own style.
const trade = structuredClone(hotseat)
trade.turnPhase = 'endTurn'
for (const p of trade.players) Object.assign(p, { pawnHexId: 'pinnacle', pawnInCamp: false })
trade.players[0].tools = ['shovel', 'canoe']
trade.players[1].tools = ['machete']
deal(trade, 1, 'exp_03')
await resume(trade)
click(/^Trade with /)
const highlighted = () =>
  buttons().filter((b) => b.style.includes('background:#285538')).map(label)
assert.deepEqual(highlighted(), [])
click(/^Shovel$/)
click(/^Machete$/)
assert.deepEqual(highlighted(), ['Shovel', 'Machete'])
click(/^Shovel$/)
assert.deepEqual(highlighted(), ['Machete'])
press(buttons().filter((b) => label(b) === '+' && b.class?.includes('TradeDialog_stepButton')).at(-1))
click(/^Propose Trade$/)
assert.ok(read().pendingTrade)
const cards = () => buttons().filter((b) => b.class?.includes('TradeResponsePanel_cardToggle'))
assert.equal(cards().length, 1)
press(cards()[0])
assert.deepEqual(highlighted(), cards().map(label))
click(/^Accept Trade$/)
assert.ok(!read().pendingTrade)
console.log('Trade selections stay visible for both expeditions')

const finished = structuredClone(hotseat)
Object.assign(finished, { gameOver: true, winnerId: 1 })
finished.players[1].victoryPoints = 26
await resume(finished)
const winners = all().filter((n) => n.class === 'tr GameView_winner')
assert.deepEqual(winners.map(label), [finished.players[1].name + ' 26'])
console.log('Final scores mark the winner')
