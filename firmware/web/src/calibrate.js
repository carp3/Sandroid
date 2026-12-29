import { get, post } from './api.js'
import { $, show, sleep } from './dom.js'

// Degrees counter-clockwise seen from above, 0 = right with the USB socket towards you.
const PILLARS = [15, 75, 135, 195, 255, 315], TARGET = 255      // the pillar next to the USB socket
const name = (arm, text) => Object.assign(document.createElement('b'), { className: ['', 'orange', 'blue'][arm], textContent: text ?? (arm === 1 ? 'lower arm' : 'upper arm') })

// arm: which one the buttons move. left: the direction that moves its tip to the left in the picture.
const STEPS = [
  {
    title: 'Get ready', at: [TARGET, TARGET + 90], next: 'Start',
    text: ['Take off the ball and the tray, so you can see the arms. Turn the table until the ', name(0, 'USB socket'), ' faces you. The green pillar is the one next to it.'],
    tip: 'Keep hands and cables away from the arms. They will turn by themselves.',
  }, {
    title: 'Do they turn left?', at: [150, 60], next: 'Both are right',
    text: ['Tap ↺ for each arm. Seen from above, it must turn like the arrow. If not, tap ', name(0, 'Wrong way'), '.'],
    tip: 'Next, the table finds its home position. Both arms turn together, for up to a minute.',
  }, {
    title: 'Lower arm to the pillar', at: [TARGET, TARGET + 90], arm: 1, left: -1, next: 'It points there',
    text: ['Point the ', name(1), ' at the green pillar. From above, the middle gear, the elbow screw and the pillar must be in one line.'],
    tip: 'The upper arm may point anywhere. That is the next step.',
  }, {
    title: 'Upper arm to the pillar', at: [TARGET, TARGET], arm: 2, left: -1, next: 'It points there',
    text: ['Point the tip of the ', name(2), ' at the same pillar. Both arms must form one straight line.'],
    tip: 'Very far off? Move the small belt by one tooth. That turns the arm by 18°.',
  }, {
    title: 'Check the centre', at: [TARGET, TARGET - 180], arm: 2, left: 1, next: 'Finish',
    text: ['The magnet must be exactly above the middle of the gear. If not, move the ', name(2), ' a tiny bit.'],
    tip: 'It needs a big change? Go back and check the lower arm again.',
  }, {
    title: 'Done', at: [TARGET, TARGET - 180], next: 'Back to the table',
    text: ['Everything is saved. Put the tray and the ball back on.'],
    tip: 'Do this again if you take off the small belt, or if drawings look bent.',
  },
]
const STATES = { homing: 'Finding the home position…', moving: 'Moving…', drawing: 'The table is drawing.', clearing: 'The table is clearing the sand.', paused: 'A drawing is paused.', testing: 'A motor test is running.' }

let step = 0, status, before, waiting = 0, sending = false, stopped = false, failures = 0, shownError = ''
const complain = text => { $('error').textContent = text; show($('error'), !!text) }
const svg = (tag, attributes) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attributes) e.setAttribute(k, attributes[k]); return e }

for (const a of PILLARS) {
  const g = svg('g', { transform: `rotate(${-a})` })
  g.append(svg('rect', { x: 84, y: -3, width: 11, height: 6, rx: 1.5 }))
  if (a === TARGET) { g.firstChild.classList.add('target'); g.append(svg('circle', { cx: 91, r: 9 })) }
  $('pillars').append(g)
}
$('guide').setAttribute('transform', `rotate(${-TARGET})`)
$('dots').append(...STEPS.slice(1).map(() => document.createElement('li')))

const free = () => status?.state === 'idle' && !sending
function buttons() {
  const busy = !free()
  $('next').disabled = busy
  $('back').disabled = busy
  document.querySelectorAll('#directions button, #undo').forEach(b => { b.disabled = busy })
  // Taps are added up while the arm still moves.
  $('left').disabled = $('right').disabled = !status?.homed || !(status.state === 'idle' || status.state === 'moving')
  show($('stop'), !!status && status.state !== 'idle')
  show($('back'), !$('stop').hidden ? false : step > 0 && step < STEPS.length - 1)
  const off = failures > 2, text = STATES[status?.state]
  $('online').textContent = off ? 'Not connected' : text ?? 'Connected'
  $('online').className = off ? 'off' : text ? 'busy' : ''
}

