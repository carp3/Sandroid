// Draws the table, and plays back how the ball draws a pattern.
import { REACH, walk } from '../../web/src/geometry.js'

export const RIM = 0.94
const STEPS_PER_RADIAN = 4075.7728 * 3 / (2 * Math.PI)

// Size the canvas to its box on screen. Returns the middle, the rim radius and the drawing context.
export function fit(canvas) {
  const size = canvas.clientWidth, ratio = Math.min(3, window.devicePixelRatio || 1)
  if (canvas.width !== Math.round(size * ratio)) canvas.width = canvas.height = Math.round(size * ratio)
  const c = canvas.getContext('2d')
  c.setTransform(canvas.width / size || 1, 0, 0, canvas.width / size || 1, 0, 0)
  return { c, m: size / 2, s: size / 2 * RIM, size }
}

export function sand(c, m) {
  const g = c.createRadialGradient(m * .7, m * .6, 0, m, m, m)
  g.addColorStop(0, '#ecd9b6'); g.addColorStop(1, '#d3b88a')
  c.fillStyle = g
  c.beginPath(); c.arc(m, m, m - 1, 0, 7); c.fill()
  c.lineWidth = 2; c.strokeStyle = '#a5875a'; c.stroke()
}

// How the ball gets to the first point, as in begin() of the firmware's planner.h: both arms turn there evenly.
// Clearing the sand leaves the ball in the centre if the pattern starts in the inner half, or else on the edge.
const CLEARING_ENDS = 2 * Math.PI * (1 + REACH / 4)          // the clearing spiral has 4 mm between its lines
export function approach([theta, rho]) {
  const joints = (t, r) => { const h = Math.acos(Math.min(1, r)); return [t - h, t + h] }
  const from = joints(CLEARING_ENDS, rho < .5 ? 0 : 1)
  const to = joints(theta, rho).map((a, i) => a + 2 * Math.PI * Math.round((from[i] - a) / (2 * Math.PI)))
  const n = Math.max(1, Math.ceil(Math.max(...to.map((a, i) => Math.abs(a - from[i]))) * REACH / 0.5))
  return Array.from({ length: n + 1 }, (_, k) => from.map((a, i) => a + (to[i] - a) * k / n))
}
const ballAt = ([a1, a2]) => [(Math.cos(a1) + Math.cos(a2)) / 2, (Math.sin(a1) + Math.sin(a2)) / 2]
export const approachLine = points => approach(points[0]).map(ballAt)

// Positions along the pattern, with the way to its start, and the time at which the real table gets there.
export function timeline(points, speed, stepRate = 600) {
  const x = [], y = [], t = [], arm = []                  // arm: angle of the lower arm
  let time = 0, length = 0, last
  const visit = (px, py, a1, a2) => {
    if (last) {
      const mm = Math.hypot(px - last[0], py - last[1]) * REACH
      const turn = Math.max(Math.abs(a1 - last[2]), Math.abs(a2 - last[3]))
      length += mm
      time += Math.max(mm / speed, turn * STEPS_PER_RADIAN / stepRate)
    }
    last = [px, py, a1, a2]
    x.push(px); y.push(py); t.push(time); arm.push(a1)
  }
  const way = approach(points[0])
  for (const j of way) visit(...ballAt(j), ...j)
  const started = time
  // the same position again, now counted in the pattern's own turns
  const turns = way[way.length - 1][0] - (points[0][0] - Math.acos(Math.min(1, points[0][1])))
  const other = way[way.length - 1][1] - (points[0][0] + Math.acos(Math.min(1, points[0][1])))
  walk(points, (px, py, i, a, r) => {
    const h = Math.acos(Math.min(1, r))
    visit(px, py, a - h + turns, a + h + other)
  }, 0.5)
  return { x, y, t, arm, length, seconds: time, started }
}

export class Player {
  constructor(canvas) {
    this.canvas = canvas
    this.grooves = document.createElement('canvas')
    this.groove = 4                                          // mm
  }

  load(line) { this.line = line; this.drawn = 0; this.size = 0 }

  // Draws the state at `time` seconds. Going forward only adds the new part of the groove.
  show(time, arms) {
    const { c, m, s, size } = fit(this.canvas), { line } = this
    if (!line || !size) return
    let low = 0, high = line.t.length - 1
    while (low < high) {
      const mid = (low + high + 1) >> 1
      if (line.t[mid] <= time) low = mid; else high = mid - 1
    }
    const upTo = low
    const g = this.grooves
    if (this.size !== this.canvas.width || upTo < this.drawn) {
      g.width = g.height = this.size = this.canvas.width
      this.drawn = 0
    }
    const gc = g.getContext('2d'), k = g.width / size
    gc.setTransform(k, 0, 0, k, 0, 0)
    gc.lineJoin = gc.lineCap = 'round'
    const w = Math.max(1.4, this.groove / REACH * s), back = Math.ceil(this.groove * 2) + 2
    // in short pieces, so a new groove cuts through the older ones like a real ball does
    for (let from = this.drawn; from < upTo; from += 60) {
      const to = Math.min(upTo, from + 60)
      const path = (a, shift) => {
        gc.beginPath()
        for (let i = a; i <= to; i++) gc.lineTo(m + line.x[i] * s + shift, m - line.y[i] * s + shift)
      }
      const before = Math.max(0, from - back)
      gc.lineWidth = w * 1.25; gc.strokeStyle = '#f1dfba'; path(from, 0); gc.stroke()             // sand pushed aside
      gc.lineWidth = w; gc.strokeStyle = '#a98a59'; path(before, 0); gc.stroke()                   // the side in the shade
      gc.lineWidth = w * .72; gc.strokeStyle = '#c9ad7d'; path(Math.max(0, before - back), w * .12); gc.stroke()   // the side in the light
    }
    this.drawn = upTo

    c.clearRect(0, 0, size, size)
    sand(c, m)
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(g, 0, 0); c.restore()

    // the ball sits between the two stored positions
    const next = Math.min(upTo + 1, line.t.length - 1), span = line.t[next] - line.t[upTo]
    const f = span ? Math.min(1, Math.max(0, (time - line.t[upTo]) / span)) : 0
    const mix = a => a[upTo] + (a[next] - a[upTo]) * f
    const bx = m + mix(line.x) * s, by = m - mix(line.y) * s
    if (arms) {
      const a = mix(line.arm), t = Math.max(4, size / 34)
      const ex = m + Math.cos(a) * s / 2, ey = m - Math.sin(a) * s / 2
      c.lineCap = c.lineJoin = 'round'
      c.lineWidth = t; c.strokeStyle = '#3b466066'
      c.beginPath(); c.moveTo(m, m); c.lineTo(ex, ey); c.lineTo(bx, by); c.stroke()
      c.fillStyle = '#2c3550'
      for (const [px, py] of [[m, m], [ex, ey]]) { c.beginPath(); c.arc(px, py, t * .32, 0, 7); c.fill() }
    }
    const r = Math.max(5, 4 / REACH * s)                       // the ball is 8 mm wide
    const ball = c.createRadialGradient(bx - r * .35, by - r * .4, 0, bx, by, r)
    ball.addColorStop(0, '#fff'); ball.addColorStop(.45, '#a5a5a8'); ball.addColorStop(1, '#55555a')
    c.fillStyle = ball
    c.shadowColor = '#0006'; c.shadowBlur = 4; c.shadowOffsetY = 2
    c.beginPath(); c.arc(bx, by, r, 0, 7); c.fill()
    c.shadowColor = 'transparent'
  }
}
