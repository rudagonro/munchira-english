// Unidad 0 · portada por temas: qué tarjetas de tema se muestran y cómo se abre cada una.
// Solo reorganiza el contenido que ya existe (content/a1/unit0.json y el banco de tarjetas): no hay textos de lección nuevos.
import { UNIT0, UNIT0_PASS_SCORE, unit0VocabularySets } from '../data/a1Starter.js'

/** Grupos del banco que tienen su propio tema en la portada (y no se repiten en «Vocabulario»). */
export const CALENDAR_TOPICS = Object.freeze({ dias: 'days', meses: 'months' })
/** Bloque de Números que se abre como tema propio. */
export const YEARS_BLOCK = 'years'

/**
 * Grupos de «Tus primeras palabras» que tienen tarjeta propia en la portada
 * (sin días ni meses, que ya son temas). `id` es el valor de «?tema=…».
 */
export const VOCAB_TOPICS = Object.freeze([
  { id: 'colores', key: 'colors', emoji: '🎨' },
  { id: 'cuerpo', key: 'body', emoji: '🧑' },
  { id: 'casa', key: 'house', emoji: '🏠' },
  { id: 'transporte', key: 'transport', emoji: '🚌' },
  { id: 'saludos', key: 'greetings', emoji: '👋' },
  { id: 'familia', key: 'family', emoji: '👨‍👩‍👧' },
  { id: 'ropa', key: 'clothes', emoji: '👕' },
  { id: 'comida', key: 'food', emoji: '🍽️' },
])

const VOCAB_BY_ID = Object.freeze(Object.fromEntries(VOCAB_TOPICS.map(topic => [topic.id, topic])))
/** Alias de las claves del banco («colors» → «colores») por si llega un enlace con esa forma. */
const TOPIC_ALIASES = Object.freeze(Object.fromEntries(VOCAB_TOPICS.map(topic => [topic.key, topic.id])))

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`

/** Grupos que se ven en el tema «Vocabulario» (sin días ni meses, que tienen tema propio). */
export function vocabularyTopicSets() {
  const calendar = new Set(Object.values(CALENDAR_TOPICS))
  return unit0VocabularySets().filter(set => !calendar.has(set.key))
}

/** Bloques del tema «Números» (sin los años, que tienen tema propio). */
export function numberTopicBlocks() { return UNIT0.numbers.blocks.filter(block => block.id !== YEARS_BLOCK) }

/** Bloque de los años, si existe en el contenido. */
export function yearsBlock() { return UNIT0.numbers.blocks.find(block => block.id === YEARS_BLOCK) ?? null }

/** Grupo del banco para «Días» o «Meses». */
export function calendarSet(topic) { return unit0VocabularySets().find(set => set.key === CALENDAR_TOPICS[topic]) ?? null }

/** Grupo del banco para una tarjeta de vocabulario («colores», «cuerpo»…). */
export function vocabTopicSet(topic) {
  const id = TOPIC_ALIASES[topic] ?? topic
  const meta = VOCAB_BY_ID[id]
  return meta ? vocabularyTopicSets().find(set => set.key === meta.key) ?? null : null
}

/**
 * Tarjetas de la portada, en el orden de estudio. `emoji` es el respaldo mientras no haya imagen propia
 * (`image`, vacía por ahora: las imágenes nuevas esperan aprobación).
 * Cada grupo de «Tus primeras palabras» es una tarjeta del mismo tamaño; no hay contenedor con chips.
 */
export function unit0Topics() {
  const numbers = numberTopicBlocks().reduce((n, block) => n + block.items.length + (block.contrast?.length ?? 0), 0)
  const years = yearsBlock()
  const topics = [
    { id: 'abecedario', title: UNIT0.alphabet.title, summary: count(UNIT0.alphabet.letters.length, 'letra', 'letras'), emoji: '🔤' },
    { id: 'numeros', title: UNIT0.numbers.title, summary: count(numbers, 'tarjeta', 'tarjetas'), emoji: '🔢' },
    ...Object.keys(CALENDAR_TOPICS).map(id => {
      const set = calendarSet(id)
      return set && { id, title: set.title, summary: count(set.cards.length, 'tarjeta', 'tarjetas'), emoji: id === 'dias' ? '📅' : '🗓️' }
    }),
    years && { id: 'anos', title: years.title, summary: count(years.items.length, 'ejemplo', 'ejemplos'), emoji: '⏳' },
    ...VOCAB_TOPICS.map(({ id, key, emoji }) => {
      const set = vocabularyTopicSets().find(item => item.key === key)
      return set && { id, title: set.title, summary: count(set.cards.length, 'tarjeta', 'tarjetas'), emoji }
    }),
  ]
  return topics.filter(Boolean).map(topic => ({ image: null, ...topic }))
}

export const UNIT0_TOPIC_IDS = Object.freeze(unit0Topics().map(topic => topic.id))

/** Temas que se pueden abrir, incluido «?tema=vocabulario» (enlace antiguo, con pestañas). */
export const UNIT0_OPEN_IDS = Object.freeze([...UNIT0_TOPIC_IDS, 'vocabulario'])

/** Tarjeta del cuestionario: se abre como los demás temas, con «#cuestionario» o «?tema=cuestionario». */
export function unit0QuizTopic() {
  return { id: 'cuestionario', title: 'Cuestionario', summary: `${count(UNIT0.quiz.length, 'pregunta', 'preguntas')} · meta: ${UNIT0_PASS_SCORE}%`, emoji: '✅' }
}

function resolveTopicId(value) {
  if (!value) return null
  const id = TOPIC_ALIASES[value] ?? value
  return UNIT0_OPEN_IDS.includes(id) ? id : null
}

/**
 * Tema abierto según la dirección: «?tema=numeros» o «?tema=colores», o un enlace antiguo con ancla
 * («#abecedario», «#vocabulario»). Devuelve null (solo la portada) si no hay tema o no existe.
 */
function fromHash(hash = '') {
  try { return decodeURIComponent(hash.replace(/^#/, '')) } catch { return '' }
}

/**
 * El cuestionario se abre como los demás temas: «#cuestionario» (enlace de la tarjeta y de «quizPath»)
 * o «?tema=cuestionario». No es un tema de UNIT0_OPEN_IDS.
 */
export function isQuizOpen(search = '', hash = '') {
  if (new URLSearchParams(search).get('tema') === 'cuestionario') return true
  return fromHash(hash) === 'cuestionario'
}

export function openTopic(search = '', hash = '') {
  if (isQuizOpen(search, hash)) return null
  const fromQuery = new URLSearchParams(search).get('tema')
  if (fromQuery) return resolveTopicId(fromQuery)
  return resolveTopicId(fromHash(hash))
}