function showStep(focus) {
  const s = STEPS[step], [a1, a2] = s.at
  $('title').textContent = s.title
  $('text').replaceChildren(...s.text)
  $('tip').textContent = s.tip
  $('next').textContent = s.next
  $('lower').style.transform = `rotate(${-a1}deg)`
  $('upper').style.transform = `rotate(${a1 - a2}deg)`
  $('upper').classList.toggle('faded', s.arm === 1)
  show($('guide'), step === 2 || step === 3)
  show($('turns'), step === 1)
  show($('sides'), !!s.arm)
  // The arrows sit at the tip that moves: the elbow, the magnet at the pillar, or the magnet in the centre.
  const tip = [0, 0, 41, 74, 0][step] ?? 0, r = -TARGET * Math.PI / 180
  $('sides').setAttribute('transform', `translate(${tip * Math.cos(r)} ${tip * Math.sin(r)})`)
  show($('directions'), step === 1)
  show($('nudge'), !!s.arm)
  show($('undo'), !!before && step > 1)
  ;[...$('dots').children].forEach((d, i) => d.classList.toggle('on', i < step))
  buttons()
  if (focus) { $('title').focus({ preventScroll: true }); scrollTo(0, 0) }
}

// Sends a command, then waits until the arms stand still.
async function run(work) {
  if (sending) return false
  sending = true
  stopped = false
  complain('')
  buttons()
  let good = true
  try {
    await work()
    do { await sleep(200); await ask() } while (status.state !== 'idle')
    if (status.error) throw new Error(status.error)
  } catch (e) { complain(e.message); good = false }
  sending = false
  buttons()
  return good && !stopped
}
const pose = (n, home) => run(() => post('pose', { angle1: STEPS[n].at[0], angle2: STEPS[n].at[1], home: +home }))

async function go(to) {
  const from = step
  step = to
  showStep(true)
  // Step 2 always finds home first: the direction test may have moved the arms.
  if (STEPS[to].arm && !(await pose(to, to === 2)) && from < to) { step = from; showStep() }
}

$('next').onclick = async () => {
  if (step === STEPS.length - 1) { location.href = '/'; return }
  complain('')
  try {
    if (step === 0) before = await get('settings')
    if (step === STEPS.length - 2) await post('settings', { calibrated: 1 })
  } catch (e) { return complain(e.message) }
  go(step + 1)
}
$('back').onclick = () => { complain(''); go(step - 1) }
$('stop').onclick = async () => { waiting = 0; stopped = true; complain(''); try { await post('stop'); await ask() } catch (e) { complain(e.message) } }

async function nudge(side) {
  const { arm, left } = STEPS[step]
  waiting += side * left * +document.querySelector('[name=far]:checked').value
  if (sending) return
  while (waiting && STEPS[step].arm === arm) {
    const degrees = Math.max(-30, Math.min(30, waiting))
    waiting -= degrees
    if (!await run(() => post('nudge', { motor: arm, degrees }))) waiting = 0
  }
}
$('left').onclick = () => nudge(1)
$('right').onclick = () => nudge(-1)

document.querySelectorAll('[data-turn]').forEach(b => { b.onclick = () => run(() => post('jog', { motor: b.dataset.turn, degrees: 30 })) })
document.querySelectorAll('[data-swap]').forEach(b => {
  b.onclick = () => run(async () => {
    const key = 'reverse' + b.dataset.swap, now = await get('settings')
    await post('settings', { [key]: +!now[key] })
    await post('jog', { motor: b.dataset.swap, degrees: 30 })      // show the new direction at once
  })
})
$('undo').onclick = async () => {
  if (!confirm('Go back to the values from before this calibration?')) return
  const { offset1, offset2, reverse1, reverse2, calibrated } = before
  if (await run(() => post('settings', { offset1, offset2, reverse1: +reverse1, reverse2: +reverse2, calibrated: +calibrated }))) { step = 0; before = null; showStep(true) }
}

async function ask() {
  status = await get('status', 3000)
  if (status.error && status.error !== shownError && !sending && step) complain(status.error)
  shownError = status.error
  buttons()
}
async function watch() {
  if (!document.hidden) {
    try { if (!sending) await ask(); failures = 0 } catch { failures++ }
    buttons()
  }
  setTimeout(watch, 700)
}
showStep()
watch()
