// A pretend table for working on the web page: npm run dev, then open http://localhost:8080
// Start with SETUP=1 to see the Wi-Fi setup. There the password "wrongpass" is refused, and with
// "dropout" the hotspot disappears at once, like on phones that change to the home Wi-Fi early.
import { createServer } from 'node:http'
import { bundle, bundleEditor } from './build.mjs'
import { decode, encode, samples, simplify } from './src/convert.js'
import { walk } from './src/geometry.js'

let setup = !!process.env.SETUP, offUntil = 0, booted = Date.now(), slot = 'A', version = '1.0.1'
const FAST = 40                                  // draws this many times faster than the real table
const files = new Map(process.env.EMPTY || setup ? [] : Object.entries(samples).map(([n, f]) => [n, Buffer.from(encode(simplify(f())))]))
const settings = { speed: 10, clearFirst: false, stepRate: 200, reverse1: false, reverse2: false, offset1: 0, offset2: 0, backlash1: 0, backlash2: 0, light: true, calibrated: !!process.env.CALIBRATED }
const idle = () => ({ state: 'idle', x: at.x, y: at.y, progress: 0, point: 0, seconds: 0, pattern: '' })
let at = { x: .4, y: .5 }, homed = false, job = null, paused = false, wifi = { state: 'idle', error: '', host: 'sandroid', ip: '' }

function draw(name) {
  const path = []
  walk(decode(files.get(name).buffer.slice(files.get(name).byteOffset, files.get(name).byteOffset + files.get(name).length)), (x, y, i) => path.push([x, y, i]), 1)
  job = { state: 'drawing', pattern: name, path, k: 0 }
}
const short = state => { job = { state, path: Array.from({ length: 60 * FAST }, (_, i) => [at.x * (1 - i / 60 / FAST), at.y * (1 - i / 60 / FAST), 0]), k: 0, pattern: '' } }
setInterval(() => {
  if (!job || paused || job.arms) return
  job.k += settings.speed * FAST / 10
  if (job.k >= job.path.length) { job = null; homed = true } else [at.x, at.y] = job.path[job.k | 0]
}, 100)
const status = () => ({
  ...idle(), ...(job && { state: paused ? 'paused' : job.state, pattern: job.pattern, x: at.x, y: at.y,
    ...(job.state === 'drawing' && { progress: job.k / job.path.length, point: job.path[job.k | 0][2], seconds: job.k / settings.speed }) }),
  homed: homed || job?.state === 'drawing', sensor1: Date.now() / 3000 % 2 > 1, sensor2: false, error: '', setup, host: wifi.host, ip: setup ? '' : '192.168.1.50', version, slot, uptime: (Date.now() - booted) / 1000 | 0, memory: 180000,
})

// ---------- calibration: arms that were put together wrong by 7 and -23 degrees ----------
const arms = { real: [0, 0], wrong: [7, -23], goal: null, wait: 0 }
function turn(d1, d2) {
  const start = Date.now(), wait = arms.wait
  arms.wait = 0
  job = { state: wait ? 'homing' : 'moving', path: [], k: 0, pattern: '', arms: true }
  const mine = job
  setTimeout(() => { if (job === mine) job.state = 'moving' }, wait)
  setTimeout(() => {
    if (job !== mine) return
    if (arms.goal) { arms.real = arms.goal.map((g, i) => g + arms.wrong[i] - settings['offset' + (i + 1)]); arms.goal = null; homed = true }
    else arms.real = [arms.real[0] + d1, arms.real[1] + d2]
    job = null
  }, wait + 600)
}

// ---------- motor test ----------
const perDegree = 33.9648, spins = [0, 1].map(() => ({ run: false, speed: 0, pos: 0, sensor: false, seen: 0, width: 0, why: '', left: 0, stop: false }))
let lastSign = 0
const halt = (m, why) => { if (m.run) Object.assign(m, { run: false, speed: 0, why }) }
setInterval(() => spins.forEach((m, i) => {
  if (Date.now() - lastSign > 2000) halt(m, 'no contact')
  if (!m.run) return
  let d = m.speed / 50
  if (m.left) { d = Math.sign(d) * Math.min(Math.abs(d), m.left); m.left -= Math.abs(d) }
  m.pos += d
  const angle = ((m.pos / perDegree % 360) + 360) % 360, was = m.sensor
  m.sensor = Math.abs(angle - [45, 90][i]) < 6.5
  if (m.sensor && !was) { m.seen++; if (m.stop) halt(m, 'sensor') }
  if (was && !m.sensor) m.width = Math.round(13 * perDegree)
  if (m.run && m.left === 0 && !m.endless) halt(m, 'done')
}), 20)
const testing = () => spins.some(m => m.run)

