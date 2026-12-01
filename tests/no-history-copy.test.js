// La web no cuenta su historia: nada de «módulos anteriores», «curso anterior» ni de dónde salió el avance.
// El historial vive en los documentos (README, A1_UNIFICACION.md…), no en las pantallas.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const FORBIDDEN = [
  /módulos? anteriores?/i, /módulos? antiguos?/i, /módulos? previos?/i, /curso anterior/i, /avance anterior/i,
  /Antes en:/, /Reconocido de tu/, /Reconocimos/, /teoría reconocida/i, /migración de la fase/i, /sin la fase 2/i,
]

function files(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : /\.(jsx?|json)$/.test(name) ? [path] : []
  })
}
// Quita comentarios (// y /* */) para revisar solo el texto que puede llegar a la pantalla.
const withoutComments = text => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1')

test('ningún texto de la web habla de módulos o cursos anteriores', () => {
  const found = []
  for (const file of files(new URL('../src', import.meta.url).pathname)) {
    const text = file.endsWith('.json') ? readFileSync(file, 'utf8') : withoutComments(readFileSync(file, 'utf8'))
    for (const pattern of FORBIDDEN) if (pattern.test(text)) found.push(`${file.split('/src/')[1]}: ${pattern}`)
  }
  assert.deepEqual(found, [])
})
