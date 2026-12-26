// The design, without any browser parts, so it can be tested with Node.
// World coordinates: -1..1 across the table, +y is up, the rim is the circle with radius 1.
// An object is { kind, name, x, y, sx, sy, rot, copies, mirror, params, strokes }.
// Its strokes are in its own coordinates: centred on 0, the longer side from -1 to 1.
import { fromXY, simplify } from '../../web/src/convert.js'
import { walk } from '../../web/src/geometry.js'

const TAU = 2 * Math.PI
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

// ---------- shapes ----------

const ring = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n, i))
const around = (n, radius) => ring(n, (k, i) => {
  const a = Math.PI / 2 + k * TAU, r = radius(i, k)
  return [r * Math.cos(a), r * Math.sin(a)]
})

export const SHAPES = {
  circle: { name: 'Circle', params: {}, make: () => around(120, () => 1) },
  square: { name: 'Square', params: {}, make: () => [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]] },
  polygon: { name: 'Polygon', params: { sides: [6, 3, 16, 1, 'Sides'] }, make: p => around(p.sides, () => 1) },
  star: {
    name: 'Star', params: { points: [5, 3, 30, 1, 'Points'], inner: [0.45, 0.05, 0.95, 0.05, 'Inner size'] },
    make: p => around(p.points * 2, i => i % 2 ? p.inner : 1),
  },
  spiral: {
    name: 'Spiral', params: { turns: [10, 1, 60, 1, 'Turns'] },
    make: p => ring(p.turns * 90, k => [k * Math.cos(k * p.turns * TAU), k * Math.sin(k * p.turns * TAU)]),
  },
  flower: {
    name: 'Flower', params: { petals: [6, 2, 24, 1, 'Petals'], depth: [0.3, 0.05, 1, 0.05, 'Petal depth'] },
    make: p => around(720, (i, k) => 1 - p.depth * (0.5 - 0.5 * Math.cos(k * TAU * p.petals))),
  },
  heart: {
    name: 'Heart', params: {},
    make: () => ring(160, k => {
      const t = k * TAU
      return [Math.sin(t) ** 3, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) / 16]
    }),
  },
}

const base = { x: 0, y: 0, sx: 0.5, sy: 0.5, rot: 0, copies: 1, mirror: false, params: {} }

export function shape(kind) {
  const s = SHAPES[kind]
  const params = Object.fromEntries(Object.entries(s.params).map(([k, v]) => [k, v[0]]))
  return { ...base, kind, name: s.name, params, strokes: [s.make(params)] }
}
export const reshape = (o, key, value) => {
  const params = { ...o.params, [key]: value }
  return { ...o, params, strokes: [SHAPES[o.kind].make(params)] }
}

// ---------- lines ----------

export function bounds(strokes) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const s of strokes) for (const [x, y] of s) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
  }
  return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, hw: (x1 - x0) / 2, hh: (y1 - y0) / 2 }
}

// Makes an object from lines in world coordinates, without moving them.
export function fromStrokes(name, strokes, kind = 'path') {
  const b = bounds(strokes), size = Math.max(b.hw, b.hh) || 1
  return {
    ...base, kind, name, x: b.cx, y: b.cy, sx: size, sy: size,
    strokes: strokes.map(s => s.map(([x, y]) => [(x - b.cx) / size, (y - b.cy) / size])),
  }
}

// Removes points closer than `tolerance` to the line that stays.
export function thin(line, tolerance) {
  if (line.length < 3) return line
  const keep = new Uint8Array(line.length)
  keep[0] = keep[line.length - 1] = 1
  const stack = [[0, line.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()
    const [ax, ay] = line[a], dx = line[b][0] - ax, dy = line[b][1] - ay, l = dx * dx + dy * dy
    let worst = tolerance, at = -1
    for (let i = a + 1; i < b; i++) {
      const k = l ? Math.min(1, Math.max(0, ((line[i][0] - ax) * dx + (line[i][1] - ay) * dy) / l)) : 0
      const d = Math.hypot(ax + dx * k - line[i][0], ay + dy * k - line[i][1])
      if (d > worst) { worst = d; at = i }
    }
    if (at > 0) { keep[at] = 1; stack.push([a, at], [at, b]) }
  }
  return line.filter((_, i) => keep[i])
}

// Rounds the corners of a hand-drawn line.
export function smooth(line, passes = 2) {
  for (let n = 0; n < passes && line.length > 2; n++) {
    const out = [line[0]]
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, ay] = line[i], [bx, by] = line[i + 1]
      out.push([ax * .75 + bx * .25, ay * .75 + by * .25], [ax * .25 + bx * .75, ay * .25 + by * .75])
    }
    out.push(line[line.length - 1])
    line = out
  }
  return line
}

// ---------- placing objects on the table ----------

