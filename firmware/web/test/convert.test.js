import test from 'node:test'
import assert from 'node:assert/strict'
import { decode, encode, fromXY, joinLines, parseThr, samples, simplify } from '../src/convert.js'
import { REACH, measure, walk } from '../src/geometry.js'

const trail = points => { const out = []; walk(points, (x, y) => out.push([x * REACH, y * REACH]), .2); return out }
const near = ([x, y], line) => Math.min(...line.map(([a, b]) => Math.hypot(a - x, b - y)))

test('.thr: comments, bad lines, direction', () => {
  const p = parseThr('# hello\r\n0 0.5\n\nnonsense here\n1.5707963 1.2\n')
  assert.equal(p.length, 2)
  assert.ok(Math.abs(p[0][0] - Math.PI / 2) < 1e-9 && p[0][1] === .5)      // starts at the top
  assert.ok(Math.abs(p[1][0]) < 1e-6 && p[1][1] === 1)                     // clockwise to the right, limited to the edge
  assert.throws(() => parseThr('hello'))
})

test('saving and loading keeps the pattern', () => {
  for (const make of Object.values(samples)) {
    const p = make(), q = decode(encode(p))
    assert.ok(Math.abs(q.at(-1)[0] - p.at(-1)[0]) < 1e-3)
    assert.ok(Math.abs(q.at(-1)[1] - p.at(-1)[1]) < 1e-4)
  }
})

test('long turns are split, and start in the first turn', () => {
  const q = decode(encode([[100, 0], [-100, 1]]))
  assert.ok(Math.abs(q[0][0]) <= Math.PI)
  assert.ok(Math.abs(q[0][0] - q.at(-1)[0] - 200) < 1e-3)
  assert.ok(q.length > 60)
  assert.throws(() => decode(new ArrayBuffer(20)))
})

test('simplify removes a lot and changes nothing visible', () => {
  const p = samples.Flower(), s = simplify(p, .1)
  assert.ok(s.length < p.length / 3, `${s.length} of ${p.length}`)
  const line = trail(s)
  for (let i = 0; i < p.length; i += 97) {
    const [t, r] = p[i]
    assert.ok(near([r * Math.cos(t) * REACH, r * Math.sin(t) * REACH], line) < .25)
  }
})

test('straight lines stay straight, also through the centre', () => {
  for (const [a, b] of [[[-.9, .3], [.9, .3]], [[-.8, 0], [.8, 0]], [[-.5, -.501], [.5, .5]]]) {
    const n = [b[1] - a[1], a[0] - b[0]], l = Math.hypot(...n)
    for (const [x, y] of trail(fromXY([a, b])))
      assert.ok(Math.abs((x - a[0] * REACH) * n[0] + (y - a[1] * REACH) * n[1]) / l < .1)
  }
})

test('joined lines are complete and fit the table', () => {
  const square = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]], line = [[20, 0], [30, 5]]
  const all = joinLines([square, line])
  assert.equal(all.length, 7)
  assert.ok(Math.max(...all.map(p => Math.hypot(...p))) <= .9701)
  assert.throws(() => joinLines([[[1, 1], [1, 1]]]))
})

test('time follows the speed, but never beats the motors', () => {
  const ring = [[0, .5], [2 * Math.PI, .5]], slow = measure(ring, 10, 1e9)
  assert.ok(Math.abs(slow.length - Math.PI * REACH) < .5)
  assert.ok(Math.abs(slow.seconds - slow.length / 10) < .1)
  assert.ok(Math.abs(measure(ring, 1e9, 600).seconds - 4075.77 * 3 / 600) < .1)
})
