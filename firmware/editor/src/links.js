// Finds ways for the ball between two lines that show as little as possible, and spots grooves that blur.
// Lengths are in table units: 1 = from the centre to the edge.

const ON_LINE = 0.12         // going over a line that is drawn anyway hardly shows
const ON_EDGE = 0.3          // a groove along the rim looks tidy
const HOP = 0.01             // keeps the way from hopping between lines without need
const SHORT = 0.03           // links shorter than this disappear in the grooves next to them
const MOST_LINKS = 100, WORK = 3e8

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

// Points along a line, never further apart than `gap`. All corners stay.
export function dense(line, gap) {
  const out = [line[0]]
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], n = Math.max(1, Math.ceil(dist(a, b) / gap))
    for (let k = 1; k <= n; k++) out.push(k === n ? b : [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n])
  }
  return out
}

// `lines` is everything that gets drawn, `links` the straight [from, to] pairs. Returns a way for each pair.
export function hideLinks(lines, links) {
  const ways = links.map(l => [...l])
  const long = links.map((l, i) => [dist(...l), i]).filter(([d]) => d > SHORT).sort((a, b) => b[0] - a[0])
  if (!long.length) return ways

  const rim = Array.from({ length: 241 }, (_, i) => [Math.cos(i / 240 * 2 * Math.PI), Math.sin(i / 240 * 2 * Math.PI)])
  const paths = [...lines, rim]
  let total = 0
  for (const l of lines) for (let i = 1; i < l.length; i++) total += dist(l[i - 1], l[i])
  const gap = Math.max(0.025, total / 1500)

  // the places where the ball may join or leave a line
  const X = [], Y = [], path = [], index = [], cost = []      // cost: from the place before, on the same path
  const points = paths.map((l, p) => {
    const d = dense(l, gap)
    let run = 0, first = true
    d.forEach((q, i) => {
      if (i) run += dist(d[i - 1], q)
      if (!first && run < gap * .9 && i < d.length - 1) return
      X.push(q[0]); Y.push(q[1]); path.push(p); index.push(i)
      cost.push(first ? Infinity : run * (p === lines.length ? ON_EDGE : ON_LINE))
      first = false; run = 0
    })
    return d
  })
  const n = X.length
  const far = new Float64Array(n), before = new Int32Array(n), done = new Uint8Array(n)

  for (const [direct, which] of long.slice(0, Math.min(MOST_LINKS, Math.max(5, WORK / n / n)))) {
    const [a, b] = links[which]
    let best = direct, last = -1
    done.fill(0); before.fill(-1)
    for (let i = 0; i < n; i++) far[i] = Math.hypot(X[i] - a[0], Y[i] - a[1]) + HOP
    for (;;) {
      let u = -1, least = best
      for (let i = 0; i < n; i++) if (!done[i] && far[i] < least) { least = far[i]; u = i }
      if (u < 0) break
      done[u] = 1
      const end = least + Math.hypot(X[u] - b[0], Y[u] - b[1])
      if (end < best) { best = end; last = u }
      for (let i = 0; i < n; i++) {
        if (done[i]) continue
        const hop = least + Math.hypot(X[i] - X[u], Y[i] - Y[u]) + HOP
        if (hop < far[i]) { far[i] = hop; before[i] = u }
      }
      for (const [v, c] of [[u - 1, cost[u]], [u + 1, u + 1 < n ? cost[u + 1] : Infinity]])
        if (v >= 0 && v < n && !done[v] && least + c < far[v]) { far[v] = least + c; before[v] = u }
    }
    if (last < 0) continue
    const places = []
    for (let u = last; u >= 0; u = before[u]) places.unshift(u)
    const way = [a]
    places.forEach((u, k) => {
      const was = k ? places[k - 1] : -1
      if (was >= 0 && path[was] === path[u] && Math.abs(was - u) === 1) {
        const p = points[path[u]], step = Math.sign(index[u] - index[was])
        for (let i = index[was] + step; i !== index[u]; i += step) way.push(p[i])
      }
      way.push([X[u], Y[u]])
    })
    way.push(b)
    ways[which] = way.filter((p, i) => !i || dist(p, way[i - 1]) > 1e-6)
  }
  return ways
}

// Parts of the line that run next to another part, closer than one groove. They blur into each other.
// Crossings and going over the same groove again are fine. Returns the share of the line and the parts.
export function crowded(line, groove) {
  const gap = groove / 3, p = []
  if (line.length < 2) return { share: 0, parts: [] }
  let left = 0
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], l = dist(a, b)
    for (; left < l; left += gap) p.push([a[0] + (b[0] - a[0]) * left / l, a[1] + (b[1] - a[1]) * left / l, (b[0] - a[0]) / l, (b[1] - a[1]) / l])
    left -= l
    if (p.length > 60000) return { share: 0, parts: [] }
  }
  const cells = new Map(), key = (x, y) => x * 4096 + y
  const cell = v => Math.floor((v + 4) / groove)
  p.forEach(([x, y], i) => {
    const k = key(cell(x), cell(y))
    cells.has(k) ? cells.get(k).push(i) : cells.set(k, [i])
  })
  const close = i => {
    const [x, y, dx, dy] = p[i], cx = cell(x), cy = cell(y)
    for (let u = cx - 1; u <= cx + 1; u++) for (let v = cy - 1; v <= cy + 1; v++)
      for (const j of cells.get(key(u, v)) || []) {
        if (Math.abs(i - j) < 9) continue
        const q = p[j], d = Math.hypot(q[0] - x, q[1] - y), aside = Math.abs((q[0] - x) * dy - (q[1] - y) * dx)
        if (d < groove * .85 && aside > groove * .2 && Math.abs(q[2] * dx + q[3] * dy) > .9) return true
      }
    return false
  }
  const parts = []
  let count = 0, open = false
  for (let i = 0; i < p.length; i++) {
    const on = close(i)
    if (on) { count++; open ? parts[parts.length - 1].push(p[i]) : parts.push([p[i]]) }
    open = on
  }
  return { share: count / p.length, parts: parts.filter(l => l.length > 1) }
}
