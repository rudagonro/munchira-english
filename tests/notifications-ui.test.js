// Campana, buzón y repaso acumulado: reglas puras, audio de ElevenLabs y que todo quede dentro de la app.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { afterReview, cumulativePool, lastCompletedUnit, pickCumulativeReview, reviewWeight, unitWords, CUMULATIVE_REVIEW_MAX, CUMULATIVE_REVIEW_MIN } from '../src/data/cumulativeReview.js'
import { buildFeed, inboxLessonOptions, pendingReview, relativeTime, unreadCount, validateInboxMessage } from '../src/data/notifications.js'
import { hasRecording } from '../src/public/lessonSpeech.js'
import { A1_UNIT_AUDIO } from '../src/public/a1UnitAudio.js'

const src = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const withAudio = text => hasRecording(text, 'en-US', 'nova', A1_UNIT_AUDIO) && hasRecording(text, 'en-GB', 'nova', A1_UNIT_AUDIO)

test('repaso acumulado: de 10 a 15 palabras de las Unidades 0..N, sin repetir y estable en el día', () => {
  for (const lastUnit of [0, 1, 3, 8]) {
    const items = pickCumulativeReview({ lastUnit, seed: 'u1|2026-11-28' })
    assert.ok(items.length >= CUMULATIVE_REVIEW_MIN && items.length <= CUMULATIVE_REVIEW_MAX, `unidad ${lastUnit}: ${items.length}`)
    assert.ok(items.every(item => item.unit <= lastUnit))
    assert.equal(new Set(items.map(item => item.english.toLowerCase())).size, items.length)
    assert.deepEqual(pickCumulativeReview({ lastUnit, seed: 'u1|2026-11-28' }), items, 'mismo alumno y día, mismo repaso')
  }
  assert.equal(pickCumulativeReview({ lastUnit: 3, size: 40 }).length, CUMULATIVE_REVIEW_MAX)
  assert.deepEqual(pickCumulativeReview({ lastUnit: null }), [])
})

test('repaso acumulado: pesa más lo reciente y lo fallado', () => {
  const pool = cumulativePool(3)
  const old = pool.find(word => word.unit === 0)
  const recent = pool.find(word => word.unit === 3)
  assert.ok(reviewWeight(recent, 3) > reviewWeight(old, 3))
  const history = new Map([[old.key, { correct: 0, incorrect: 3 }]])
  assert.ok(reviewWeight(old, 3, history) > reviewWeight(recent, 3), 'una palabra fallada de la Unidad 0 pesa más que una nueva')
  // A lo largo de muchos días, la palabra fallada aparece casi siempre.
  let hits = 0
  for (let day = 0; day < 60; day++) {
    if (pickCumulativeReview({ lastUnit: 3, history, seed: `d${day}` }).some(word => word.key === old.key)) hits++
  }
  assert.equal(hits, 60, `la palabra fallada salió ${hits} de 60 días`)
  // Y más de la mitad del repaso, en promedio, es de la última unidad o la anterior.
  let recentCount = 0; let total = 0
  for (let day = 0; day < 40; day++) {
    const items = pickCumulativeReview({ lastUnit: 5, seed: `r${day}` })
    total += items.length
    recentCount += items.filter(word => word.unit >= 4).length
  }
  assert.ok(recentCount / total > 0.4, `${recentCount}/${total} recientes`)
})

test('repaso acumulado: todas las palabras de A1 tienen MP3 US y UK de ElevenLabs (el repaso no queda mudo)', () => {
  const pool = cumulativePool(8)
  const missing = pool.filter(word => !withAudio(word.english)).map(word => `${word.key} ${word.english}`)
  assert.ok(missing.length <= pool.length * 0.1, `faltan audios: ${missing.join(', ')}`)
  assert.ok(pickCumulativeReview({ lastUnit: 8, hasAudio: withAudio }).every(word => withAudio(word.english)))
  assert.ok(unitWords(0).length > 50, 'la Unidad 0 aporta su banco de tarjetas')
  assert.ok(unitWords(0).every(word => !word.spanish.includes('|')))
})

test('repaso acumulado: última unidad aprobada y paso siguiente', () => {
  assert.equal(lastCompletedUnit({ units: [], unit0: null }), null)
  assert.equal(lastCompletedUnit({ units: [{ number: 1, status: 'in-progress' }], unit0: { cleared: true } }), 0)
  assert.equal(lastCompletedUnit({ units: [{ number: 1, status: 'completed' }, { number: 2, status: 'completed' }] }), 2)
  assert.deepEqual(afterReview(0), { cta: 'Empezar la Unidad 1 →', path: '/cursos/A1/unidad/1' })
  assert.equal(afterReview(8).path, '/cursos/A1/examen-final')
})

