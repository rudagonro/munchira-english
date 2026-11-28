// Llamadas a Supabase de la campana, el buzón y el repaso acumulado. Solo la clave pública (anon) y RLS;
// nada de service_role en el navegador. Todo queda dentro de la app: no se envían correos ni mensajes.
import { supabase } from '../lib/supabase'
import { ANNOUNCEMENT_DAYS, isMissingNotificationsBackend } from '../data/notifications'
import { bankCard, CARD_BANK_UNIT } from '../data/a1Starter'
import { recordA1Word } from '../public/a1Review'

const safe = async (run) => {
  try { return await run() } catch (error) { return { data: null, error } }
}

/** Calcula los avisos de hoy (pausa, bienvenida, repaso) y lee la lista completa de la campana. */
export async function loadNotificationFeed(userId) {
  const refreshed = await safe(() => supabase.rpc('refresh_my_notifications'))
  if (refreshed.error) return { missing: isMissingNotificationsBackend(refreshed.error), error: refreshed.error }
  const since = new Date(Date.now() - ANNOUNCEMENT_DAYS * 86400000).toISOString()
  const [notifications, announcements, settings, threads] = await Promise.all([
    safe(() => supabase.from('student_notifications').select('id, kind, stage, body, link_path, created_at, read_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(20)),
    safe(() => supabase.from('content_announcements').select('id, kind, title, body, link_path, published_at').is('retracted_at', null).gte('published_at', since).order('published_at', { ascending: false }).limit(10)),
    safe(() => supabase.from('notification_settings').select('mute_pause, announcements_seen_at, review_done_unit').eq('user_id', userId).maybeSingle()),
    safe(() => supabase.from('inbox_threads').select('id, subject, status, updated_at, student_read_at').eq('student_id', userId).order('updated_at', { ascending: false }).limit(20)),
  ])
  const error = notifications.error || announcements.error || settings.error
  if (error) return { missing: isMissingNotificationsBackend(error), error }
  return {
    missing: false,
    error: null,
    notifications: notifications.data ?? [],
    announcements: announcements.data ?? [],
    settings: settings.data ?? null,
    // Si el buzón aún no existe en la base, la campana funciona igual sin respuestas.
    threads: threads.error ? [] : threads.data ?? [],
  }
}

export const markNotificationsRead = ids => safe(() => supabase.rpc('mark_my_notifications_read', ids?.length ? { p_ids: ids } : {}))
export const setPauseMuted = muted => safe(() => supabase.rpc('set_pause_notifications_muted', { p_muted: Boolean(muted) }))
export const completeCumulativeReview = unit => safe(() => supabase.rpc('complete_cumulative_review', { p_unit: unit }))

/** Aciertos y fallos guardados por palabra, con clave unidad:índice (las mismas del contenido). */
export async function loadWordHistory(userId) {
  const res = await safe(() => supabase.from('a1_word_progress')
    .select('correct_count, incorrect_count, a1_vocab_items(unit_number, word_index)').eq('user_id', userId))
  const history = new Map()
  for (const row of res.data ?? []) {
    const item = row.a1_vocab_items
    if (!item) continue
    history.set(`${item.unit_number}:${item.word_index}`, { correct: row.correct_count, incorrect: row.incorrect_count })
  }
  return { history, error: res.error }
}

/** Guarda una respuesta del repaso con la misma función de Repaso (calendario espaciado del alumno). */
export function recordCumulativeWord(word, known) {
  if (word.unit === 0) {
    if (!bankCard(word.index)) return Promise.resolve({ error: new Error('Palabra no disponible') })
    return safe(() => supabase.rpc('record_a1_vocab_practice', { p_unit: CARD_BANK_UNIT, p_word: word.index, p_known: known }))
  }
  return recordA1Word(word.unit, word.index, known)
}

// ---------------------------------------------------------------- buzón (alumno)
export async function listMyThreads(userId) {
  const res = await safe(() => supabase.from('inbox_threads').select('id, kind, lesson_ref, subject, status, created_at, updated_at, student_read_at')
    .eq('student_id', userId).order('updated_at', { ascending: false }).limit(100))
  return { data: res.data ?? [], error: res.error, missing: isMissingNotificationsBackend(res.error) }
}
export async function loadThread(threadId) {
  const [thread, messages] = await Promise.all([
    safe(() => supabase.from('inbox_threads').select('id, student_id, kind, lesson_ref, subject, status, created_at, updated_at').eq('id', threadId).maybeSingle()),
    safe(() => supabase.from('inbox_messages').select('id, author_name, from_staff, body, created_at').eq('thread_id', threadId).order('created_at')),
  ])
  const error = thread.error || messages.error
  return { thread: thread.data ?? null, messages: messages.data ?? [], error, missing: isMissingNotificationsBackend(error) }
}
export const sendInboxMessage = ({ kind, lesson, subject, body }) =>
  safe(() => supabase.rpc('inbox_send', { p_kind: kind, p_lesson_ref: lesson, p_subject: subject.trim(), p_body: body.trim() }))
export const replyInboxThread = (threadId, body) => safe(() => supabase.rpc('inbox_reply', { p_thread: threadId, p_body: body.trim() }))
export const markThreadRead = threadId => safe(() => supabase.rpc('inbox_mark_read', { p_thread: threadId }))

// ---------------------------------------------------------------- personal
export async function listStaffThreads() {
  const res = await safe(() => supabase.rpc('staff_inbox_threads'))
  return { data: res.data ?? [], error: res.error, missing: isMissingNotificationsBackend(res.error) }
}
export async function listAnnouncements() {
  const res = await safe(() => supabase.from('content_announcements').select('id, kind, title, body, link_path, published_at, retracted_at')
    .order('published_at', { ascending: false }).limit(30))
  return { data: res.data ?? [], error: res.error, missing: isMissingNotificationsBackend(res.error) }
}
export const publishAnnouncement = ({ kind, title, body, link }) =>
  safe(() => supabase.rpc('publish_content_announcement', { p_kind: kind, p_title: title.trim(), p_body: (body ?? '').trim(), p_link: (link ?? '').trim() || null }))
export const retractAnnouncement = id => safe(() => supabase.rpc('retract_content_announcement', { p_id: id }))
