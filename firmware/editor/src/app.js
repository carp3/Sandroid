import { get, post, safeName, savePattern } from '../../web/src/api.js'
import { encode, parseThr } from '../../web/src/convert.js'
import { sleep } from '../../web/src/dom.js'
import { REACH } from '../../web/src/geometry.js'
import { readSvgLines } from '../../web/src/svg.js'
import { textLines } from './font.js'
import { crowded } from './links.js'
import * as M from './model.js'
import { Player, approachLine, fit, sand, timeline } from './sand.js'
import { autoThreshold, traceImage } from './trace.js'

const $ = id => document.getElementById(id)
const canvas = $('canvas')
const STORE = 'sandroid-editor'

let objects = [], selected = null, tool = 'select'
let options = M.DEFAULTS                       // where the line starts and ends, and how it gets from shape to shape
let groove = 4                                 // mm, belongs to the table and not to the design
let undoStack = [], redoStack = []
let drag = null, pen = null, hover = null      // pen: the lines being drawn right now
let taken = []                                 // points of an unfinished line that undo removed
let cache = null                               // route and pattern of the current objects
let live = false                               // a slider is moving: skip the slow parts
let playing = null

// ---------- state and history ----------

// Objects are replaced, never changed in place, so the history can share them.
function remember(before = objects) {
  undoStack.push({ objects: before, options })
  if (undoStack.length > 100) undoStack.shift()
  redoStack = []
  taken = []
}
function commit(next, select = selected) {
  remember()
  setObjects(next, select)
}
function setOption(key, value) {
  remember()
  options = { ...options, [key]: value }
  setObjects(objects)
}
function setObjects(next, select = selected) {
  objects = next
  selected = select && objects.includes(select) ? select : null
  cache = null
  update()
}
const replace = (old, next) => objects.map(o => o === old ? next : o)
const change = (next, keep = true) => {
  const list = replace(selected, next)
  if (keep) commit(list, next)
  else { objects = list; selected = next; cache = null; update() }
}
const step = (from, to) => {
  if (!from.length) return
  const i = objects.indexOf(selected)
  to.push({ objects, options })
  const next = from.pop()
  options = next.options
  setObjects(next.objects, next.objects[i] || null)
}
// While a line is being placed, undo and redo work on its points.
function undo() {
  if (tool !== 'line' || !pen) return step(undoStack, redoStack)
  taken.push(pen.pop())
  if (!pen.length) pen = hover = null
  update()
}
function redo() {
  if (!taken.length) return step(redoStack, undoStack)
  pen = [...(pen || []), taken.pop()]
  update()
}

let saveTimer
function autosave() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => { try { localStorage.setItem(STORE, M.saveProject(objects, options)) } catch {} }, 600)
}

// While something is being dragged, links are straight. That is fast enough for every frame.
const routed = () => cache ||= M.route(objects, { ...options, hide: options.hide && !drag && !live })
const pattern = () => {
  routed()
  if (cache.points === undefined) cache.points = cache.line.length > 1 ? M.toPattern(cache.line) : null
  return cache.points
}

// ---------- drawing the editor ----------

let geo
const px = ([x, y]) => [geo.m + x * geo.s, geo.m - y * geo.s]
const world = e => {
  const r = canvas.getBoundingClientRect()
  return [(e.clientX - r.left - geo.m) / geo.s, (geo.m - (e.clientY - r.top)) / geo.s]
}

function polyline(c, points) {
  c.beginPath()
  points.forEach((p, i) => i ? c.lineTo(...px(p)) : c.moveTo(...px(p)))
}

