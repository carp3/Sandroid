// Pattern conversions without any browser parts, so they can be tested with Node.
// A pattern is a list of [theta, rho]: radians counter-clockwise from +x, and 0 (centre) to 1 (edge).
import { REACH, measure } from './geometry.js'

const TAU = 2 * Math.PI
const clamp = v => Math.min(1, Math.max(0, v))

// .thr files measure the angle clockwise from the top.
export function parseThr(text) {
  const points = []
  for (const line of text.split(/\r\n?|\n/)) {
    const m = line.trim().split(/[\s,;]+/)
    if (m.length < 2 || !/^[-+.\d]/.test(m[0])) continue
    const t = Number(m[0]), r = Number(m[1])
    if (Number.isFinite(t) && Number.isFinite(r)) points.push([Math.PI / 2 - t, clamp(r)])
  }
  if (points.length < 2) throw new Error('There is no pattern in this file.')
  return points
}

// Removes points that can't be seen: every removed point is closer than `tolerance` mm to the new line.
export function simplify(points, tolerance = 0.1) {
  const keep = new Uint8Array(points.length)
  keep[0] = keep[points.length - 1] = 1
  const stack = [[0, points.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()
    const [ta, ra] = points[a], dt = points[b][0] - ta, dr = points[b][1] - ra
    let worst = tolerance, at = -1
    for (let i = a + 1; i < b; i++) {
      const [t, r] = points[i]
      const k = Math.abs(dt) > Math.abs(dr) ? (t - ta) / dt : dr ? (r - ra) / dr : 0, c = clamp(k)
      const error = Math.hypot(ra + dr * c - r, (ta + dt * c - t) * r) * REACH
      if (error > worst) { worst = error; at = i }
    }
    if (at > 0) { keep[at] = 1; stack.push([a, at], [at, b]) }
  }
  return points.filter((_, i) => keep[i])
}

// Turns a line of x/y points into a pattern. A straight line needs extra points, because
// the table moves evenly in angle and distance.
export function fromXY(line, tolerance = 0.05) {
  const limit = tolerance / REACH, out = []
  let theta = 0
  const polar = ([x, y], near) => {
    const r = Math.hypot(x, y)
    if (r < 1e-4) return [near, 0]
    const t = Math.atan2(y, x)
    return [t + TAU * Math.round((near - t) / TAU), clamp(r)]
  }
  const mid = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
  const straight = (a, b, pa, depth) => {
    const pb = polar(b, pa[0])
    if (depth < 12 && Math.hypot(b[0] - a[0], b[1] - a[1]) > limit * 4)
      for (const k of [.25, .5, .75]) {
        const [t, r] = mid(pa, pb, k), [x, y] = mid(a, b, k)
        if (Math.hypot(r * Math.cos(t) - x, r * Math.sin(t) - y) > limit) {
          const m = mid(a, b, .5)
          return straight(m, b, straight(a, m, pa, depth + 1), depth + 1)
        }
      }
    out.push(pb)
    return pb
  }
  let at = polar(line[0], theta)
  out.push(at)
  for (let i = 1; i < line.length; i++) at = straight(line[i - 1], line[i], at, 0)
  return out
}

// Centres separate lines on the table and joins them, always going to the nearest one next.
export function joinLines(lines, margin = 0.97) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const l of lines) for (const [x, y] of l) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
  }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  let far = 0
  for (const l of lines) for (const [x, y] of l) far = Math.max(far, Math.hypot(x - cx, y - cy))
  if (!(far > 0)) throw new Error('There are no lines in this drawing.')
  const rest = lines.map(l => l.map(([x, y]) => [(x - cx) / far * margin, (y - cy) / far * margin]))
  const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
  const out = []
  let at = [0, 0]
  while (rest.length) {
    let best = Infinity, which = 0, from = 0
    rest.forEach((l, i) => {
      const end = l.length - 1, closed = l.length > 3 && gap(l[0], l[end]) < 0.005
      const step = closed ? 1 : Math.max(1, end)
      for (let k = 0; k <= end; k += step) {
        const d = gap(at, l[k])
        if (d < best) { best = d; which = i; from = k }
      }
    })
    let [l] = rest.splice(which, 1)
    const end = l.length - 1
    if (from === end) l = l.reverse()
    else if (from) l = [...l.slice(from), ...l.slice(1, from + 1)]
    for (const p of l) out.push(p)
    at = l[l.length - 1]
  }
  return out
}

// ---------- the .sand file, see docs/pattern-format.md ----------

export function encode(points) {
  const items = []
  const shift = TAU * Math.round(points[0][0] / TAU)      // start in the first turn
  let angle = 0, rho = 0
  points.forEach(([t, r], i) => {
    const target = Math.round((t - shift) * 1e4), next = Math.round(clamp(r) * 65535)
    const n = Math.max(1, Math.ceil(Math.abs(target - angle) / 32767)), a0 = angle, r0 = rho
    for (let k = 1; k <= n; k++) {
      const a = Math.round(a0 + (target - a0) * k / n)
      items.push([a - angle, Math.round(i ? r0 + (next - r0) * k / n : next)])
      angle = a
    }
    rho = next
  })
  const view = new DataView(new ArrayBuffer(16 + items.length * 4))
  ;[...'SND1'].forEach((c, i) => view.setUint8(i, c.charCodeAt(0)))
  view.setUint32(4, items.length, true)
  items.forEach(([dt, r], i) => { view.setInt16(16 + i * 4, dt, true); view.setUint16(18 + i * 4, r, true) })
  view.setUint32(8, Math.round(measure(decode(view.buffer), 1, 1).length), true)
  return view.buffer
}

export function decode(buffer) {
  const view = new DataView(buffer), points = []
  const n = view.getUint32(4, true)
  if (view.getUint32(0) !== 0x534e4431 || buffer.byteLength !== 16 + n * 4) throw new Error('This pattern is damaged.')
  for (let i = 0, angle = 0; i < n; i++) {
    angle += view.getInt16(16 + i * 4, true)
    points.push([angle / 1e4, view.getUint16(18 + i * 4, true) / 65535])
  }
  return points
}

// ---------- samples ----------

const curve = (turns, n, rho) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n * turns * TAU
  return [t, clamp(rho(t, i / n))]
})
export const samples = {
  Spiral: () => curve(24, 2, (t, k) => k),
  Flower: () => curve(20, 9000, (t, k) => (k * .96 + .03) * (.8 + .2 * Math.cos(6 * t))),
  Star: () => curve(41, 12000, t => .56 + .4 * Math.cos(t * 5.0244)),
  Waves: () => curve(30, 14000, (t, k) => .04 + .9 * k + .035 * Math.sin(12.1 * t)),
}
