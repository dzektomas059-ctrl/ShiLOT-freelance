import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as esbuild from 'esbuild'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const DOCS = join(ROOT, 'docs')
const JS_DIR = join(DOCS, 'js')
const CSS_DIR = join(DOCS, 'css')
const INDEX_PATH = join(DOCS, 'index.html')
const SW_PATH = join(DOCS, 'sw.js')

const shouldBump = process.argv.includes('--bump')

const jsSourceFiles = readdirSync(JS_DIR)
  .filter(f => f.endsWith('.js') && !f.endsWith('.min.js'))
  .sort()

let indexHtml = readFileSync(INDEX_PATH, 'utf-8')
const verMatch = indexHtml.match(/bundle\.css\?v=(\d+)/)
const currentAssetVer = verMatch ? parseInt(verMatch[1], 10) : 37
const targetAssetVer = shouldBump ? currentAssetVer + 1 : currentAssetVer

if (shouldBump) {
  const verPattern = /\?v=\d+(?=['"])/g
  const dateStr = new Date().toISOString().slice(0, 10)
  indexHtml = indexHtml
    .replace(/(css\/bundle\.css)\?v=\d+/, `$1?v=${targetAssetVer}`)
    .replace(/(\.\/js\/app\.min\.js)\?v=\d+/, `$1?v=${targetAssetVer}`)
    .replace(/var APP_VERSION = '[^']*'/, `var APP_VERSION = 'v${targetAssetVer}-${dateStr}'`)
  writeFileSync(INDEX_PATH, indexHtml, 'utf-8')

  for (const file of jsSourceFiles) {
    const srcPath = join(JS_DIR, file)
    const src = readFileSync(srcPath, 'utf-8')
    const updated = src.replace(/(\.\/[a-z0-9-]+\.min\.js)\?v=\d+/gi, `$1?v=${targetAssetVer}`)
    if (updated !== src) {
      writeFileSync(srcPath, updated, 'utf-8')
    }
  }
}

await esbuild.build({
  entryPoints: [join(CSS_DIR, 'styles.css')],
  outfile: join(CSS_DIR, 'bundle.css'),
  bundle: false,
  minify: true,
  loader: { '.css': 'css' },
})

for (const file of jsSourceFiles) {
  const base = file.replace(/\.js$/, '')
  await esbuild.build({
    entryPoints: [join(JS_DIR, file)],
    outfile: join(JS_DIR, `${base}.min.js`),
    bundle: false,
    minify: true,
    format: 'esm',
    target: 'es2022',
  })
}

const allJsFiles = readdirSync(JS_DIR)
  .filter(f => f.endsWith('.js'))
  .map(f => `./js/${f}`)
  .sort()

const allCssFiles = readdirSync(CSS_DIR)
  .filter(f => f.endsWith('.css'))
  .map(f => `./css/${f}`)
  .sort()

const staticFiles = [
  './',
  './index.html',
  './icons/favicon.ico',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './manifest.json',
]

const precache = [...staticFiles, ...allCssFiles, ...allJsFiles]
let sw = readFileSync(SW_PATH, 'utf-8')

if (shouldBump) {
  const swVerMatch = sw.match(/var CACHE = '(shilot-v)(\d+)'/)
  if (swVerMatch) {
    const nextSwVer = parseInt(swVerMatch[2], 10) + 1
    sw = sw.replace(/var CACHE = 'shilot-v\d+'/, `var CACHE = '${swVerMatch[1]}${nextSwVer}'`)
  }
}

const precacheStr = precache.map(p => `  '${p}',`).join('\n')
sw = sw.replace(/var PRECACHE = \[[\s\S]*?\]/, `var PRECACHE = [\n${precacheStr}\n]`)
writeFileSync(SW_PATH, sw, 'utf-8')

console.log(
  `Built ${allCssFiles.length} CSS and ${jsSourceFiles.length} JS min bundles (v${targetAssetVer}), updated sw.js PRECACHE (${precache.length} entries)`
)
