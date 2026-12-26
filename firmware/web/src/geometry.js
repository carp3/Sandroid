// The same geometry as lib/sandcore/src/geometry.h and planner.h, for previews and time estimates.
export const REACH = 82                                  // mm
const STEPS_PER_RADIAN = 4075.7728 * 3 / (2 * Math.PI)

// Walks along a pattern as the table does: angle and distance change evenly together.
// Calls visit(x, y, pointIndex, theta, rho) with 1 = edge of the drawing.
export function walk(points, visit, stepMm = 0.5) {
  let [t, r] = points[0]
  visit(r * Math.cos(t), r * Math.sin(t), 0, t, r)
  for (let i = 1; i < points.length; i++) {
    const [t1, r1] = points[i], dt = t1 - t, dr = r1 - r
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dt) * Math.max(r, r1), Math.abs(dr)) * REACH / stepMm))
    for (let k = 1; k <= n; k++) {
      const a = t + dt * k / n, b = r + dr * k / n
      visit(b * Math.cos(a), b * Math.sin(a), i, a, b)
    }
    t = t1; r = r1
  }
}

export function measure(points, speed, stepRate) {
  let length = 0, seconds = 0, last
  walk(points, (x, y, i, t, r) => {
    const h = Math.acos(Math.min(1, r))
    if (last) {
      const mm = Math.hypot(x - last[0], y - last[1]) * REACH
      const turn = Math.max(Math.abs(t - h - last[2]), Math.abs(t + h - last[3]))
      length += mm
      seconds += Math.max(mm / speed, turn * STEPS_PER_RADIAN / stepRate)
    }
    last = [x, y, t - h, t + h]
  })
  return { length, seconds }
}