// Frame around the selected object: corners, and the handle for turning.
function handles(o) {
  const b = M.bounds(o.strokes)
  const pad = 8 / geo.s, c = Math.cos(o.rot), s = Math.sin(o.rot)
  const at = (u, v) => [o.x + u * c - v * s, o.y + u * s + v * c]
  const hw = b.hw * Math.abs(o.sx) + pad, hh = b.hh * Math.abs(o.sy) + pad
  let turn = at(0, hh + 24 / geo.s)
  const edge = (geo.size / 2 - 8) / geo.s                    // keep the round handle on the canvas
  if (Math.max(Math.abs(turn[0]), Math.abs(turn[1])) > edge) turn = at(0, hh - 24 / geo.s)
  return { corners: [at(-hw, -hh), at(hw, -hh), at(hw, hh), at(-hw, hh)], top: at(0, hh), turn }
}

function render() {
  if (playing) return
  geo = fit(canvas)
  const { c, m, s, size } = geo
  if (!size) return
  c.clearRect(0, 0, size, size)
  sand(c, m)

  // guides
  c.strokeStyle = '#7d613833'; c.lineWidth = 1
  c.beginPath()
  c.moveTo(m - s, m); c.lineTo(m + s, m); c.moveTo(m, m - s); c.lineTo(m, m + s)
  for (const r of [.5, 1]) { c.moveTo(m + s * r, m); c.arc(m, m, s * r, 0, 7) }
  c.stroke()

  c.lineJoin = c.lineCap = 'round'
  routed()
  if ($('wide').checked && cache.line.length) {
    c.lineWidth = groove / REACH * s; c.strokeStyle = '#8b6c3e38'
    polyline(c, cache.line); c.stroke()
    c.strokeStyle = '#d9730d66'
    for (const l of cache.crowd?.parts || []) { polyline(c, l); c.stroke() }
  }
  if ($('links').checked) {
    if (cache.points) {
      c.setLineDash([1, 5]); c.lineWidth = 1.5; c.strokeStyle = '#7d613899'
      polyline(c, M.thin(approachLine(cache.points), .002)); c.stroke()
    }
    c.setLineDash([4, 5]); c.lineWidth = 1.5; c.strokeStyle = '#7d613899'
    for (const l of cache.links) { polyline(c, l); c.stroke() }
    c.setLineDash([])
  }
  for (const o of objects) {
    c.lineWidth = o === selected ? 2.5 : 2
    for (const { points, copy } of M.worldStrokes(o)) {
      c.strokeStyle = o !== selected ? '#6b4f28' : copy ? '#2857b8aa' : '#2857b8'
      polyline(c, points); c.stroke()
    }
  }
  // parts outside the table get pushed onto the rim
  c.save()
  c.beginPath(); c.rect(0, 0, size, size); c.moveTo(m + s + 1, m); c.arc(m, m, s + 1, 0, 2 * Math.PI); c.clip('evenodd')
  c.strokeStyle = '#c0261a'; c.lineWidth = 3
  if (cache.line.length) { polyline(c, cache.line); c.stroke() }
  c.restore()

  if (cache.line.length) {
    for (const [p, color] of [[cache.line[0], '#2e7d32'], [cache.line.at(-1), '#c0261a']]) {
      c.fillStyle = color; c.beginPath(); c.arc(...px(p), 5, 0, 7); c.fill()
    }
  }

  if (pen) {
    c.strokeStyle = '#2857b8'; c.lineWidth = 2.5
    polyline(c, tool === 'line' && hover ? [...pen, hover] : pen); c.stroke()
  }

  if (selected && tool === 'select') {
    const h = handles(selected)
    c.strokeStyle = '#2857b8'; c.lineWidth = 1
    polyline(c, [...h.corners, h.corners[0]]); c.stroke()
    polyline(c, [h.top, h.turn]); c.stroke()
    c.fillStyle = '#fff'
    for (const p of h.corners) { const [x, y] = px(p); c.fillRect(x - 5, y - 5, 10, 10); c.strokeRect(x - 5, y - 5, 10, 10) }
    c.beginPath(); c.arc(...px(h.turn), 6, 0, 7); c.fill(); c.stroke()
  }
}

// ---------- panel ----------

