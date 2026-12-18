// La web se descarga por partes: la portada y el acceso no cargan las lecciones, el panel docente ni el examen final.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { dirname, resolve, join } from 'node:path'

const root = new URL('..', import.meta.url).pathname
const HEAVY = [/content\/cycles\/A1\.json$/, /content\/a1\/card-bank\.json$/, /content\/a1\/unit0\.json$/, /content\/a1\/final-exam\.json$/, /data\/a1Course\.js$/, /data\/a1Starter\.js$/, /pages\/TeacherPanel\.jsx$/, /pages\/A1FinalExam\.jsx$/, /content\/a2\/final-exam\.json$/, /pages\/A2FinalExam\.jsx$/, /pages\/ReviewerMode\.jsx$/]

function resolveFile(from, spec) {
  if (!spec.startsWith('.')) return null
  const base = resolve(dirname(from), spec)
  return [base, `${base}.js`, `${base}.jsx`, `${base}.json`, join(base, 'index.js'), join(base, 'index.jsx')].find(file => existsSync(file) && /\.\w+$/.test(file)) ?? null
}

/** Todo lo que el navegador carga al abrir la web (solo importaciones estáticas; las dinámicas son las partes aparte). */
function eagerGraph(entry) {
  const seen = new Set([entry]); const queue = [entry]
  while (queue.length) {
    const file = queue.shift()
    if (!/\.jsx?$/.test(file)) continue
    const source = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    for (const match of source.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'"\n]*?from\s+['"]([^'"]+)['"]|(?:^|\n)\s*import\s+['"]([^'"]+)['"]/g)) {
      const target = resolveFile(file, match[1] ?? match[2])
      if (target && !seen.has(target)) { seen.add(target); queue.push(target) }
    }
  }
  return [...seen]
}

test('lo que se carga siempre no incluye el contenido de A1 ni las pantallas pesadas', () => {
  const eager = eagerGraph(join(root, 'src/main.jsx')).map(file => file.replace(root, ''))
  const heavy = eager.filter(file => HEAVY.some(pattern => pattern.test(file)))
  assert.deepEqual(heavy, [], 'estas piezas deben cargarse solo al visitar su pantalla (React.lazy en App.jsx)')
})

test('cada pantalla pesada se carga bajo demanda y tiene su pantalla de carga', () => {
  const app = readFileSync(join(root, 'src/App.jsx'), 'utf8')
  for (const name of ['Layout', 'AppHome', 'CycleModules', 'TeacherPanel', 'CurriculumLesson', 'A1FinalExam', 'A2FinalExamReview', 'ReviewerMode', 'ReviewerUnit', 'AdminUsers', 'Inbox', 'StaffInbox', 'CumulativeReview', 'Diagnostic', 'ModuleView']) {
    assert.match(app, new RegExp(`const ${name} = lazyPage\\(`), `${name} debe ser perezosa`)
  }
  assert.match(app, /<Suspense fallback=/)
  assert.doesNotMatch(app, /^import (Layout|AppHome|TeacherPanel|CurriculumLesson) /m)
})

test('si falta un archivo tras publicar una versión nueva, la página se recarga una sola vez', () => {
  const app = readFileSync(join(root, 'src/App.jsx'), 'utf8')
  assert.match(app, /munchira-chunk-reload/)
  assert.match(app, /window\.location\.reload\(\)/)
})
