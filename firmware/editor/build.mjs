// Packs the editor into one file. `npm run build` writes dist/index.html for your website.
// The firmware's build (../web/build.mjs) calls bundle(true) for the copy on the table,
// which also has the "Draw in sand" button. The pattern code is shared with the table's own page.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { build } from '../web/node_modules/esbuild/lib/main.js'

const here = new URL('.', import.meta.url).pathname

export async function bundle(table = false) {
  const { outputFiles } = await build({
    entryPoints: [here + 'src/app.js', here + 'src/style.css'], outdir: 'out', write: false,
    bundle: true, minify: true, format: 'iife', target: ['es2020', 'safari15'], legalComments: 'none',
    define: { TABLE: String(table) },
  })
  const file = end => outputFiles.find(f => f.path.endsWith(end)).text.trim()
  return readFileSync(here + 'src/index.html', 'utf8')
    .replace('<link rel="stylesheet" href="style.css">', () => `<style>${file('.css')}</style>`)
    .replace('<script type="module" src="app.js"></script>', () => `<script>${file('.js').replaceAll('</script', '<\\/script')}</script>`)
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const html = await bundle()
  mkdirSync(here + 'dist', { recursive: true })
  writeFileSync(here + 'dist/index.html', html)
  console.log(`dist/index.html: ${(html.length / 1024).toFixed(1)} KB`)
}
