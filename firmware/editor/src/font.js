// A small font made of single lines, drawn for this editor: every letter is one groove, not an outline.
// A letter is its width, then its strokes. A stroke is a row of points, two characters each:
// x from 0, and y in base 36 with the baseline at 4, small letters up to a (10) and capitals up to e (14).
// "~" rounds the corners of a stroke; a point that is there twice stays sharp.
import { smooth } from './model.js'

const GLYPHS = {
  A: '6 043e64 1757', B: '6 ~040e0e5e59090969640404', C: '6 ~6c6e0e046466', D: '6 ~040e0e6e640404',
  E: '5 5e0e0454 0949', F: '5 5e0e04 0949', G: '6 ~6c6e0e0464696939', H: '6 040e 646e 0969', I: '0 040e',
  J: '4 ~4e48440407', K: '6 040e 6e08 2a64', L: '5 0e0454', M: '8 040e488e84', N: '6 040e646e',
  O: '6 ~3e0e04646e3e', P: '6 ~040e0e6e6808', Q: '7 ~3e0e04646e3e 4673', R: '6 ~040e0e6e6808 3864',
  S: '6 ~6c6e0e0969640406', T: '6 0e6e 3e34', U: '6 ~0e070464676e', V: '6 0e346e', W: '8 0e244b648e',
  X: '6 0e64 046e', Y: '6 0e396e 3934', Z: '6 0e6e0464',
  a: '5 ~585a0a045456 5a54', b: '5 0e04 ~080a5a540406', c: '5 ~595a0a045455', d: '5 5e54 ~585a0a045456',
  e: '5 ~0757575a0a045455', f: '3 ~3e1e1b14 0a3a', g: '5 ~585a0a045456 ~5a53500001', h: '5 0e04 ~070a5a5754',
  i: '0 0a04 0c0d', j: '2 ~2a232000 2c2d', k: '4 0e04 4a06 1744', l: '0 0e04', m: '8 0a04 ~070a4a4744 ~474a8a8784',
  n: '5 0a04 ~070a5a5754', o: '5 ~2a0a04545a2a', p: '5 0a00 ~080a5a540406', q: '5 5a50 ~585a0a045456',
  r: '3 0a04 ~070a3a', s: '4 ~494a0a0747440405', t: '3 ~1d161434 0a3a', u: '5 ~0a07045457 5a54', v: '4 0a244a',
  w: '8 0a2449648a', x: '4 0a44 044a', y: '4 0a25 4a00', z: '4 0a4a0444', ß: '5 ~040b0e4e4a2a2a5a5424',
  0: '5 ~2e0e04545e2e', 1: '2 0c2e24', 2: '5 ~0c0e5e5a040454', 3: '6 ~0c0e5e59292969640406', 4: '6 4e0767 4e44',
  5: '5 ~5e0e0e0a0a5a540405', 6: '5 ~5c5e0e04545a0a07', 7: '5 0e5e14', 8: '6 ~3e0e0969640409696e3e', 9: '5 ~0604545e0e08585b',
  '.': '0 0405', ',': '1 1503', '!': '0 0e07 0405', '?': '5 ~0c0e5e592927 2425', "'": '0 0e0b', '"': '2 0e0b 2e2b',
  '-': '3 0838', '+': '4 0848 2a26', ':': '0 0405 090a', '/': '4 044e', '&': '6 ~641b1e4e4b08044468',
  '(': '2 ~2e0b0724', ')': '2 ~0e2b2704', '♥': '6 ~3b3e0e0a34346a6e3e3b',
}
const ALIKE = { '’': "'", '‘': "'", '“': '"', '”': '"', '„': '"', '–': '-', '—': '-', '❤': '♥', ẞ: 'ß' }

// Accents, centred on x = 2 and placed above small letters.
const MARKS = {
  '\u0308': '0c0d 4c4d', '\u0301': '1c3e', '\u0300': '1e3c', '\u0302': '0c2e4c', '\u0303': '~0c1e3c4e',
  '\u030a': '~2c0c0f4f4c2c', '\u030c': '0e2c4e', '\u0327': '~24220200',
}

const parse = (text, dx = 0, dy = 0) => text.split(' ').map(s => {
  const line = (s.replace('~', '').match(/../g)).map(([x, y]) => [parseInt(x, 36) + dx, parseInt(y, 36) - 4 + dy])
  return s[0] === '~' ? smooth(line, 3) : line
})

const HEIGHT = 10, GAP = 2.4, SPACE = 4

// Text as lines around 0, with capitals 1 high. `missing` has the characters that the font can't draw.
export function textLines(text) {
  const lines = [], missing = new Set()
  let x = 0
  for (const char of text.normalize('NFC')) {
    if (/\s/.test(char)) { x += SPACE; continue }
    const plain = ALIKE[char] || char
    const [letter, ...marks] = GLYPHS[plain] ? [plain] : plain.normalize('NFD')
    if (!GLYPHS[letter] || marks.some(m => !MARKS[m])) { missing.add(char); continue }
    const [width, ...strokes] = GLYPHS[letter].split(' ')
    // an accent takes the place of the dot on i and j
    const kept = marks.length && 'ij'.includes(letter) ? strokes.slice(0, 1) : strokes
    lines.push(...parse(kept.join(' '), x))
    const up = letter >= 'A' && letter <= 'Z' ? 4 : 0
    for (const m of marks) lines.push(...parse(MARKS[m], x + width / 2 - 2, m === '\u0327' ? 0 : up))
    x += +width + GAP
  }
  const middle = (x - GAP) / 2
  return { lines: lines.map(l => l.map(([a, b]) => [(a - middle) / HEIGHT, (b - HEIGHT / 2) / HEIGHT])), missing: [...missing] }
}