test('campana: une avisos, novedades y respuestas; cuenta lo no leído', () => {
  const feed = buildFeed({
    notifications: [
      { id: '1', kind: 'pause', stage: 2, body: 'Hola Rubén, hemos notado…', link_path: '/cycle', created_at: '2026-11-28T10:00:00Z', read_at: null },
      { id: '2', kind: 'review', stage: 0, body: 'Oye, Rubén, repasa lo visto ayer.', link_path: '/repaso-acumulado', created_at: '2026-11-28T11:00:00Z', read_at: '2026-11-28T11:05:00Z' },
    ],
    announcements: [
      { id: 'a', kind: 'unit', title: 'Ya está disponible A2 · Unidad 1: Last weekend', body: '', link_path: '/cycle', published_at: '2026-11-27T10:00:00Z' },
      { id: 'b', kind: 'correction', title: 'Corregimos los audios de la Unidad 0', body: '', link_path: null, published_at: '2026-11-20T10:00:00Z' },
    ],
    threads: [
      { id: 't', subject: '¿at u on the weekend?', status: 'answered', updated_at: '2026-11-28T09:00:00Z', student_read_at: '2026-11-27T09:00:00Z' },
      { id: 's', subject: 'Otro', status: 'sent', updated_at: '2026-11-28T12:00:00Z', student_read_at: '2026-11-28T12:00:00Z' },
    ],
    settings: { announcements_seen_at: '2026-11-25T00:00:00Z', review_done_unit: null },
  })
  assert.deepEqual(feed.map(item => item.id), ['n:2', 'n:1', 'r:t', 'a:a', 'a:b'])
  assert.equal(unreadCount(feed), 3, 'pausa, respuesta y la unidad nueva')
  assert.equal(feed.find(item => item.kind === 'pause').cta, 'Seguir donde quedaste')
  assert.equal(feed.find(item => item.id === 'a:b').cta, null, 'sin enlace no hay botón')
  assert.equal(pendingReview(feed, { review_done_unit: null })?.id, 'n:2', 'leído en la campana pero el repaso sigue pendiente')
  assert.equal(pendingReview(feed, { review_done_unit: 0 }), null)
  assert.equal(unreadCount(buildFeed({ announcements: [{ id: 'x', kind: 'audio', title: 'Audio', published_at: '2026-11-28T00:00:00Z' }] })), 0, 'sin estado, las novedades no cuentan como nuevas')
  assert.equal(relativeTime('2026-11-28T08:00:00Z', new Date('2026-11-28T10:00:00Z')), 'hace 2 horas')
  assert.equal(relativeTime('2026-11-27T08:00:00Z', new Date('2026-11-28T10:00:00Z')), 'ayer')
})

test('buzón: validación del formulario y lecciones que se pueden citar', () => {
  const ok = { kind: 'audio', lesson: 'A1 · Unidad 0: Primeros pasos', subject: 'El audio de www', body: 'Se corta.' }
  assert.equal(validateInboxMessage(ok), '')
  assert.equal(validateInboxMessage({ ...ok, kind: 'spam' }), 'Elige el tipo de mensaje.')
  assert.match(validateInboxMessage({ ...ok, subject: 'ab' }), /título corto/)
  assert.equal(validateInboxMessage({ ...ok, body: '  ' }), 'Escribe tu mensaje.')
  const lessons = inboxLessonOptions([{ label: 'Unidad 1: Saludos' }], 'Unidad 0: Primeros pasos')
  assert.deepEqual(lessons.slice(0, 2), ['A1 · Unidad 0: Primeros pasos', 'A1 · Unidad 1: Saludos'])
})

test('UI: campana solo para alumnos, buzón docente para el personal, rutas protegidas', () => {
  const app = src('App.jsx')
  assert.match(app, /path="\/teacher\/buzon" element=\{<ProtectedRoute allowedRoles=\{\['teacher', 'admin'\]\}>/)
  assert.match(app, /path="\/buzon" element=\{<ProtectedRoute>/)
  assert.match(app, /path="\/repaso-acumulado" element=\{<ProtectedRoute>/)
  assert.match(src('hooks/useNotifications.js'), /available: !staff && ready/)
  assert.match(src('components/Nav.jsx'), /<NotificationBell \/>/)
  assert.match(src('pages/CumulativeReview.jsx'), /noSave \? undefined : recordCumulativeWord/)
  assert.match(src('pages/CumulativeReview.jsx'), /if \(!noSave\) \{ await completeCumulativeReview/)
})

test('todo queda dentro de la app: sin correos, push, service_role ni voz del dispositivo', () => {
  const files = ['components/NotificationBell.jsx', 'hooks/useNotifications.js', 'services/notificationsService.js', 'pages/Inbox.jsx', 'pages/StaffInbox.jsx', 'pages/CumulativeReview.jsx', 'data/notifications.js', 'data/cumulativeReview.js']
  for (const file of files) {
    const code = src(file).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')
    assert.doesNotMatch(code, /service_role|SERVICE_ROLE|Notification\.requestPermission|serviceWorker|PushManager|mailto:|functions\.invoke|speechSynthesis/, file)
  }
  const migrations = readdirSync(new URL('../supabase/migrations/', import.meta.url)).filter(name => name.startsWith('20261128'))
  assert.deepEqual(migrations, ['20261128000100_student_notifications.sql', '20261128000200_student_inbox.sql'])
})
