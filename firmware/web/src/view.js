// Draws sand and patterns.
import { walk } from './geometry.js'

const RIM = 0.94                      // the drawing area inside the canvas
export const place = v => 50 + v * 50 * RIM   // -1..1 to percent

export function paint(canvas, points, upTo = Infinity) {
  const size = Math.round(canvas.clientWidth * Math.min(3, window.devicePixelRatio || 1))
  if (!size) return
  if (canvas.width !== size) canvas.width = canvas.height = size
  const c = canvas.getContext('2d'), m = size / 2, s = m * RIM, w = Math.max(1, size / 230)
  c.clearRect(0, 0, size, size)
  const sand = c.createRadialGradient(m * .7, m * .6, 0, m, m, m)
  sand.addColorStop(0, '#ecd9b6'); sand.addColorStop(1, '#d3b88a')
  c.fillStyle = sand
  c.beginPath(); c.arc(m, m, m - 1, 0, 7); c.fill()
  c.lineWidth = Math.max(1, size / 150); c.strokeStyle = '#a5875a'; c.stroke()
  if (!points) return

  const done = new Path2D(), todo = new Path2D()
  let last, sawTodo = false
  walk(points, (x, y, i) => {
    const px = m + x * s, py = m - y * s
    if (i <= upTo) last ? done.lineTo(px, py) : done.moveTo(px, py)
    else { if (!sawTodo) { todo.moveTo(...last); sawTodo = true } todo.lineTo(px, py) }
    last = [px, py]
  }, 0.8)
  c.lineJoin = c.lineCap = 'round'
  c.lineWidth = w * .6; c.strokeStyle = '#8b6c3e55'; c.stroke(todo)
  // a groove: light on one side, shadow on the other
  c.save(); c.lineWidth = w
  c.translate(w * .6, w * .6); c.strokeStyle = '#fff6e0b0'; c.stroke(done)
  c.translate(-w * .6, -w * .6); c.strokeStyle = '#7d6138'; c.stroke(done)
  c.restore()
}