createServer(async (req, res) => {
  if (Date.now() < offUntil) return req.destroy()
  const chunks = []
  for await (const c of req) chunks.push(c)
  const body = Buffer.concat(chunks), url = new URL(req.url, 'http://x'), form = Object.fromEntries(new URLSearchParams(body.length < 2000 ? body.toString() : ''))
  const json = v => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(v)) }
  const refuse = (code, text) => { res.statusCode = code; res.end(text) }
  if (req.method !== 'GET' && !req.headers['x-sandroid']) return refuse(403, 'The X-Sandroid header is missing.')
  const name = url.pathname.startsWith('/api/patterns/') && decodeURIComponent(url.pathname.slice(14))
  if (name) {
    if (req.method === 'PUT') { files.set(name, body); return json({}) }
    if (req.method === 'DELETE') { files.delete(name); return json({}) }
    return files.has(name) ? res.end(files.get(name)) : refuse(404, 'This pattern does not exist any more.')
  }
  switch (`${req.method} ${url.pathname}`) {
    case 'GET /': res.setHeader('content-type', 'text/html'); return res.end(await bundle())
    case 'GET /editor': res.setHeader('content-type', 'text/html'); return res.end(await bundleEditor())
    case 'GET /calibrate': res.setHeader('content-type', 'text/html'); return res.end(await bundle('calibrate'))
    case 'GET /test': res.setHeader('content-type', 'text/html'); return res.end(await bundle('motors'))
    case 'GET /api/test':
      if (req.headers['x-sandroid']) lastSign = Date.now()
      return json({ state: job ? status().state : testing() ? 'testing' : 'idle', homed, error: '', perDegree, motors: spins.map(({ run, speed, pos, sensor, seen, width, why }) => ({ run, speed: Math.round(speed), pos: Math.round(pos), sensor, seen, width, why })) })
    case 'POST /api/test/go': {
      if (job) return refuse(409, 'The table is busy. Stop it first.')
      lastSign = Date.now(); homed = false
      Object.assign(spins[form.motor - 1], { run: true, speed: +form.speed, left: form.degrees * perDegree, endless: +form.degrees === 0, stop: form.stopOnSensor === '1', why: '' })
      return json({})
    }
    case 'POST /api/test/stop': if (+form.motor) halt(spins[form.motor - 1], 'stopped'); else { spins.forEach(m => halt(m, 'stopped')); job = null; paused = false } return json({})
    case 'GET /api/status': return json(status())
    case 'GET /api/hello': res.setHeader('access-control-allow-origin', '*'); return json({ name: 'sandroid', setup })
    case 'GET /api/settings': return json(settings)
    case 'POST /api/settings':
      for (const [k, v] of Object.entries(form)) settings[k] = typeof settings[k] === 'boolean' ? v === '1' : +v
      return json(settings)
    case 'POST /api/settings/reset-motors':
      job = null
      Object.assign(settings, { stepRate: 200, reverse1: false, reverse2: false, offset1: 0, offset2: 0, backlash1: 0, backlash2: 0, calibrated: false })
      return json(settings)
    case 'GET /api/patterns': return json({ used: 16384 + [...files.values()].reduce((a, f) => a + f.length, 0), total: 1441792, items: [...files].map(([n, f]) => ({ name: n, points: f.readUInt32LE(4), length: f.readUInt32LE(8), size: f.length })) })
    case 'POST /api/draw': spins.forEach(m => halt(m, 'stopped')); draw(form.name); paused = false; return json({})
    case 'POST /api/home': spins.forEach(m => halt(m, 'stopped')); short('homing'); return json({})
    case 'POST /api/clear': short('clearing'); return json({})
    case 'POST /api/jog': turn(...(form.motor === '1' ? [+form.degrees, 0] : [0, +form.degrees])); return json({})
    case 'POST /api/pose':
      if (job) return refuse(409, 'The table is busy. Stop it first.')
      arms.wait = form.home === '1' || !homed ? 2000 : 0; arms.goal = [+form.angle1, +form.angle2]; turn(0, 0); return json({})
    case 'POST /api/nudge':
      if (job || !homed) return refuse(409, 'The table is busy, or it does not know its home position yet.')
      settings['offset' + form.motor] -= +form.degrees; turn(...(form.motor === '1' ? [+form.degrees, 0] : [0, +form.degrees])); return json({})
    case 'GET /api/arms': return json(arms.real)
    case 'POST /api/stop': job = null; paused = false; return json({})
    case 'POST /api/pause': paused = form.on === '1'; return json({})
    case 'GET /api/networks': return json({ scanning: false, items: [{ ssid: 'Home', rssi: -50 }, { ssid: 'Home', rssi: -80 }, { ssid: 'Neighbour <b>', rssi: -82 }] })
    case 'GET /api/wifi': return json(wifi)
    case 'POST /api/wifi':
      wifi = { state: 'trying', error: '', ssid: form.ssid, host: form.host, ip: '' }
      if (form.password === 'dropout') { offUntil = Infinity; return json({}) }
      setTimeout(() => {
        if (form.password === 'wrongpass') return Object.assign(wifi, { state: 'failed', error: 'The password seems to be wrong.' })
        Object.assign(wifi, { state: 'ok', ip: 'localhost:' + (process.env.PORT || 8080) })
        setTimeout(() => { offUntil = Date.now() + 5000; setup = false }, 3000)
      }, 2000)
      return json({})
    case 'POST /api/wifi/forget': setup = true; return json({})
    case 'POST /api/update': slot = slot === 'A' ? 'B' : 'A'; version = '0.2.0'; offUntil = Date.now() + 6000; return json({})
  }
  refuse(404, 'Not found')
}).listen(process.env.PORT || 8080, '127.0.0.1', () => console.log('http://localhost:' + (process.env.PORT || 8080)))
