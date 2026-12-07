import { readFileSync, writeFileSync, readdirSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const SW_PATH = join(__dirname, 'docs', 'sw.js')
const JS_DIR = join(__dirname, 'docs', 'js')
const CSS_DIR = join(__dirname, 'docs', 'css')

const jsFiles = readdirSync(JS_DIR)
  .filter(f => f.endsWith('.js'))
  .map(f => './js/' + f)
  .sort()

const cssFiles = readdirSync(CSS_DIR)
  .filter(f => f.endsWith('.css'))
  .map(f => './css/' + f)
  .sort()

const staticFiles = [
  './',
  './index.html',
  './icons/favicon.ico',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './manifest.json'
]

const precache = [...staticFiles, ...cssFiles, ...jsFiles]

let sw = readFileSync(SW_PATH, 'utf-8')

const versionMatch = sw.match(/var CACHE = '(shilot-v)(\d+)'/)
if (versionMatch) {
  const prefix = versionMatch[1]
  const currentVer = versionMatch[2]
  const escPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  sw = sw.replace(
    new RegExp(escPrefix + currentVer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
    prefix + (parseInt(currentVer, 10) + 1)
  )
}

const precacheStr = precache.map(p => "  '" + p + "',").join('\n')
sw = sw.replace(
  /var PRECACHE = \[[\s\S]*?\]/,
  'var PRECACHE = [\n' + precacheStr + '\n]'
)

writeFileSync(SW_PATH, sw, 'utf-8')
console.log('Updated sw.js: cache bumped, PRECACHE includes', cssFiles.length, 'CSS and', jsFiles.length, 'JS files')