const HINTS = {
  select: 'Drag to move. Corners resize (Shift: stretch), the round handle turns. Drop files here to import them.',
  draw: 'Draw with your mouse or finger.',
  line: 'Click to set points. Double-click or Enter to finish, Esc to cancel. Shift: 45° steps.',
}

let shownFor = null
function update() {
  autosave()
  render()
  $('hint').textContent = !objects.length && tool === 'select' ? 'Pick a shape, draw, or drop an SVG or picture here.' : HINTS[tool]
  $('undo').disabled = !undoStack.length && !(tool === 'line' && pen)
  $('redo').disabled = !redoStack.length && !taken.length
  $('export').disabled = $('simulate').disabled = !objects.length
  for (const b of tableButtons) b.disabled = sending || !objects.length
  $('hide').checked = options.hide
  $('start').value = options.start
  $('end').value = options.end
  $('groove').value = groove
  $('groove-value').textContent = `${groove} mm`
  $('shortest').disabled = objects.length < 2
  for (const b of document.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', b.dataset.tool === tool)

  $('layers').replaceChildren(...objects.map((o, i) => {
    const li = document.createElement('li')
    li.classList.toggle('on', o === selected)
    const button = (text, cls, label, run, off = false) => {
      const b = document.createElement('button')
      b.textContent = text; b.className = cls; b.title = label; b.disabled = off
      b.onclick = run
      li.append(b)
    }
    const swap = j => () => { const list = [...objects]; [list[i], list[j]] = [list[j], list[i]]; commit(list) }
    button(`${i + 1}. ${o.name}`, 'name', o.name, () => { selected = o; setTool('select') })
    button('↑', 'move', 'Draw earlier', swap(i - 1), i === 0)
    button('↓', 'move', 'Draw later', swap(i + 1), i === objects.length - 1)
    return li
  }))

  $('props').hidden = !selected
  if (selected) {
    const o = selected
    $('prop-title').textContent = o.name
    $('copies').value = o.copies
    $('copies-value').textContent = o.copies
    $('mirror').checked = o.mirror
    $('nest').value = o.nest
    $('nest-value').textContent = o.nest
    $('inner').value = o.inner * 100
    $('inner-value').textContent = `${Math.round(o.inner * 100)}%`
    $('twist').value = o.twist
    $('twist-value').textContent = `${o.twist}°`
    $('nest-more').hidden = o.nest < 2
    $('text-field').hidden = o.kind !== 'text'
    if (o.kind === 'text') {
      if (document.activeElement !== $('text') || $('text').value.slice(0, M.MAX_TEXT) !== o.params.text) $('text').value = o.params.text
      const { missing } = textLines(o.params.text)
      $('text-missing').textContent = missing.length ? `Can't draw: ${missing.join(' ')}` : ''
    }
    // the sliders are built again only for another shape, so dragging one is not interrupted
    const specs = M.SHAPES[o.kind]?.params || {}
    const key = o.kind + objects.indexOf(o)
    if (shownFor !== key) {
      shownFor = key
      $('shape-params').replaceChildren(...Object.entries(specs).map(([name, [, min, max, stepBy, text]]) => {
        const label = document.createElement('label'), out = document.createElement('output'), input = document.createElement('input')
        Object.assign(input, { type: 'range', min, max, step: stepBy })
        input.dataset.param = name
        liveSlider(input, value => M.reshape(selected, name, value))
        label.append(text, out, input)
        return label
      }))
    }
    for (const input of $('shape-params').querySelectorAll('input')) {
      input.value = o.params[input.dataset.param]
      input.previousSibling.textContent = input.value
    }
  } else shownFor = null

  stats()
}

let statsTimer
function stats() {
  clearTimeout(statsTimer)
  statsTimer = setTimeout(() => {
    const el = $('stats')
    if (drag || live) return
    const points = pattern()
    if (!points) return el.replaceChildren()
    const { seconds, length } = timeline(points, 10)
    const b = document.createElement('b')
    b.textContent = `${duration(seconds)} · ${(length / 1000).toFixed(1)} m`
    el.replaceChildren('At 10 mm/s: ', b)
    if (cache.line.some(p => Math.hypot(...p) > 1.001)) {
      const warn = document.createElement('span')
      warn.className = 'warn'
      warn.textContent = 'The red parts are outside the sand. They will be drawn along the edge.'
      el.append(warn)
    }
    cache.crowd ||= crowded(cache.line, groove / REACH)
    if (cache.crowd.share > .05) {
      const warn = document.createElement('span')
      warn.className = 'warn'
      warn.textContent = `About ${Math.round(cache.crowd.share * 100)}% of the lines are closer together than one groove (orange). They will blur.`
      el.append(warn)
    } else cache.crowd.parts = []
    render()
  }, 250)
}
const duration = s => s < 90 ? `${Math.round(s)} s` : s < 5400 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min`

// A slider changes the object while it moves, and adds one history step when it is released.
function liveSlider(input, make) {
  let before = null
  input.oninput = () => { before ||= objects; live = true; change(make(input.type === 'range' ? +input.value : input.value), false) }
  input.onchange = () => {
    live = false
    if (!before) return
    remember(before)
    before = cache = null
    update()
  }
}

// ---------- pointer ----------

const near = (a, b, pixels) => Math.hypot(a[0] - b[0], a[1] - b[1]) * geo.s < pixels

// Which object, and which of its copies, is under the pointer?
function hit(p) {
  let best = 10 / geo.s, found = null
  for (const o of objects) for (const { points, copy } of M.worldStrokes(o)) {
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i], dx = bx - ax, dy = by - ay
      const k = Math.min(1, Math.max(0, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy || 1)))
      const d = Math.hypot(ax + dx * k - p[0], ay + dy * k - p[1])
      if (d <= best) { best = d; found = { o, copy } }
    }
  }
  return found
}

function inFrame(o, p) {
  const b = M.bounds(o.strokes)
  const c = Math.cos(o.rot), s = Math.sin(o.rot), dx = p[0] - o.x, dy = p[1] - o.y
  return Math.abs(dx * c + dy * s) <= b.hw * Math.abs(o.sx) && Math.abs(dy * c - dx * s) <= b.hh * Math.abs(o.sy)
}

function snapAngle(from, to, on) {
  if (!on) return to
  const dx = to[0] - from[0], dy = to[1] - from[1], l = Math.hypot(dx, dy)
  const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4
  return [from[0] + l * Math.cos(a), from[1] + l * Math.sin(a)]
}

canvas.onpointerdown = e => {
  if (e.button) return
  canvas.setPointerCapture(e.pointerId)
  const p = world(e)
  if (tool === 'draw') { pen = [p]; drag = { type: 'draw' }; return }
  if (tool === 'line') {
    if (!pen) pen = [p]
    else {
      const q = snapAngle(pen.at(-1), p, e.shiftKey)
      if (near(q, pen.at(-1), 6)) return finishLine()
      pen.push(q)
    }
    taken = []
    return update()
  }
  if (selected) {
    const h = handles(selected)
    if (near(p, h.turn, 12)) return void (drag = { type: 'turn', o: selected, before: objects, from: Math.atan2(p[1] - selected.y, p[0] - selected.x) })
    if (h.corners.some(q => near(p, q, 12))) return void (drag = { type: 'size', o: selected, before: objects, from: p })
  }
  const found = hit(p) || (selected && inFrame(selected, p) && { o: selected, copy: 0 })
  selected = found ? found.o : null
  if (found) drag = { type: 'move', o: found.o, before: objects, from: p, matrix: M.copiesOf(found.o)[found.copy] }
  update()
}

canvas.onpointermove = e => {
  const p = world(e)
  if (tool === 'line' && pen) { hover = snapAngle(pen.at(-1), p, e.shiftKey); return render() }
  if (!drag) return
  if (drag.type === 'draw') {
    if (!near(p, pen.at(-1), 2)) { pen.push(p); render() }
    return
  }
  const { o } = drag
  let next
  if (drag.type === 'move') {
    // dragging a copy moves the original the matching way
    const [a, b, c, d] = drag.matrix
    const dx = p[0] - drag.from[0], dy = p[1] - drag.from[1]
    let x = o.x + a * dx + c * dy, y = o.y + b * dx + d * dy
    if (Math.abs(x * geo.s) < 7 && Math.abs(y * geo.s) < 7) x = y = 0
    next = { ...o, x, y }
  } else if (drag.type === 'turn') {
    let rot = o.rot + Math.atan2(p[1] - o.y, p[0] - o.x) - drag.from
    if (e.shiftKey) rot = Math.round(rot / (Math.PI / 12)) * Math.PI / 12
    next = { ...o, rot }
  } else {
    const c = Math.cos(o.rot), s = Math.sin(o.rot)
    const local = q => [(q[0] - o.x) * c + (q[1] - o.y) * s, (q[1] - o.y) * c - (q[0] - o.x) * s]
    const a = local(drag.from), b = local(p)
    const limit = v => Math.sign(v || 1) * Math.min(3, Math.max(0.02, Math.abs(v)))
    if (e.shiftKey) next = { ...o, sx: limit(o.sx * b[0] / (a[0] || 1e-6)), sy: limit(o.sy * b[1] / (a[1] || 1e-6)) }
    else {
      const k = Math.hypot(...b) / (Math.hypot(...a) || 1e-6)
      next = { ...o, sx: limit(o.sx * k), sy: limit(o.sy * k) }
    }
  }
  drag.moved = true
  selected = next
  objects = drag.before.map(q => q === o ? next : q)
  cache = null
  render()
}

canvas.onpointerup = canvas.onpointercancel = () => {
  const d = drag
  drag = null
  if (!d) return
  if (d.type === 'draw') {
    const line = M.thin(M.smooth(M.thin(pen, 1.5 / geo.s)), 0.4 / geo.s)
    pen = null
    const long = line.length > 1 && line.some(p => !near(p, line[0], 4))
    if (long) return commit([...objects, M.fromStrokes('Drawing', [line])], null)
    return render()
  }
  if (d.moved) { remember(d.before); cache = null }
  update()
}

canvas.ondblclick = () => { if (tool === 'line') finishLine() }

function finishLine() {
  const line = pen
  pen = hover = null
  taken = []
  if (line?.length > 1) {
    commit([...objects, M.fromStrokes('Lines', [line])], null)
  } else render()
}

function setTool(next) {
  if (tool === 'line' && pen) finishLine()
  taken = []
  tool = next
  if (tool !== 'select') selected = null
  update()
}

// ---------- actions ----------

function add(o) {
  tool = 'select'
  commit([...objects, o], o)
}
const remove = () => selected && commit(objects.filter(o => o !== selected), null)
function duplicate() {
  if (!selected) return
  add({ ...selected, x: selected.x + .08, y: selected.y - .08 })
}

for (const [kind, { name, pattern }] of Object.entries(M.SHAPES)) {
  const b = document.createElement('button')
  b.textContent = name
  b.onclick = () => add(M.shape(kind))
  $(pattern ? 'patterns' : 'shapes').append(b)
}
$('add-text').onclick = () => {
  add(M.textObject('Sand'))
  $('text').focus()
  $('text').select()
}
$('text').maxLength = M.MAX_TEXT
liveSlider($('text'), text => M.retext(selected, text))
for (const b of document.querySelectorAll('[data-tool]')) b.onclick = () => setTool(b.dataset.tool)
liveSlider($('copies'), copies => ({ ...selected, copies }))
liveSlider($('nest'), nest => ({ ...selected, nest }))
liveSlider($('inner'), inner => ({ ...selected, inner: inner / 100 }))
liveSlider($('twist'), twist => ({ ...selected, twist }))
$('mirror').onchange = e => change({ ...selected, mirror: e.target.checked })
$('center').onclick = () => change({ ...selected, x: 0, y: 0 })
$('fit').onclick = () => {
  change(M.fill(selected, .97))
}
$('duplicate').onclick = duplicate
$('delete').onclick = remove
$('undo').onclick = undo
$('redo').onclick = redo
$('shortest').onclick = () => commit(M.shortest(objects))
$('links').onchange = $('wide').onchange = render
$('hide').onchange = e => setOption('hide', e.target.checked)
for (const id of ['start', 'end']) $(id).onchange = e => setOption(id, e.target.value)
$('groove').oninput = e => {
  groove = +e.target.value
  if (cache) cache.crowd = undefined
  try { localStorage.setItem(STORE + '-groove', groove) } catch {}
  update()
}
$('new').onclick = () => {
  if (objects.length && !confirm('Start a new design? You can undo this.')) return
  commit([], null)
}

addEventListener('keydown', e => {
  if (e.target.closest('input:not([type=checkbox], [type=range]), select, dialog')) return
  if (playing) {
    if (e.key === 'Escape') stopPlaying()
    if (e.key === ' ') { e.preventDefault(); $('pause').click() }
    return
  }
  const key = e.key.toLowerCase(), cmd = e.metaKey || e.ctrlKey
  if (cmd && key === 'z') { e.preventDefault(); return e.shiftKey ? redo() : undo() }
  if (cmd && key === 'y') { e.preventDefault(); return redo() }
  if (cmd && key === 'd') { e.preventDefault(); return duplicate() }
  if (cmd) return
  if (e.key === 'Enter' && pen) { e.preventDefault(); return finishLine() }
  if (e.key === 'Escape') { pen = hover = null; taken = []; selected = null; return update() }
  if (e.key === 'Delete' || e.key === 'Backspace') return void remove()
  if (key === 'v') return setTool('select')
  if (key === 'b') return setTool('draw')
  if (key === 'l') return setTool('line')
  const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]
  if (arrow && selected && e.target.type !== 'range') {
    e.preventDefault()
    const by = e.shiftKey ? .05 : .01
    change({ ...selected, x: selected.x + arrow[0] * by, y: selected.y + arrow[1] * by })
  }
})

// ---------- import and export ----------

function download(name, text) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/octet-stream' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
const askName = ext => {
  const name = prompt('File name', localStorage.getItem(STORE + '-name') || 'My pattern')
  const clean = name?.replace(/[\/\\:*?"<>|\x00-\x1f]/g, '-').replace(/^[.\s]+/, '').trim()
  if (!clean) return null
  localStorage.setItem(STORE + '-name', clean)
  return clean + ext
}
$('export').onclick = () => {
  const points = pattern()
  const name = points && askName('.thr')
  if (name) download(name, M.toThr(points))
}
$('save').onclick = () => {
  const name = askName('.sanddesign.json')
  if (name) download(name, M.saveProject(objects, options))
}

async function importFile(file) {
  const name = file.name.replace(/(\.sanddesign)?\.[^.]*$/, '').slice(0, 60) || 'Import'
  if (/\.json$/i.test(file.name)) {
    const design = M.loadProject(await file.text())
    remember()
    options = design.options
    return setObjects(design.objects, null)
  }
  if (/\.thr$/i.test(file.name)) {
    return add(M.fromStrokes(name, [M.patternToStroke(parseThr(await file.text()))]))
  }
  if (/\.svg$/i.test(file.name) || file.type === 'image/svg+xml') {
    const lines = (await readSvgLines(await file.text())).map(l => M.thin(l, 1e-6))
    if (!lines.length) throw new Error('There are no lines in this drawing.')
    return add(M.fill(M.fromStrokes(name, lines), .85))
  }
  if (file.type.startsWith('image/')) return traceDialog(file, name)
  throw new Error('Please choose an SVG, a picture, a .thr file or a saved design.')
}
async function importFiles(files) {
  for (const file of files) {
    try { await importFile(file) } catch (e) { alert(`${file.name}: ${e.message}`) }
  }
}
$('open').onclick = () => $('file').click()
$('file').onchange = e => { const files = [...e.target.files]; e.target.value = ''; importFiles(files) }

addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dropping') })
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('dropping') })
addEventListener('drop', e => {
  e.preventDefault()
  document.body.classList.remove('dropping')
  if (!playing) importFiles([...e.dataTransfer.files])
})

async function traceDialog(file, name) {
  const image = await createImageBitmap(file).catch(() => { throw new Error('This picture can’t be read.') })
  const k = Math.min(1, 420 / Math.max(image.width, image.height))
  const w = Math.max(1, Math.round(image.width * k)), h = Math.max(1, Math.round(image.height * k))
  const work = document.createElement('canvas')
  work.width = w; work.height = h
  const c = work.getContext('2d')
  c.fillStyle = '#fff'; c.fillRect(0, 0, w, h)
  c.drawImage(image, 0, 0, w, h)
  const rgba = c.getImageData(0, 0, w, h).data
  const grey = new Uint8Array(w * h)
  for (let i = 0; i < grey.length; i++) grey[i] = .299 * rgba[i * 4] + .587 * rgba[i * 4 + 1] + .114 * rgba[i * 4 + 2]

  $('trace-threshold').value = autoThreshold(grey)
  $('trace-min').value = 10
  $('trace-invert').checked = false
  $('trace-single').value = ''
  let result = null
  const run = () => {
    const lines = traceImage(grey, w, h, {
      threshold: +$('trace-threshold').value, invert: $('trace-invert').checked,
      single: !!$('trace-single').value, minLength: +$('trace-min').value,
    })
    result = lines.length ? M.fromStrokes(name, lines) : null
    $('trace-add').disabled = !result
    $('trace-info').textContent = lines.length ? `${lines.length} lines` : 'No lines found. Move the darkness limit.'
    const g = fit($('trace-preview'))
    g.c.clearRect(0, 0, g.size, g.size)
    sand(g.c, g.m)
    if (!result) return
    // as large as the table allows
    result = M.fill(result, .9)
    g.c.strokeStyle = '#6b4f28'; g.c.lineWidth = 1.5
    for (const { points } of M.worldStrokes(result)) {
      g.c.beginPath()
      for (const [x, y] of points) g.c.lineTo(g.m + x * g.s, g.m - y * g.s)
      g.c.stroke()
    }
  }
  $('trace').returnValue = ''
  $('trace').showModal()
  run()
  for (const id of ['trace-threshold', 'trace-min', 'trace-invert', 'trace-single']) $(id).oninput = run
  await new Promise(done => { $('trace').onclose = done })
  if ($('trace').returnValue === 'add' && result) add(result)
}

// ---------- drawing on the table ----------

// Only the copy of the editor that the table serves has these buttons. TABLE is set by build.mjs.
let tableButtons = [], sending = false
const ON_TABLE = 'From editor'                     // the pattern's name on the table, replaced each time

// Sends the design with `work`. The buttons are off meanwhile, and problems are shown.
async function send(work) {
  const points = pattern()
  if (!points) return
  sending = true
  update()
  try { await work(encode(points)) } catch (e) { alert(e.message) }
  sending = false
  update()
}

async function drawNow(data) {
  if ((await get('status')).state !== 'idle') {
    if (!confirm('The table is busy. Stop it and draw this now?')) return
    await post('stop')
    for (let i = 0; (await get('status')).state !== 'idle'; i++) {
      if (i > 20) throw new Error('The table did not stop. Please try again.')
      await sleep(300)
    }
  }
  await savePattern(ON_TABLE, data)
  await post('draw', { name: ON_TABLE })
  try { localStorage.setItem(STORE, M.saveProject(objects, options)) } catch {}
  location.assign('/')                            // the table's page shows the progress, with pause and stop
}

async function saveOnTable(data) {
  const name = safeName(prompt('Name on the table', localStorage.getItem(STORE + '-name') || 'My pattern') || '')
  if (!name) return
  const { items } = await get('patterns')
  if (items.some(p => p.name === name)) {
    const now = await get('status')
    if (now.state !== 'idle' && now.pattern === name) throw new Error(`The table is drawing “${name}” right now. Please choose another name.`)
    if (!confirm(`Replace the old “${name}”?`)) return
  }
  await savePattern(name, data)
  localStorage.setItem(STORE + '-name', name)
  alert(`“${name}” is saved on the table.`)
}

if (TABLE) {
  tableButtons = [['save-table', '', 'Save to table', 'Keep this design in the list on the table', saveOnTable],
    ['draw', 'primary', 'Draw in sand', 'Send this design to the table and start drawing', drawNow]].map(([id, className, textContent, title, work]) =>
    Object.assign(document.createElement('button'), { id, className, textContent, title, onclick: () => send(work) }))
  $('export').after(...tableButtons)
}

// ---------- simulation ----------

const player = new Player($('play'))
for (const x of [1, 10, 30, 60, 120, 300, 900]) $('rate').add(new Option(`${x}×`, x))
for (const v of [5, 10, 15, 20, 30]) $('speed').add(new Option(`${v} mm/s`, v))
$('speed').value = 10

function startPlaying() {
  if (pen) finishLine()
  const points = pattern()
  if (!points) return
  const line = timeline(points, +$('speed').value)
  playing = { points, line, time: 0, paused: false, last: null }
  player.groove = groove
  player.load(line)
  // start with a rate that shows the whole drawing in about 20 seconds
  const rates = [...$('rate').options].map(o => +o.value)
  $('rate').value = rates.find(r => line.seconds / r <= 25) || rates.at(-1)
  canvas.hidden = true
  $('play').hidden = $('player').hidden = false
  document.body.classList.add('playing')
  $('pause').textContent = 'Pause'
  requestAnimationFrame(frame)
}
function stopPlaying() {
  playing = null
  canvas.hidden = false
  $('play').hidden = $('player').hidden = true
  document.body.classList.remove('playing')
  update()
}
function frame(now) {
  const p = playing
  if (!p) return
  const passed = p.last === null ? 0 : Math.min(.1, (now - p.last) / 1000)
  p.last = now
  if (!p.paused) p.time = Math.min(p.line.seconds, p.time + passed * $('rate').value)
  player.show(p.time, $('arms').checked)
  const share = p.line.seconds ? p.time / p.line.seconds : 1
  $('scrub').value = Math.round(share * 1000)
  $('hint').textContent = `${p.time < p.line.started ? 'Going to the start · ' : ''}${duration(p.time)} of ${duration(p.line.seconds)} on the real table · ${Math.floor(share * 100)}%`
  if (share >= 1 && !p.paused) { p.paused = true; $('pause').textContent = 'Replay' }
  requestAnimationFrame(frame)
}
$('simulate').onclick = () => playing ? stopPlaying() : startPlaying()
$('close-player').onclick = stopPlaying
$('pause').onclick = () => {
  if (playing.paused && playing.time >= playing.line.seconds) playing.time = 0
  playing.paused = !playing.paused
  $('pause').textContent = playing.paused ? 'Play' : 'Pause'
}
$('scrub').oninput = e => {
  playing.time = e.target.value / 1000 * playing.line.seconds
  playing.paused = true
  $('pause').textContent = 'Play'
}
$('speed').onchange = () => {
  const share = playing.time / (playing.line.seconds || 1)
  playing.line = timeline(playing.points, +$('speed').value)
  playing.time = share * playing.line.seconds
  player.load(playing.line)
}

// ---------- start ----------

new ResizeObserver(() => { if (!playing) render() }).observe($('board'))
try {
  groove = Math.min(10, Math.max(1, +localStorage.getItem(STORE + '-groove') || groove))
  const saved = localStorage.getItem(STORE)
  if (saved) ({ objects, options } = M.loadProject(saved))
} catch {}
update()
