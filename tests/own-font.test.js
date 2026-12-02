// La tipografía va en el propio sitio: ninguna página pide la fuente a Google.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('la fuente Inter se sirve desde public/fonts y se declara con font-display: swap', () => {
  assert.ok(existsSync(new URL('../public/fonts/inter-latin-wght-normal.woff2', import.meta.url)))
  assert.ok(statSync(new URL('../public/fonts/inter-latin-wght-normal.woff2', import.meta.url)).size < 80000, 'solo el subconjunto latino, variable')
  assert.ok(existsSync(new URL('../public/fonts/Inter-LICENSE.txt', import.meta.url)), 'la licencia viaja con la fuente')
  const css = read('src/index.css')
  assert.match(css, /@font-face\s*\{[^}]*font-family: 'Inter'[^}]*font-display: swap[^}]*\/fonts\/inter-latin-wght-normal\.woff2/s)
})

test('el HTML no habla con Google ni precarga una fuente que la portada no usa', () => {
  const html = read('index.html')
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic/)
  assert.doesNotMatch(html, /rel="preload"[^>]*font/, 'la portada usa su propia tipografía; Inter se descarga solo en las pantallas de la app')
  assert.match(read('src/public-home.css') + read('src/index.css'), /Segoe UI/, 'la portada declara su propia familia')
})
