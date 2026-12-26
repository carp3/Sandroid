import { deletePattern, get, loadPattern, post, savePattern, sendFirmware } from './api.js'
import { decode, encode, parseThr, samples, simplify } from './convert.js'
import { $, duration, kb, show, sleep } from './dom.js'
import { measure } from './geometry.js'
import { startSetup } from './setup.js'
import { parseSvg } from './svg.js'
import { paint, place } from './view.js'

let status, settings = {}, patterns = [], failures = 0, updating = false
let livePoints = null, liveName = '', drawnTo = -1

const fail = (el, e) => { el.textContent = e ? e.message : ''; show(el, !!e) }
// Runs an action from a button: no double taps, and problems appear in `where`.
const act = (button, run, where = $('error')) => {
  button.onclick = async () => {
    button.disabled = true
    fail(where)
    try { await run() } catch (e) { fail(where, e) }
    button.disabled = false
  }
}

// ---------- status ----------

const TITLES = { idle: 'Ready', homing: 'Finding the home position…', clearing: 'Clearing the sand…', moving: 'Moving…', testing: 'Motor test', paused: 'Paused' }

function showStatus() {
  const s = status, busy = s.state !== 'idle', drawing = s.progress > 0
  $('title').textContent = s.state === 'drawing' ? s.pattern : TITLES[s.state]
  const left = s.progress > .02 ? duration(s.seconds / s.progress * (1 - s.progress)) + ' left' : ''
  $('detail').textContent = drawing ? [s.state === 'paused' && s.pattern, `${Math.floor(s.progress * 100)}%`, left].filter(Boolean).join(' · ')
    : s.pattern ? `Next: ${s.pattern}` : busy ? '' : s.homed ? 'Choose a pattern below.' : 'The table finds its home position before the first pattern.'
  $('progress').value = s.progress
  show($('progress'), drawing)
  show($('idle-buttons'), !busy)
  show($('busy-buttons'), busy)
  show($('pause'), s.state !== 'testing')
  $('pause').textContent = s.state === 'paused' ? 'Resume' : 'Pause'
  if (s.error) fail($('error'), { message: s.error })
  show($('ball'), s.homed)
  $('ball').style.left = place(s.x) + '%'
  $('ball').style.top = place(-s.y) + '%'
  $('sensor1').textContent = s.sensor1 ? '1' : '0'
  $('sensor2').textContent = s.sensor2 ? '1' : '0'
  $('version').textContent = `Version ${s.version}, running from slot ${s.slot}.`
  $('wifi-info').textContent = s.setup ? 'Not connected to a home network.' : `${s.host}.local · ${s.ip}`
  $('forget').textContent = s.setup ? 'Set up Wi-Fi' : 'Change Wi-Fi'
}

async function showLive() {
  const name = status.pattern
  if (name !== liveName) {
    liveName = name
    drawnTo = -1
    if (name) {
      livePoints = null
      const data = await loadPattern(name).catch(() => null)
      if (liveName !== name) return
      if (data) livePoints = decode(data)
      else liveName = ''                       // try again with the next status
    }
    paint($('live'), livePoints, name ? 0 : Infinity)
  }
  if (name && livePoints && status.point !== drawnTo) paint($('live'), livePoints, drawnTo = status.point)
}

async function poll() {
  if (!document.hidden && !updating) {
    try {
      status = await get('status')
      failures = 0
      showStatus()
      showLive()
    } catch { failures++ }
    const off = failures > 2
    $('online').textContent = off ? 'Not connected' : 'Connected'
    $('online').className = off ? 'off' : ''
  }
  setTimeout(poll, 1000)
}

const refresh = async () => { status = await get('status'); showStatus(); showLive() }
for (const [id, path] of [['home', 'home'], ['clear', 'clear'], ['stretch', 'stretch'], ['stop', 'stop']])
  act($(id), async () => { await post(path); await sleep(200); await refresh() })
