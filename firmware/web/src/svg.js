// Reads the lines of an SVG drawing. The browser does the hard part.
import { fromXY, joinLines } from './convert.js'

const SHAPES = 'path,line,polyline,polygon,rect,circle,ellipse'
const HIDDEN = 'defs,clipPath,mask,symbol,marker,pattern'

function expandUses(root) {
  for (let i = 0; i < 2000; i++) {
    const use = [...root.querySelectorAll('use')].find(u => !u.closest(HIDDEN))
    if (!use) return
    const href = use.getAttribute('href') || use.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || ''
    const target = href[0] === '#' && root.querySelector('#' + CSS.escape(href.slice(1)))
    if (!target || target.contains(use)) { use.remove(); continue }
    const g = root.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'g')
    g.setAttribute('transform', `${use.getAttribute('transform') || ''} translate(${parseFloat(use.getAttribute('x')) || 0} ${parseFloat(use.getAttribute('y')) || 0})`)
    g.append(...(target.localName === 'symbol' ? target.cloneNode(true).childNodes : [target.cloneNode(true)]))
    use.replaceWith(g)
  }
}

// One path can contain several separate lines. A jump in the position shows where a new one starts.
function trace(el, matrix, step) {
  const total = el.getTotalLength()
  if (!(total > 0)) return []
  const scale = Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c)) || 1
  const n = Math.min(20000, Math.max(2, Math.ceil(total * scale / step))), d = total / n
  const at = s => { const p = el.getPointAtLength(s); return [p.x, p.y] }
  const far = (p, q, s) => Math.hypot(p[0] - q[0], p[1] - q[1]) > s * 1.05 + total * 1e-5
  const lines = [[at(0)]]
  let last = lines[0][0]
  for (let i = 1; i <= n; i++) {
    const p = at(i * d)
    if (far(last, p, d)) {
      let lo = (i - 1) * d, hi = i * d, a = last, b = p
      for (let k = 0; k < 14; k++) {
        const m = (lo + hi) / 2, q = at(m)
        if (far(a, q, m - lo)) { hi = m; b = q } else { lo = m; a = q }
      }
      lines[lines.length - 1].push(a)
      lines.push([b])
    }
    lines[lines.length - 1].push(p)
    last = p
  }
  return lines.filter(l => l.length > 1).map(l => l.map(([x, y]) => [
    matrix.a * x + matrix.c * y + matrix.e, -(matrix.b * x + matrix.d * y + matrix.f)]))
}

export const parseSvg = async text => fromXY(joinLines(await readSvgLines(text)))

// The separate lines of the drawing, with +y up.
export async function readSvgLines(text) {
  const root = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement
  if (root.localName !== 'svg') throw new Error('This SVG file is damaged.')
  root.querySelectorAll('script,foreignObject,image,animate,animateTransform,animateMotion,set').forEach(e => e.remove())
  expandUses(root)
  if (root.hasAttribute('viewBox')) { root.setAttribute('width', 1000); root.setAttribute('height', 1000) }

  // The sandbox stops anything inside the drawing from running or loading something.
  const frame = document.createElement('iframe')
  frame.sandbox = 'allow-same-origin'
  frame.style.cssText = 'position:fixed;left:-2000px;top:0;width:1000px;height:1000px;border:0;visibility:hidden'
  frame.srcdoc = `<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'"><body style="margin:0">${new XMLSerializer().serializeToString(root)}`
  const loaded = new Promise(done => { frame.onload = done })
  document.body.append(frame)
  try {
    await loaded
    const doc = frame.contentDocument, svg = doc.querySelector('svg')
    if (!svg) throw new Error('This SVG file is damaged.')
    let shapes = [...svg.querySelectorAll(SHAPES)].filter(e =>
      !e.closest(HIDDEN) && e.getClientRects().length && e.getScreenCTM())
    const boxes = shapes.map(e => e.getBoundingClientRect())
    const span = (low, high) => boxes.reduce((m, b) => Math.max(m, b[high]), -Infinity) - boxes.reduce((m, b) => Math.min(m, b[low]), Infinity)
    const width = span('left', 'right')
    const height = span('top', 'bottom')
    const isBackground = e => {
      const b = e.getBoundingClientRect(), s = frame.contentWindow.getComputedStyle(e)
      return e.localName === 'rect' && s.stroke === 'none' && b.width >= width * .98 && b.height >= height * .98
    }
    const drawn = shapes.filter(e => !isBackground(e))
    if (drawn.length) shapes = drawn
    if (!shapes.length) throw new Error(svg.querySelector('text')
      ? 'This drawing only has text. Please convert the text to paths first.' : 'There are no lines in this drawing.')
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const e of shapes) {
      const b = e.getBoundingClientRect()
      x0 = Math.min(x0, b.left); x1 = Math.max(x1, b.right); y0 = Math.min(y0, b.top); y1 = Math.max(y1, b.bottom)
    }
    const step = Math.hypot(x1 - x0, y1 - y0) / 600 || 1
    return shapes.flatMap(e => trace(e, e.getScreenCTM(), step))
  } finally {
    frame.remove()
  }
}
