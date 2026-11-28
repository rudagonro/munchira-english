// Avisos de la campana: une los avisos personales (pausa, bienvenida, repaso), las novedades del curso que
// publica el personal y las respuestas del buzón en una sola lista. Reglas puras, sin red.
import { isMissingCourseBackend } from './courseProgress.js'

export const NOTIFICATION_LABELS = Object.freeze({
  pause: 'Pausa',
  welcome: 'Bienvenida',
  review: 'Repaso',
  unit: 'Unidad nueva',
  correction: 'Corrección',
  audio: 'Audio nuevo',
  reply: 'Respuesta del buzón',
})

const CTA = Object.freeze({
  pause: 'Seguir donde quedaste',
  review: 'Empezar el repaso',
  unit: 'Ver la unidad',
  correction: 'Ver',
  audio: 'Escuchar',
  reply: 'Leer la respuesta',
})

export const ANNOUNCEMENT_KINDS = Object.freeze([
  { value: 'unit', label: 'Unidad nueva' },
  { value: 'correction', label: 'Corrección de contenido' },
  { value: 'audio', label: 'Audio nuevo' },
])

export const INBOX_KINDS = Object.freeze([
  { value: 'duda', label: 'Duda' },
  { value: 'contenido', label: 'Error en contenido' },
  { value: 'audio', label: 'Error de audio' },
])
export const INBOX_KIND_LABEL = Object.freeze(Object.fromEntries(INBOX_KINDS.map(kind => [kind.value, kind.label])))
export const INBOX_STATUS_LABEL = Object.freeze({ sent: 'Enviado', answered: 'Respondido' })

export const FEED_LIMIT = 15
export const ANNOUNCEMENT_DAYS = 30

/** La función o la tabla todavía no existe (migración sin aplicar): la campana y el buzón se ocultan. */
export function isMissingNotificationsBackend(error) {
  return isMissingCourseBackend(error) || error?.code === '42501' && /permission denied for (table|function)/i.test(error?.message ?? '')
}

const time = value => (value ? new Date(value).getTime() : 0)

/** Lista ordenada (más reciente primero) con lo leído y lo no leído. */
export function buildFeed({ notifications = [], announcements = [], threads = [], settings = null, limit = FEED_LIMIT } = {}) {
  const seenAt = settings?.announcements_seen_at ? time(settings.announcements_seen_at) : Infinity
  const items = [
    ...notifications.map(row => ({
      id: `n:${row.id}`, ref: row.id, source: 'personal', kind: row.kind, stage: row.stage ?? 0, label: NOTIFICATION_LABELS[row.kind] ?? 'Aviso',
      body: row.body, link: row.link_path || null, cta: CTA[row.kind] ?? null, at: row.created_at, unread: !row.read_at,
    })),
    ...announcements.map(row => ({
      id: `a:${row.id}`, ref: row.id, source: 'announcement', kind: row.kind, label: NOTIFICATION_LABELS[row.kind] ?? 'Novedad',
      body: row.body ? `${row.title}. ${row.body}` : row.title, link: row.link_path || null, cta: row.link_path ? CTA[row.kind] : null,
      at: row.published_at, unread: time(row.published_at) > seenAt,
    })),
    ...threads.filter(row => row.status === 'answered').map(row => ({
      id: `r:${row.id}`, ref: row.id, source: 'reply', kind: 'reply', label: NOTIFICATION_LABELS.reply,
      body: `Te respondieron: «${row.subject}»`, link: `/buzon/${row.id}`, cta: CTA.reply, at: row.updated_at,
      unread: time(row.updated_at) > time(row.student_read_at),
    })),
  ]
  return items.sort((a, b) => time(b.at) - time(a.at)).slice(0, limit)
}

export const unreadCount = feed => feed.filter(item => item.unread).length

/** El último aviso de repaso acumulado si ese repaso aún no se hizo (leerlo en la campana no lo cierra), o null. */
export function pendingReview(feed, settings = null) {
  const latest = feed.find(item => item.kind === 'review')
  if (!latest) return null
  return (settings?.review_done_unit ?? -1) < latest.stage ? latest : null
}

/** «hace 2 horas», «ayer», «hace 3 días»… */
export function relativeTime(value, now = new Date()) {
  const diff = Math.max(0, now.getTime() - time(value))
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return 'ahora'
  if (minutes < 60) return minutes === 1 ? 'hace 1 minuto' : `hace ${minutes} minutos`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return hours === 1 ? 'hace 1 hora' : `hace ${hours} horas`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'ayer'
  if (days < 30) return `hace ${days} días`
  return new Date(value).toLocaleDateString('es', { day: 'numeric', month: 'short' })
}

/** Lecciones que se pueden citar en el buzón: Unidad 0, Unidades 1..8, examen final y otros. */
export function inboxLessonOptions(units = [], unit0Label = 'Unidad 0: Primeros pasos') {
  return [
    `A1 · ${unit0Label}`,
    ...units.map(unit => `A1 · ${unit.label}`),
    'A1 · Examen final',
    'Repaso de vocabulario',
    'Otra parte de la app',
  ]
}

/** Valida el formulario del buzón; devuelve el mensaje de error en español o ''. */
export function validateInboxMessage({ kind, lesson, subject, body } = {}) {
  if (!INBOX_KIND_LABEL[kind]) return 'Elige el tipo de mensaje.'
  if (!String(lesson ?? '').trim()) return 'Elige la lección.'
  const s = String(subject ?? '').trim()
  if (s.length < 3) return 'Escribe un título corto (al menos 3 letras).'
  if (s.length > 140) return 'El título es muy largo (máximo 140 caracteres).'
  const b = String(body ?? '').trim()
  if (!b) return 'Escribe tu mensaje.'
  if (b.length > 2000) return 'El mensaje es muy largo (máximo 2000 caracteres).'
  return ''
}