act($('pause'), async () => { await post('pause', { on: status.state === 'paused' ? 0 : 1 }); await refresh() })
document.querySelectorAll('[data-jog]').forEach(b => act(b, () => {
  const [motor, degrees] = b.dataset.jog.split(',')
  return post('jog', { motor, degrees })
}))

// ---------- settings ----------

function showSettings() {
  $('speed').value = settings.speed
  $('speed-value').textContent = `${settings.speed} mm/s`
  document.querySelectorAll('[data-setting]').forEach(i => {
    const v = settings[i.dataset.setting]
    if (i.type === 'checkbox') i.checked = v
    else i.value = v
  })
}
async function saveSetting(name, value) {
  fail($('error'))
  try { settings = await post('settings', { [name]: value }) } catch (e) { fail($('error'), e) }
  showSettings()
}
$('speed').oninput = e => { $('speed-value').textContent = `${e.target.value} mm/s` }
$('speed').onchange = e => saveSetting('speed', e.target.value)
document.querySelectorAll('[data-setting]').forEach(i => {
  i.onchange = () => i.type !== 'checkbox' && i.value === '' ? showSettings() : saveSetting(i.dataset.setting, i.type === 'checkbox' ? +i.checked : i.value)
})

act($('reset-motors'), async () => {
  if (!confirm('Stop the table and reset all motor and calibration values? Your patterns and Wi-Fi stay as they are.')) return
  settings = await post('settings/reset-motors')
  showSettings()
}, $('reset-error'))

// ---------- patterns ----------

async function loadPatterns() {
  const r = await get('patterns')
  patterns = r.items.sort((a, b) => a.name.localeCompare(b.name))
  $('patterns').replaceChildren(...patterns.map(p => {
    const row = document.createElement('button'), name = document.createElement('span'), info = document.createElement('small')
    row.className = 'item'
    name.textContent = p.name
    info.textContent = kb(p.size)
    row.append(name, info)
    row.onclick = () => openSaved(p)
    return row
  }))
  show($('empty'), !patterns.length)
  $('storage').textContent = `${kb(r.used)} of ${kb(r.total)} used`
}

let sheetJob = 0
function openSheet({ title = '', name = '', isNew = false, info, main }) {
  fail($('sheet-error'))
  $('sheet-title').textContent = title
  $('name').value = name
  $('sheet-info').textContent = info
  $('sheet-main').textContent = main
  $('sheet-main').disabled = true
  show($('name-field'), isNew)
  show($('sheet-title'), !isNew)
  show($('sheet-delete'), !isNew)
  if (!$('sheet').open) $('sheet').showModal()
  paint($('preview'), null)
  return ++sheetJob
}
const describe = (points, size) => {
  const m = measure(points, settings.speed || 10, settings.stepRate || 600)
  return `About ${duration(m.seconds)} · ${(m.length / 1000).toFixed(1)} m line · ${kb(size)}`
}
const slow = work => sleep(30).then(work)         // lets the browser show the sheet first

async function openSaved(p) {
  const job = openSheet({ title: p.name, info: 'Loading the preview…', main: 'Draw' })
  $('sheet-main').disabled = false
  act($('sheet-main'), async () => { await post('draw', { name: p.name }); $('sheet').close(); scrollTo({ top: 0, behavior: 'smooth' }); await refresh() }, $('sheet-error'))
  act($('sheet-delete'), async () => {
    if (!confirm(`Delete “${p.name}”?`)) return
    await deletePattern(p.name)
    $('sheet').close()
    await loadPatterns()
  }, $('sheet-error'))
  try {
    const points = decode(await loadPattern(p.name))
    if (job !== sheetJob) return
    paint($('preview'), points)
    $('sheet-info').textContent = describe(points, p.size)
  } catch (e) { if (job === sheetJob) fail($('sheet-error'), e) }
}

// Names are limited to 48 bytes in the table's memory.
function safeName(text) {
  let name = text.replace(/[\/\\\x00-\x1f]/g, '-').replace(/^[.\s]+/, '').trim()
  while (new TextEncoder().encode(name).length > 48) name = [...name].slice(0, -1).join('')
  return name
}

