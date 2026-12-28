const timeout = ms => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal }

async function call(method, path, body, ms = 8000, own = method !== 'GET') {
  let answer
  try {
    answer = await fetch('/api/' + path, { method, body, signal: timeout(ms), headers: own ? { 'X-Sandroid': '1' } : {} })
  } catch {
    throw new Error('The table does not answer. Is it switched on?')
  }
  if (!answer.ok) throw new Error(await answer.text() || 'Something went wrong.')
  return answer
}

export const get = async (path, ms, own) => (await call('GET', path, undefined, ms, own)).json()
export const post = async (path, values = {}) => (await call('POST', path, new URLSearchParams(values))).json()
const patternPath = name => 'patterns/' + encodeURIComponent(name)

// Names are limited to 48 bytes in the table's memory.
export function safeName(text) {
  let name = text.replace(/[\/\\\x00-\x1f]/g, '-').replace(/^[.\s]+/, '').trim()
  while (new TextEncoder().encode(name).length > 48) name = [...name].slice(0, -1).join('')
  return name
}
export const loadPattern = async name => (await call('GET', patternPath(name), undefined, 30000)).arrayBuffer()
export const savePattern = (name, data) => call('PUT', patternPath(name), new Blob([data]), 60000)
export const deletePattern = name => call('DELETE', patternPath(name))

// Is the finished table at this address? Used while it changes from the hotspot to the home network.
// Looking up a .local name can take more than 5 seconds.
export async function isReady(base) {
  try {
    const r = await fetch(base + '/api/hello', { signal: timeout(8000), cache: 'no-store' })
    const h = await r.json()
    return h.name === 'sandroid' && !h.setup
  } catch { return false }
}

// fetch() can't report progress while sending.
export function sendFirmware(file, onProgress) {
  return new Promise((done, failed) => {
    const x = new XMLHttpRequest()
    x.open('POST', '/api/update')
    x.setRequestHeader('X-Sandroid', '1')
    x.upload.onprogress = e => onProgress(e.loaded / e.total)
    x.onload = () => x.status === 200 ? done() : failed(new Error(x.responseText || 'The update did not work.'))
    x.onerror = () => failed(new Error('The connection was lost. The table keeps the old version.'))
    x.send(file)
  })
}
