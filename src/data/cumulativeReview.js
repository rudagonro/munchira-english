// Repaso acumulado (plan de Rubén, 28 nov 2026): al volver otro día después de aprobar la Unidad N y antes
// de empezar la N+1, un repaso corto de palabras de las Unidades 0..N. Más peso a lo recién aprendido y a
// lo que el alumno ha fallado. Solo reglas puras: sin red ni React, para poder probarlas.
import cycle from '../../content/cycles/A1.json' with { type: 'json' }
import { unit0VocabularySets } from './a1Starter.js'

export const CUMULATIVE_REVIEW_PATH = '/repaso-acumulado'
export const CUMULATIVE_REVIEW_SIZE = 12
export const CUMULATIVE_REVIEW_MIN = 10
export const CUMULATIVE_REVIEW_MAX = 15

const tidySpanish = text => String(text ?? '').split('|').map(part => part.trim()).filter(Boolean).join(', ')

/** Palabras de una unidad A1 (0 = banco de tarjetas de la Unidad 0) con su clave estable unidad:índice. */
export function unitWords(unit) {
  if (unit === 0) {
    return unit0VocabularySets().flatMap(set => set.cards.map(card => ({
      key: `0:${card.index}`, unit: 0, index: card.index, english: card.en, spanish: tidySpanish(card.es),
    })))
  }
  const practice = cycle.modules.find(module => module.order === unit)?.practice
  return (practice?.vocab ?? []).map((word, index) => ({
    key: `${unit}:${index}`, unit, index, english: word.en, spanish: tidySpanish(word.es),
  }))
}

/** Todas las palabras de las Unidades 0..lastUnit, sin repetir la misma palabra inglesa. */
export function cumulativePool(lastUnit) {
  const seen = new Set()
  const words = []
  for (let unit = 0; unit <= Math.min(Math.max(lastUnit, 0), 8); unit++) {
    for (const word of unitWords(unit)) {
      const id = word.english.trim().toLowerCase()
      if (!word.english || seen.has(id)) continue
      seen.add(id)
      words.push(word)
    }
  }
  return words
}

/** Peso de una palabra: la última unidad pesa más y, sobre todo, lo que se ha fallado. */
export function reviewWeight(word, lastUnit, history = new Map()) {
  const distance = lastUnit - word.unit
  const recency = distance <= 0 ? 6 : distance === 1 ? 3 : 1
  const h = history.get(word.key)
  const wrong = Number(h?.incorrect ?? 0)
  const right = Number(h?.correct ?? 0)
  const failed = wrong > 0 ? (wrong > right ? 6 : 3) : 0
  return recency * (1 + failed)
}

function hashSeed(text) {
  let h = 2166136261
  for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) }
  return h >>> 0
}
function rng(seed) {
  let a = hashSeed(seed)
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Elige entre 10 y 15 palabras (12 por defecto) de las Unidades 0..lastUnit con muestreo ponderado sin
 * reemplazo. `history`: Map clave → { correct, incorrect } del repaso guardado. `hasAudio`: solo entran
 * palabras con MP3 de ElevenLabs. `seed`: el mismo alumno y día ven el mismo repaso si recargan.
 */
export function pickCumulativeReview({ lastUnit, history = new Map(), size = CUMULATIVE_REVIEW_SIZE, seed = '', hasAudio = () => true } = {}) {
  if (!Number.isInteger(lastUnit) || lastUnit < 0) return []
  const count = Math.min(Math.max(size, CUMULATIVE_REVIEW_MIN), CUMULATIVE_REVIEW_MAX)
  const random = rng(`${seed}|${lastUnit}`)
  const ranked = cumulativePool(lastUnit)
    .filter(word => hasAudio(word.english))
    .map(word => ({ word, rank: Math.pow(random() || Number.MIN_VALUE, 1 / reviewWeight(word, lastUnit, history)) }))
    .sort((a, b) => b.rank - a.rank)
    .map(({ word }) => word)
  // Hasta la mitad del repaso son palabras que el alumno ha fallado; el resto, muestreo ponderado.
  const failed = ranked.filter(word => Number(history.get(word.key)?.incorrect ?? 0) > 0).slice(0, Math.floor(count / 2))
  const chosen = new Set(failed.map(word => word.key))
  const rest = ranked.filter(word => !chosen.has(word.key)).slice(0, count - failed.length)
  const picked = new Set([...chosen, ...rest.map(word => word.key)])
  return ranked.filter(word => picked.has(word.key))
}

/** Última unidad aprobada de A1 (0..8) según el resumen del curso, o null si aún no hay ninguna. */
export function lastCompletedUnit(summary) {
  const done = (summary?.units ?? []).filter(unit => unit.status === 'completed').map(unit => unit.number)
  if (done.length) return Math.max(...done)
  return summary?.unit0?.cleared ? 0 : null
}

/** Texto y destino del paso siguiente después del repaso. */
export function afterReview(lastUnit) {
  if (lastUnit >= 8) return { cta: 'Ir al examen final de A1 →', path: '/cursos/A1/examen-final' }
  return { cta: `Empezar la Unidad ${lastUnit + 1} →`, path: `/cursos/A1/unidad/${lastUnit + 1}` }
}

export function reviewScope(lastUnit) {
  return lastUnit === 0 ? 'la Unidad 0' : `las Unidades 0 a ${lastUnit}`
}