// Each copy is a 2x2 matrix [a, b, c, d]: x' = a x + b y, y' = c x + d y.
export function copiesOf(o) {
  const out = []
  for (let k = 0; k < o.copies; k++) {
    const a = k / o.copies * TAU, c = Math.cos(a), s = Math.sin(a)
    out.push([c, -s, s, c])
    if (o.mirror) out.push([-c, -s, -s, c])
  }
  return out
}
export const apply = ([a, b, c, d], [x, y]) => [a * x + b * y, c * x + d * y]

export function place(o, [x, y]) {
  const c = Math.cos(o.rot), s = Math.sin(o.rot), u = x * o.sx, v = y * o.sy
  return [o.x + u * c - v * s, o.y + u * s + v * c]
}

// All lines of one object in world coordinates, with the copy that each one belongs to.
export function worldStrokes(o) {
  const placed = o.strokes.map(s => s.map(p => place(o, p)))
  return copiesOf(o).flatMap((m, copy) => placed.map(line => ({ copy, points: line.map(p => apply(m, p)) })))
}

// Centres an object on the table and sizes it so that its farthest point is at `radius`.
export function fill(o, radius) {
  const moved = { ...o, x: 0, y: 0 }
  let far = 0
  for (const { points } of worldStrokes(moved)) for (const p of points) far = Math.max(far, Math.hypot(...p))
  return far > 0 ? { ...moved, sx: o.sx * radius / far, sy: o.sy * radius / far } : moved
}

// ---------- the one line that the ball draws ----------

// Objects are drawn in list order. Inside an object the nearest line comes next.
// A ball can't be lifted, so the way from one line to the next shows in the sand: these are the links.
export function route(objects) {
  const line = [], links = []
  let at = null
  for (const o of objects) {
    const rest = worldStrokes(o).map(s => s.points).filter(s => s.length > 1)
    while (rest.length) {
      let which = 0, from = 0, best = Infinity
      const here = at || rest[0][0]
      rest.forEach((l, i) => {
        const end = l.length - 1, closed = l.length > 3 && dist(l[0], l[end]) < 0.005
        for (let k = 0; k <= end; k += closed ? 1 : end) {
          const d = dist(here, l[k])
          if (d < best - 1e-9) { best = d; which = i; from = k }
        }
      })
      let [l] = rest.splice(which, 1)
      const end = l.length - 1
      if (from === end && dist(l[0], l[end]) >= 0.005) l = [...l].reverse()
      else if (from && from < end) l = [...l.slice(from), ...l.slice(1, from + 1)]
      if (at && dist(at, l[0]) > 0.005) links.push([at, l[0]])
      for (const p of l) line.push(p)
      at = l[l.length - 1]
    }
  }
  return { line, links }
}

// Puts the objects in an order with short links.
export function shortest(objects) {
  const rest = [...objects], out = []
  let at = [0, 0]
  while (rest.length) {
    let which = 0, best = Infinity
    rest.forEach((o, i) => {
      for (const { points } of worldStrokes(o)) for (const p of points) {
        const d = dist(at, p)
        if (d < best) { best = d; which = i }
      }
    })
    const [o] = rest.splice(which, 1)
    out.push(o)
    const { line } = route([o])
    if (line.length) at = line[line.length - 1]
  }
  return out
}

// ---------- files ----------

export const toPattern = line => simplify(fromXY(line), 0.1)

// .thr measures the angle clockwise from the top.
export const toThr = points => '# Made with the Sandroid editor\n' +
  points.map(([t, r]) => `${(Math.PI / 2 - t).toFixed(5)} ${r.toFixed(5)}`).join('\n') + '\n'

export function patternToStroke(points) {
  const line = []
  walk(points, (x, y) => line.push([x, y]), 0.3)
  return thin(line, 0.0015)
}

export const saveProject = objects => JSON.stringify({ app: 'sandroid-editor', version: 1, objects })

export function loadProject(text) {
  const bad = () => new Error('This is not a design made with this editor.')
  let data
  try { data = JSON.parse(text) } catch { throw bad() }
  if (data?.app !== 'sandroid-editor' || !Array.isArray(data.objects)) throw bad()
  return data.objects.map(o => {
    const num = (v, low, high) => { if (!Number.isFinite(v)) throw bad(); return Math.min(high, Math.max(low, v)) }
    if (!Array.isArray(o.strokes)) throw bad()
    const shapeParams = Object.hasOwn(SHAPES, o.kind) ? SHAPES[o.kind].params : null
    const params = Object.fromEntries(Object.entries(shapeParams || {}).map(([k, [def, low, high]]) => [k, num(o.params?.[k] ?? def, low, high)]))
    return {
      kind: shapeParams ? o.kind : 'path', name: String(o.name).slice(0, 60),
      x: num(o.x, -3, 3), y: num(o.y, -3, 3), sx: num(o.sx, -4, 4), sy: num(o.sy, -4, 4), rot: num(o.rot, -1e4, 1e4),
      copies: Math.round(num(o.copies, 1, 36)), mirror: !!o.mirror, params,
      strokes: shapeParams ? [SHAPES[o.kind].make(params)] : o.strokes.map(s => s.map(([x, y]) => [num(x, -10, 10), num(y, -10, 10)])),
    }
  })
}
