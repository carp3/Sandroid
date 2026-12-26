// First start: choose the home Wi-Fi, then follow the table to its new address.
import { get, isReady, post } from './api.js'
import { $, show, sleep } from './dom.js'

const form = $('wifi-form'), OTHER = '\n'
let networks = []

export function startSetup(host) {
  form.host.value = host
  show($('setup'))
  $('show-password').onchange = e => { form.password.type = e.target.checked ? 'text' : 'password' }
  $('rescan').onclick = () => search(true)
  form.onsubmit = e => { e.preventDefault(); prepare() }
  $('connect').onclick = connect
  $('back').onclick = () => problem('')
  $('copy').onclick = copyAddress
  form.host.oninput = () => { $('host-hint').textContent = `http://${form.host.value}.local` }
  form.host.oninput()
  search(false)
  resume()
}

// The page may have been closed or reloaded while the table was connecting.
async function resume() {
  const r = await get('wifi').catch(() => null)
  if (r?.state === 'failed') problem(r.error)
  else if (r?.state === 'trying' || r?.state === 'ok') follow(r.ssid, r.host)
}

const chosen = () => $('networks').querySelector('input:checked')?.value

function list() {
  const old = chosen()
  $('networks').replaceChildren(...[...networks.map(n => [n.ssid, n.rssi > -60 ? 'strong' : n.rssi > -75 ? 'good' : 'weak']), [OTHER, '']]
    .map(([ssid, signal]) => {
      const row = document.createElement('label'), input = document.createElement('input')
      const name = document.createElement('span'), info = document.createElement('small')
      row.className = 'item'
      Object.assign(input, { type: 'radio', name: 'network', value: ssid, checked: ssid === old })
      input.onchange = () => { show($('ssid-field'), ssid === OTHER); (ssid === OTHER ? form.ssid : form.password).focus() }
      name.textContent = ssid === OTHER ? 'Other network' : ssid
      info.textContent = signal
      row.append(input, name, info)
      return row
    }))
}

async function search(rescan) {
  $('rescan').disabled = true
  $('rescan').textContent = 'Searching…'
  list()
  for (let i = 0; i < 15; i++) {
    const r = await get('networks' + (rescan && !i ? '?rescan' : '')).catch(() => null)
    if (r && !r.scanning) {
      const best = new Map()
      for (const n of r.items) if (n.ssid && !(best.get(n.ssid)?.rssi > n.rssi)) best.set(n.ssid, n)
      networks = [...best.values()].sort((a, b) => b.rssi - a.rssi)
      if (networks.length || i > 3) break
    }
    await sleep(1000)
  }
  list()
  $('rescan').disabled = false
  $('rescan').textContent = 'Search again'
}

function problem(text) {
  show(form); show($('joining'), false)
  $('wifi-error').textContent = text
  show($('wifi-error'), !!text)
  if (text) $('wifi-error').scrollIntoView({ block: 'center' })
}

function tell(title, text) { $('join-title').textContent = title; $('join-text').textContent = text }

const network = () => chosen() === OTHER ? form.ssid.value : chosen()

// iPhones show this page in a login window and close it as soon as they leave the hotspot.
// Nothing can be shown after that, so say everything important before connecting.
function prepare() {
  const n = form.password.value.length
  if (!network()) return problem('Please choose a network.')
  if (n && n < 8) return problem('The password must have 8 to 63 characters.')
  problem('')
  show(form, false); show($('joining')); show($('before')); show($('spinner'), false); show($('by-hand'), false)
  $('copy').textContent = 'Copy address'
  showAddress(form.host.value)
  $('address').removeAttribute("href")         // it leads nowhere before the table is connected
  tell('Before you connect', 'Your phone may close this page in a moment. That is normal. Wait half a minute, check that your phone is on your home Wi-Fi, then open this address in your browser:')
  scrollTo(0, 0)
}

// The modern clipboard needs https, which the table doesn't have.
function copyAddress() {
  const range = document.createRange(), selection = getSelection()
  range.selectNodeContents($('address'))
  selection.removeAllRanges()
  selection.addRange(range)
  const ok = document.execCommand('copy')
  if (ok) selection.removeAllRanges()           // otherwise it stays selected, to copy it by hand
  $('copy').textContent = ok ? 'Copied' : 'Please copy it by hand'
}

async function connect() {
  const ssid = network(), host = form.host.value
  try { await post('wifi', { ssid, password: form.password.value, host }) } catch (e) { return problem(e.message) }
  follow(ssid, host)
}

function showAddress(host, ip) {
  const link = (a, url) => { a.href = a.textContent = url }
  link($('address'), `http://${host}.local`)
  show($('address-ip'), !!ip)
  if (ip) link($('address-ip').querySelector('a'), `http://${ip}`)
}

// The hotspot moves to the channel of the router while the table connects. Many phones then change
// to the home Wi-Fi at once and never hear how it went. So look at the old and the new address together.
async function follow(ssid, host) {
  const places = [], ready = new Set()
  let connected = false, silent = 0, over = false
  const watch = async url => {
    places.push(url)
    while (!over && !await isReady(url)) await sleep(1000)
    ready.add(url)
  }
  show(form, false); show($('joining')); show($('before'), false); show($('spinner'))
  showAddress(host)
  show($('by-hand'), false)
  $('home-ssid').textContent = ssid
  tell(`Connecting to ${ssid}…`, 'This takes up to half a minute.')

  const askHotspot = async () => {
    const r = await get('wifi', 2500).catch(() => null)
    if (!r) { silent++; return }
    silent = 0
    if (r.state === 'ok' && !connected) {
      connected = true
      watch(`http://${r.ip}`)
      showAddress(host, r.ip)
    }
    return r.state === 'failed' && r.error
  }
  watch(`http://${host}.local`)
  watch(`http://${host}`)                       // many routers know the short name too
  while (!ready.size) {
    const error = await askHotspot()
    if (error) { over = true; return problem(error) }
    if (connected) tell('Connected! The table is restarting…', 'This page tries to open your table by itself.')
    else if (silent > 1) tell('Looking for your table…', 'This page tries to open your table by itself.')
    if (connected || silent > 1) show($('by-hand'))
    await sleep(1000)
  }
  over = true
  await sleep(1000)                             // the first address in the list is the nicest one
  location.replace(places.find(p => ready.has(p)))
}
