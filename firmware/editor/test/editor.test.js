import test from 'node:test'
import assert from 'node:assert/strict'
import { decode, encode, parseThr, simplify } from '../../web/src/convert.js'
import { REACH, walk } from '../../web/src/geometry.js'
import { textLines } from '../src/font.js'
import { crowded } from '../src/links.js'
import * as M from '../src/model.js'
import { approachLine } from '../src/sand.js'
import { autoThreshold, traceImage } from '../src/trace.js'

const trail = points => { const out = []; walk(points, (x, y) => out.push([x, y]), .2); return out }
const near = (p, line) => Math.min(...line.map(q => Math.hypot(p[0] - q[0], p[1] - q[1]))) * REACH   // mm

test('every shape survives the way through .thr into the table', () => {
  for (const kind of Object.keys(M.SHAPES)) {
    const { line } = M.route([{ ...M.shape(kind), ...(!M.SHAPES[kind].pattern && { x: .2, y: -.1 }), rot: .4 }])
    const thr = M.toThr(M.toPattern(line))
    const table = trail(decode(encode(simplify(parseThr(thr)))))
    for (let i = 0; i < line.length; i += 7) assert.ok(near(line[i], table) < .4, `${kind} ${near(line[i], table)} mm`)
  }
})

test('copies and mirror repeat an object around the centre', () => {
  const o = { ...M.shape('star'), x: .5, sx: .1, sy: .1, copies: 4, mirror: true }
  assert.equal(M.worldStrokes(o).length, 8)
  const centres = M.worldStrokes(o).map(s => M.bounds([s.points])).map(b => Math.hypot(b.cx, b.cy))
  assert.ok(Math.max(...centres) - Math.min(...centres) < .02)
})

test('the route follows the list order and joins at the nearest point', () => {
  const a = M.fromStrokes('a', [[[-.5, 0], [-.2, 0]]]), b = M.fromStrokes('b', [[[.5, 0], [-.1, 0]]])
  const { line, links } = M.route([a, b])
  assert.equal(line.length, 4)
  assert.ok(Math.abs(line[2][0] + .1) < 1e-9)                 // b is turned round
  assert.equal(links.length, 1)
  assert.deepEqual(M.shortest([b, a]).map(o => o.name), ['b', 'a'])
})

test('a saved design opens again, and damaged ones are refused', () => {
  const objects = [M.shape('flower'), M.textObject('Hi'), M.fromStrokes('x', [[[0, 0], [.1, .2]]])]
  const options = { hide: false, start: 'edge', end: 'centre' }
  assert.deepEqual(M.loadProject(M.saveProject(objects, options)), { objects, options })
  const old = objects.map(({ nest, inner, twist, ...o }) => o)                 // saved before these existed
  assert.deepEqual(M.loadProject(JSON.stringify({ app: 'sandroid-editor', version: 1, objects: old })), { objects, options: M.DEFAULTS })
  for (const bad of ['', '{}', '{"app":"sandroid-editor","objects":[{}]}']) assert.throws(() => M.loadProject(bad))
})

test('a picture becomes lines', () => {
  const w = 60, h = 60, grey = new Uint8Array(w * h).fill(240)
  for (let y = 20; y < 40; y++) for (let x = 10; x < 50; x++) grey[y * w + x] = 10
  const threshold = autoThreshold(grey)
  assert.ok(threshold > 10 && threshold <= 240)
  const border = traceImage(grey, w, h, { threshold })
  assert.equal(border.length, 1)
  const b = M.bounds(border)
  assert.ok(Math.abs(b.hw - 20) < 1.5 && Math.abs(b.hh - 10) < 1.5)

  grey.fill(240)
  for (let y = 28; y < 33; y++) for (let x = 5; x < 55; x++) grey[y * w + x] = 10
  const single = traceImage(grey, w, h, { threshold, single: true })
  assert.equal(single.length, 1)
  assert.ok(M.bounds(single).hw > 20 && M.bounds(single).hh < 2)
})

test('fill makes an object reach the wanted radius', () => {
  const o = M.fill(M.fromStrokes('x', [[[100, 200], [300, 250]], [[120, 210], [130, 400]]]), .85)
  const far = Math.max(...M.worldStrokes(o).flatMap(s => s.points.map(p => Math.hypot(...p))))
  assert.ok(Math.abs(far - .85) < 1e-9 && o.x === 0 && o.y === 0)
})

test('patterns stay on the table and are one line', () => {
  for (const [kind, s] of Object.entries(M.SHAPES)) {
    if (!s.pattern) continue
    for (const pick of [v => v[0], v => v[1], v => v[2]]) {
      const line = s.make(Object.fromEntries(Object.entries(s.params).map(([k, v]) => [k, pick(v)])))
      assert.ok(line.length > 5 && line.every(p => p.every(Number.isFinite)), kind)
      assert.ok(Math.max(...line.map(p => Math.hypot(...p))) < 1.45, kind)
    }
  }
})

