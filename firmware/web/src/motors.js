import { get, post } from './api.js'
import { $, show, sleep } from './dom.js'

const NAMES = [['Lower arm', 'motor 1, right side', 'Shoulder'], ['Upper arm', 'motor 2, left side', 'Elbow']]
const STATES = { idle: 'Ready', homing: 'Finding the home position…', clearing: 'Clearing the sand…', moving: 'Moving…', drawing: 'Drawing…', paused: 'A drawing is paused.', testing: 'Testing' }
const WHY = { sensor: 'Stopped: the sensor saw the tab', done: 'Finished', stopped: 'Stopped', 'no contact': 'Stopped: lost contact with this page' }
let perDegree = 34, failures = 0, shownError = ''

const complain = text => { $('error').textContent = text; show($('error'), !!text) }
const attempt = async work => { complain(''); try { await work() } catch (e) { complain(e.message) } }

const cards = NAMES.map(([name, where, sensor], i) => {
  const el = $('card').content.firstElementChild.cloneNode(true), q = s => el.querySelector(s)
  q('h2').append(name, ' ', Object.assign(document.createElement('small'), { textContent: where }))
  el.querySelectorAll('.pick').forEach(p => p.querySelectorAll('input').forEach(x => { x.name = p.dataset.of + i }))
  const value = of => +el.querySelector(`[data-of=${of}] :checked`).value
  const speed = q('[type=range]'), box = q('[type=checkbox]')
  const label = () => { q('output').textContent = `${speed.value} steps/s · ${(speed.value / perDegree).toFixed(1)}°/s` }
  const go = () => attempt(() => post('test/go', { motor: i + 1, speed: speed.value * value('dir'), degrees: value('far'), stopOnSensor: +box.checked }))
  let running = false
  const live = () => { if (running && value('far') === 0) go() }     // changes count at once while it turns without an end
  speed.oninput = label
  speed.onchange = box.onchange = live
  el.querySelectorAll('[data-of=dir] input').forEach(x => { x.onchange = live })
  q('.go').onclick = go
  q('.halt').onclick = () => attempt(() => post('test/stop', { motor: i + 1 }))
  $('cards').append(el)
  label()
  return (m, free) => {
    running = !!m?.run
    q('.go').disabled = !m || !free
    q('.sensor').classList.toggle('on', !!m?.sensor)
    q('.sensor b').textContent = `${sensor} sensor: ${!m ? '–' : m.sensor ? 'blocked' : 'free'}`
    q('.sensor small').textContent = m?.seen ? `Seen ${m.seen}×` + (m.width ? `, last ${(m.width / perDegree).toFixed(1)}° wide` : '') : ''
    q('.live').textContent = !m ? '' : running ? `Turning at ${Math.abs(m.speed)} steps/s` : WHY[m.why] ?? ''
    label()
  }
})

const stopAll = () => attempt(() => post('test/stop'))
$('stop-all').onclick = stopAll
$('home').onclick = () => attempt(() => post('home'))
addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) stopAll() } }, true)
addEventListener('keyup', e => { if (e.code === 'Space') e.preventDefault() }, true)

function update(s) {
  perDegree = s.perDegree
  const free = s.state === 'idle' || s.state === 'testing'
  $('state').textContent = STATES[s.state] + (free || s.state === 'homing' ? '' : ' Stop it before you test a motor.')
  if (s.state === 'idle' && s.homed) $('state').textContent = 'Ready. The home position is known.'
  $('home').disabled = !free
  cards.forEach((card, i) => card(s.motors[i], free))
  if (s.error !== shownError) complain(shownError = s.error)
}

// These questions also tell the table that the page is still there. A hidden page stops asking, so the motors stop.
async function watch() {
  if (!document.hidden) {
    try { update(await get('test', 1500, true)); failures = 0 } catch { failures++ }
    const off = failures > 2
    $('online').textContent = off ? 'Not connected' : 'Connected'
    $('online').className = off ? 'off' : ''
    if (off) cards.forEach(card => card())
  }
  await sleep(250)
  watch()
}
watch()
