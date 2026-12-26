// Turns a picture into lines. Works on a plain grey image, so it can be tested with Node.
import { smooth, thin } from './model.js'

// The threshold that best splits dark from light (Otsu).
export function autoThreshold(grey) {
  const count = new Array(256).fill(0)
  for (const v of grey) count[v]++
  let total = 0
  for (let i = 0; i < 256; i++) total += i * count[i]
  let below = 0, sum = 0, best = 0, at = 128
  for (let i = 0; i < 255; i++) {
    below += count[i]
    sum += i * count[i]
    const above = grey.length - below
    if (!below || !above) continue
    const score = below * above * (sum / below - (total - sum) / above) ** 2
    if (score > best) { best = score; at = i + 1 }
  }
  return at
}

// Borders between ink and paper (marching squares).
function outlines(ink, w, h) {
  const next = new Map()                 // point key -> neighbour keys
  const link = (a, b) => {
    if (!next.has(a)) next.set(a, [])
    if (!next.has(b)) next.set(b, [])
    next.get(a).push(b); next.get(b).push(a)
  }
  const W = 2 * w + 3
  const key = (x, y) => (y + 1) * W + x + 1                  // in half pixels
  const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h ? ink[y * w + x] : 0
  for (let y = -1; y < h; y++) for (let x = -1; x < w; x++) {
    const a = at(x, y), b = at(x + 1, y), c = at(x + 1, y + 1), d = at(x, y + 1)
    const sides = []
    if (a !== b) sides.push(key(2 * x + 1, 2 * y))
    if (b !== c) sides.push(key(2 * x + 2, 2 * y + 1))
    if (c !== d) sides.push(key(2 * x + 1, 2 * y + 2))
    if (d !== a) sides.push(key(2 * x, 2 * y + 1))
    if (sides.length === 2) link(sides[0], sides[1])
    else if (sides.length === 4) {
      const [top, right, bottom, left] = sides
      if (a) { link(top, right); link(bottom, left) } else { link(top, left); link(right, bottom) }
    }
  }
  return chains(next, k => [(k % W - 1) / 2, (Math.floor(k / W) - 1) / 2])
}

// Thins ink down to one pixel wide (Zhang-Suen), for drawings made of lines.
function skeleton(ink, w, h) {
  const im = new Uint8Array((w + 2) * (h + 2)), W = w + 2
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) im[(y + 1) * W + x + 1] = ink[y * w + x]
  const ring = [-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1]
  let left = []
  for (let i = 0; i < im.length; i++) if (im[i]) left.push(i)
  for (let changed = true; changed;) {
    changed = false
    for (const step of [0, 1]) {
      const gone = []
      for (const i of left) {
        const p = ring.map(o => im[i + o])
        const n = p.reduce((a, v) => a + v, 0)
        if (n < 2 || n > 6) continue
        let turns = 0
        for (let k = 0; k < 8; k++) if (!p[k] && p[(k + 1) % 8]) turns++
        if (turns !== 1) continue
        const [N, , E, , S, , Wt] = p
        if (step ? (N && E && Wt) || (N && S && Wt) : (N && E && S) || (E && S && Wt)) continue
        gone.push(i)
      }
      for (const i of gone) im[i] = 0
      if (gone.length) { changed = true; left = left.filter(i => im[i]) }
    }
  }
  const next = new Map()
  for (const i of left) {
    const list = []
    for (let k = 0; k < 8; k++) {
      if (!im[i + ring[k]]) continue
      // a diagonal step isn't needed when a straight one leads to the same place
      if (k % 2 && (im[i + ring[k - 1]] || im[i + ring[(k + 1) % 8]])) continue
      list.push(i + ring[k])
    }
    next.set(i, list)
  }
  return chains(next, i => [i % W - 1, Math.floor(i / W) - 1])
}

// Walks along neighbours and uses every connection once. Starts at line ends first.
function chains(next, point) {
  const used = new Set(), out = []
  const id = (a, b) => a < b ? a + ':' + b : b + ':' + a
  const follow = start => {
    for (;;) {
      let at = start, to = next.get(at).find(n => !used.has(id(at, n)))
      if (to === undefined) return
      const line = [point(at)]
      while (to !== undefined) {
        used.add(id(at, to))
        at = to
        line.push(point(at))
        to = next.get(at).find(n => !used.has(id(at, n)))
      }
      out.push(line)
    }
  }
  for (const [k, list] of next) if (list.length === 1) follow(k)
  for (const k of next.keys()) follow(k)
  return out
}

// Returns lines in picture coordinates with +y up. `minLength` is in pixels.
export function traceImage(grey, w, h, { threshold, invert = false, single = false, minLength = 8 }) {
  const ink = new Uint8Array(w * h)
  for (let i = 0; i < ink.length; i++) ink[i] = (grey[i] < threshold) !== invert ? 1 : 0
  const length = l => l.reduce((sum, p, i) => i ? sum + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0, 0)
  return (single ? skeleton(ink, w, h) : outlines(ink, w, h))
    .filter(l => length(l) >= minLength)
    .sort((a, b) => length(b) - length(a))
    .slice(0, 800)
    .map(l => smooth(thin(l, 0.9), 2).map(([x, y]) => [x, -y]))
}
