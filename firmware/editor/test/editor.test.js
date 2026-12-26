import test from 'node:test'
import assert from 'node:assert/strict'
import { decode, encode, parseThr, simplify } from '../../web/src/convert.js'
import { REACH, walk } from '../../web/src/geometry.js'
import * as M from '../src/model.js'
import { autoThreshold, traceImage } from '../src/trace.js'

const trail = points => { const out = []; walk(points, (x, y) => out.push([x, y]), .2); return out }
const near = (p, line) => Math.min(...line.map(q => Math.hypot(p[0] - q[0], p[1] - q[1]))) * REACH   // mm

test('every shape survives the way through .thr into the table', () => {
  for (const kind of Object.keys(M.SHAPES)) {
    const { line } = M.route([{ ...M.shape(kind), x: .2, y: -.1, rot: .4 }])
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
  const objects = [M.shape('flower'), M.fromStrokes('x', [[[0, 0], [.1, .2]]])]
  assert.deepEqual(M.loadProject(M.saveProject(objects)), objects)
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