$('upload').onclick = () => $('file').click()
$('file').onchange = async e => {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file) return
  const name = safeName(file.name.replace(/\.[^.]*$/, '').replace(/_+/g, ' ')) || 'Pattern'
  const job = openSheet({ name, isNew: true, info: 'Reading the file…', main: 'Save to the table' })
  try {
    const text = await file.text()
    const data = await slow(async () => {
      const isSvg = /\.svg$/i.test(file.name) || /^\s*(<\?xml|<!--|<!doctype svg|<svg)/i.test(text)
      return encode(simplify(isSvg ? await parseSvg(text) : parseThr(text)))
    })
    if (job !== sheetJob) return
    const points = decode(data)
    paint($('preview'), points)
    $('sheet-info').textContent = describe(points, data.byteLength)
    act($('sheet-main'), async () => {
      const name = safeName($('name').value)
      if (!name) throw new Error('Please enter a name.')
      if (patterns.some(p => p.name === name) && !confirm(`Replace the old “${name}”?`)) return
      await savePattern(name, data)
      await loadPatterns()
      $('sheet').close()
    }, $('sheet-error'))
    $('sheet-main').disabled = false
  } catch (e) {
    if (job !== sheetJob) return
    $('sheet-info').textContent = ''
    fail($('sheet-error'), e)
  }
}
$('sheet').onclose = () => { sheetJob++ }
$('sheet').onclick = e => { if (e.target === $('sheet')) $('sheet').close() }
act($('samples'), async () => {
  for (const [name, make] of Object.entries(samples)) await savePattern(name, encode(simplify(make())))
  await loadPatterns()
})

// ---------- Wi-Fi and firmware ----------

act($('forget'), async () => {
  if (status.setup) return location.reload()
  if (!confirm('The table will forget your Wi-Fi and open its own hotspot “Sandroid” again. Continue?')) return
  await post('wifi/forget')
  $('wifi-info').textContent = 'Now connect your phone to the Wi-Fi “Sandroid”.'
})

$('update').onclick = () => $('firmware').click()
$('firmware').onchange = async e => {
  const file = e.target.files[0], text = $('update-text')
  e.target.value = ''
  if (!file) return
  const bytes = new Uint8Array(await file.arrayBuffer())
  const version = new TextDecoder('latin1').decode(bytes).match(/sandroid-firmware ([\w.+-]+)/)?.[1]
  if (bytes[0] !== 0xe9 || !version) { text.textContent = 'This is not a firmware file for the sand table.'; return }
  if (!confirm(`Install version ${version}? The table will stop and restart.`)) return
  const before = status.slot
  updating = true
  $('update').disabled = true
  show($('update-progress'))
  text.textContent = 'Sending… Please keep this page open.'
  try {
    await sendFirmware(file, p => { $('update-progress').value = p })
    text.textContent = 'Restarting…'
    await sleep(4000)
    let now
    for (let i = 0; i < 40 && !now; i++) now = await get('status').catch(() => sleep(1500))
    text.textContent = !now ? 'The table has not come back yet. Reload this page in a minute.'
      : now.slot === before ? 'The new version did not start, so the table went back to the old one.' : `Version ${now.version} is running.`
    if (now && now.slot !== before) setTimeout(() => location.reload(), 2500)   // the page itself may be new too
  } catch (e) { text.textContent = e.message }
  show($('update-progress'), false)
  $('update').disabled = false
  updating = false
}

// ---------- start ----------

async function startTable() {
  show($('setup'), false)
  show($('table'))
  paint($('live'), null)
  poll()
  for (const load of [async () => { settings = await get('settings'); showSettings() }, loadPatterns])
    for (let i = 0; i < 5; i++) try { await load(); break } catch { await sleep(1000) }
}
addEventListener('resize', () => { if (!$('table').hidden) paint($('live'), livePoints, liveName ? status.point : Infinity) })

async function start() {
  for (;;) try { status = await get('status'); break } catch { await sleep(1000) }
  if (!status.setup) return startTable()
  $('skip').onclick = startTable
  startSetup(status.host)
}
start()