test('the line starts and ends where it should', () => {
  const heart = { ...M.shape('heart'), x: .3 }
  const ends = o => { const { line } = M.route([heart], o); return [line[0], line.at(-1)].map(p => Math.hypot(...p)) }
  assert.deepEqual(ends({ start: 'centre', end: 'centre' }), [0, 0])
  for (const r of ends({ start: 'edge', end: 'edge', hide: true })) assert.ok(Math.abs(r - 1) < 1e-9)
  for (const r of ends({ start: 'auto', end: 'auto' })) assert.ok(r < 1e-9 || Math.abs(r - 1) < 1e-9)
})

test('hidden links use lines that are there anyway, and all lines are still drawn', () => {
  const objects = [M.fromStrokes('ring', [M.SHAPES.circle.make().map(([x, y]) => [x * .8, y * .8])]),
    M.fromStrokes('a', [[[0, .75], [0, .5]]]), M.fromStrokes('b', [[[0, -.75], [0, -.5]]])]
  const plain = M.route(objects), hidden = M.route(objects, { hide: true })
  const visible = links => {
    let sum = 0
    for (const l of links) for (let i = 1; i < l.length; i++) {
      const m = [(l[i][0] + l[i - 1][0]) / 2, (l[i][1] + l[i - 1][1]) / 2]
      const over = Math.abs(Math.hypot(...m) - .8) < .01 || (Math.abs(m[0]) < .001 && Math.abs(m[1]) > .5 && Math.abs(m[1]) < .75)
      if (!over) sum += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])
    }
    return sum
  }
  assert.ok(visible(hidden.links) < visible(plain.links) * .3, `${visible(hidden.links)} of ${visible(plain.links)}`)
  for (const o of objects) for (const { points } of M.worldStrokes(o)) for (const p of points) assert.ok(near(p, hidden.line) < 1e-6)
})

test('hiding links stays fast with many lines', () => {
  const strokes = Array.from({ length: 700 }, (_, i) => {
    const x = Math.sin(i * 12.9898) * .7, y = Math.sin(i * 78.233) * .7
    return [[x, y], [x + .02, y + .02], [x + .03, y]]
  })
  const before = performance.now()
  M.route([M.fromStrokes('x', strokes)], M.DEFAULTS)
  assert.ok(performance.now() - before < 3000)
})

test('crowded lines are found, crossings and wide spacing are not', () => {
  const spiral = turns => M.route([{ ...M.shape('spiral'), sx: 1, sy: 1, strokes: [M.SHAPES.spiral.make({ turns })] }]).line
  const groove = 4 / REACH
  assert.ok(crowded(spiral(40), groove).share > .8)
  assert.ok(crowded(spiral(10), groove).share < .02)
  assert.ok(crowded([[-.8, 0], [.8, 0], [.8, .8], [0, .8], [0, -.8]], groove).share < .02)
})

test('shrinking copies: the last one has the wanted size and turn', () => {
  const o = { ...M.shape('square'), nest: 5, inner: .2, twist: 10 }
  const all = M.worldStrokes(o)
  assert.equal(all.length, 5)
  const r = Math.hypot(...all[4].points[0])
  assert.ok(Math.abs(r - Math.SQRT2 * .5 * .2) < 1e-9)
})

test('text: letters, accents, unknown characters and size', () => {
  for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzßäöüÄÖÜéèñç0123456789.,!?\'"-+:/&()♥')
    assert.ok(textLines(c).lines.length && !textLines(c).missing.length, c)
  assert.deepEqual(textLines('a漢').missing, ['漢'])
  for (const t of ['A', 'Hello', 'A rather long line of text for a table'])
    assert.ok(Math.max(...M.worldStrokes(M.textObject(t)).flatMap(s => s.points.map(p => Math.hypot(...p)))) <= .93)
  assert.ok(M.worldStrokes(M.retext(M.textObject('Hi'), '')).length)
})

test('the way to the start ends at the first point, and follows the edge to a start on the edge', () => {
  for (const p of [[0, 0], [1, .3], [-4, .8], [30, 1]]) {
    const way = approachLine([p]), [x, y] = way.at(-1)
    assert.ok(Math.hypot(x - p[1] * Math.cos(p[0]), y - p[1] * Math.sin(p[0])) < 1e-9)
    if (p[1] === 1) for (const q of way) assert.ok(Math.abs(Math.hypot(...q) - 1) < 1e-9)
  }
})
