export const $ = id => document.getElementById(id)
export const show = (el, on = true) => { el.toggleAttribute('hidden', !on) }      // pictures have no .hidden
export const sleep = ms => new Promise(r => setTimeout(r, ms))
export const kb = bytes => bytes < 1024 * 1000 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
export function duration(seconds) {
  const m = Math.round(seconds / 60)
  return m < 1 ? 'less than a minute' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`
}
