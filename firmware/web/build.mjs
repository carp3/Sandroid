// Packs each page in src/ into one minified, compressed file: dist/<name>.html.gz.
// The design editor lives in ../editor and becomes dist/editor.html.gz.
import { build } from 'esbuild'
import zopfli from '@gfx/zopfli'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const here = new URL('.', import.meta.url).pathname
const pages = { index: ['app.js', 'style.css'], motors: ['motors.js', 'motors.css'], calibrate: ['calibrate.js', 'calibrate.css'] }

export async function bundle(page = 'index') {
  const [script, style] = pages[page]
  const { outputFiles } = await build({
    entryPoints: [here + 'src/' + script, here + 'src/' + style], outdir: 'out', write: false,
    bundle: true, minify: true, format: 'iife', target: ['es2020', 'safari15'], legalComments: 'none',
  })
  const file = end => outputFiles.find(f => f.path.endsWith(end)).text.trim()
  const html = readFileSync(`${here}src/${page}.html`, 'utf8')
    .replace(/<!--[^]*?-->/g, '').replace(/\s*\n\s*/g, ' ').replace(/> </g, '><').trim()
  return html
    .replace(`<link rel="stylesheet" href="${style}">`, () => `<style>${file('.css')}</style>`)
    .replace(`<script type="module" src="${script}"></script>`, () => `<script>${file('.js').replaceAll('</script', '<\\/script')}</script>`)
}

export const bundleEditor = async () => (await import('../editor/build.mjs')).bundle(true)

if (process.argv[1] === new URL(import.meta.url).pathname) {
  mkdirSync(here + 'dist', { recursive: true })
  for (const name of [...Object.keys(pages), 'editor']) {
    const page = name === 'editor' ? await bundleEditor() : await bundle(name), out = `${here}dist/${name}.html.gz`
    // Write only when the page changed, so the firmware isn't rebuilt for nothing.
    let old = ''
    try { old = existsSync(out) ? gunzipSync(readFileSync(out)).toString() : '' } catch {}
    if (old !== page) writeFileSync(out, await zopfli.gzipAsync(Buffer.from(page), { numiterations: 50 }))
    console.log(`Web page ${name}: ${(page.length / 1024).toFixed(1)} KB, compressed ${(readFileSync(out).length / 1024).toFixed(1)} KB`)
  }
}
