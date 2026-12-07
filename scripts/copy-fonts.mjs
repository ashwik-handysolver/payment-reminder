// Copies the self-hosted WOFF2 files from the fontsource dev packages into /public/fonts
// under stable names (so index.html can preload them). Run after upgrading a font package:
//   node scripts/copy-fonts.mjs
import { copyFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const nm = resolve('node_modules')
const out = resolve('public/fonts')
mkdirSync(out, { recursive: true })

const FILES = [
  // UI + numbers: Hanken Grotesk, variable wght 100–900.
  [
    '@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2',
    'hanken-grotesk-latin.woff2',
  ],
  [
    '@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-ext-wght-normal.woff2',
    'hanken-grotesk-latin-ext.woff2',
  ],
  // Hanken Grotesk has no ₹ glyph; IBM Plex Sans supplies that one character (unicode-range).
  [
    '@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-latin-ext-wght-normal.woff2',
    'ibm-plex-sans-rupee.woff2',
  ],
  // Display: Newsreader, variable opsz 6–72 + wght 200–800.
  [
    '@fontsource-variable/newsreader/files/newsreader-latin-opsz-normal.woff2',
    'newsreader-latin.woff2',
  ],
  // Mono: IBM Plex Mono 400/500 (identifiers only).
  [
    '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2',
    'ibm-plex-mono-400.woff2',
  ],
  [
    '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2',
    'ibm-plex-mono-500.woff2',
  ],
]

for (const [from, to] of FILES) copyFileSync(resolve(nm, from), resolve(out, to))
console.log(`Copied ${String(FILES.length)} fonts to ${out}`)
