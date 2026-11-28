import { useCallback, useEffect, useState } from 'react'
import { ANNOUNCEMENT_KINDS, INBOX_KIND_LABEL, INBOX_STATUS_LABEL, NOTIFICATION_LABELS, relativeTime } from '../data/notifications'
import {
  listAnnouncements, listStaffThreads, loadThread, markThreadRead, publishAnnouncement, replyInboxThread, retractAnnouncement,
} from '../services/notificationsService'
import '../components/notifications.css'

const SOON = 'El buzón y las novedades se activan cuando se apliquen las migraciones 20261128000100 y 20261128000200 en Supabase.'
const FILTERS = [['sent', 'Por responder'], ['answered', 'Respondidos'], ['all', 'Todos']]
const formatWhen = value => new Date(value).toLocaleString('es', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

/** Buzón docente: preguntas y reportes de todos los alumnos (RLS: solo personal) y publicación de novedades. */
export default function StaffInbox() {
  const [state, setState] = useState({ loading: true, threads: [], announcements: [], error: '', missing: false })
  const [filter, setFilter] = useState('sent')
  const [openId, setOpenId] = useState(null)

  const load = useCallback(async () => {
    const [threads, announcements] = await Promise.all([listStaffThreads(), listAnnouncements()])
    const missing = threads.missing || announcements.missing
    const error = !missing && (threads.error || announcements.error) ? 'No se pudo cargar el buzón. Intenta de nuevo.' : ''
    return { loading: false, threads: threads.data, announcements: announcements.data, missing, error }
  }, [])
  useEffect(() => {
    let active = true
    void load().then(next => { if (active) setState(next) })
    return () => { active = false }
  }, [load])
  const refresh = async () => setState(await load())

  if (state.loading) return <div className="screen-center"><p className="loading-text">Cargando el buzón docente...</p></div>
  if (state.missing) return <div className="ib"><h1 className="cycle-title">Buzón docente</h1><p className="ib-empty">{SOON}</p></div>

  const visible = state.threads.filter(thread => filter === 'all' || thread.status === filter)
  const pending = state.threads.filter(thread => thread.status === 'sent').length
  return (
    <div className="ib" style={{ maxWidth: 1100 }}>
      <div className="ib-head">
        <div>
          <h1>Buzón docente</h1>
          <p>{pending === 1 ? '1 mensaje por responder.' : `${pending} mensajes por responder.`} Responde con calma y con ánimo: el alumno lo verá en su campana.</p>
        </div>
      </div>
      {state.error && <div className="error-banner" role="alert">{state.error}</div>}
      <div className="ib-staff">
        <div>
          <div className="ib-filter" role="group" aria-label="Filtrar mensajes">
            {FILTERS.map(([value, label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}
          </div>
          {visible.length === 0 ? <p className="ib-empty">No hay mensajes aquí.</p> : (
            <ul className="ib-list">
              {visible.map(thread => (
                <li key={thread.id}>
                  <button type="button" className={`ib-thread${openId === thread.id ? ' active' : ''}${thread.status === 'sent' && !thread.staff_read_at ? ' unread' : ''}`}
                    style={{ width: '100%', textAlign: 'left', font: 'inherit', cursor: 'pointer' }} onClick={() => setOpenId(thread.id)}>
                    <span className="ib-thread-title">{thread.subject}</span>
                    <span className={`ib-status ${thread.status}`}>{INBOX_STATUS_LABEL[thread.status]}</span>
                    <span className="ib-thread-meta">{thread.student_name || 'Alumno'} · {INBOX_KIND_LABEL[thread.kind]} · {thread.lesson_ref} · {relativeTime(thread.updated_at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>{openId ? <StaffThread key={openId} id={openId} onChanged={refresh} /> : <p className="ib-empty">Elige un mensaje para leerlo y responder.</p>}</div>
      </div>
      <Announcements items={state.announcements} onChanged={refresh} />
    </div>
  )
}

function StaffThread({ id, onChanged }) {
  const [state, setState] = useState({ loading: true, thread: null, messages: [] })
  const [reply, setReply] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const load = useCallback(async () => {
    const res = await loadThread(id)
    if (res.thread) await markThreadRead(id)
    return { loading: false, thread: res.thread, messages: res.messages }
  }, [id])
  useEffect(() => {
    let active = true
    void load().then(next => { if (active) setState(next) })
    return () => { active = false }
  }, [load])

  async function send(event) {
    event.preventDefault()
    if (!reply.trim()) { setError('Escribe la respuesta.'); return }
    setSending(true)
    const res = await replyInboxThread(id, reply)
    setSending(false)
    if (res.error) { setError('No se pudo enviar la respuesta.'); return }
    setReply(''); setError('')
    setState(await load())
    onChanged()
  }

  if (state.loading) return <p className="loading-text">Cargando…</p>
  if (!state.thread) return <p className="ib-empty">No se encontró la conversación.</p>
  return (
    <article className="ib-conv">
      <span className={`ib-status ${state.thread.status}`}>{INBOX_STATUS_LABEL[state.thread.status]}</span>
      <h1>{state.thread.subject}</h1>
      <p className="ib-conv-sub">{INBOX_KIND_LABEL[state.thread.kind]} · {state.thread.lesson_ref}</p>
      <ul className="ib-bubbles">
        {state.messages.map(message => (
          <li key={message.id} className={`ib-bubble ${message.from_staff ? 'staff' : 'student'}`}>
            <div className="ib-who">{message.from_staff ? `${message.author_name || 'Profesor'} · profesor` : (message.author_name || 'Alumno')}</div>
            <p>{message.body}</p>
            <div className="ib-when">{formatWhen(message.created_at)}</div>
          </li>
        ))}
      </ul>
      <form className="ib-reply" onSubmit={send}>
        <label className="sr-only" htmlFor="sib-reply">Responder</label>
        <textarea id="sib-reply" value={reply} onChange={e => setReply(e.target.value)} maxLength={2000} placeholder="Escribe tu respuesta para el alumno…" />
        {error && <p className="error-banner" role="alert">{error}</p>}
        <div><button type="submit" className="ib-btn" disabled={sending}>{sending ? 'Enviando…' : 'Responder'}</button></div>
      </form>
    </article>
  )
}

function Announcements({ items, onChanged }) {
  const [form, setForm] = useState({ kind: 'unit', title: '', body: '', link: '' })
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const set = key => event => setForm(current => ({ ...current, [key]: event.target.value }))

  async function submit(event) {
    event.preventDefault()
    if (form.title.trim().length < 3) { setMessage('Escribe un título (al menos 3 letras).'); return }
    if (form.link.trim() && !/^\/[A-Za-z0-9/_?=&.-]*$/.test(form.link.trim())) { setMessage('El enlace debe ser una ruta de la app, por ejemplo /cursos/A1/unidad/0.'); return }
    if (!window.confirm('Esta novedad la verán todos los alumnos en su campana. ¿Publicarla?')) return
    setBusy(true)
    const res = await publishAnnouncement(form)
    setBusy(false)
    if (res.error) { setMessage('No se pudo publicar la novedad.'); return }
    setForm({ kind: 'unit', title: '', body: '', link: '' })
    setMessage('Publicada. Los alumnos la verán en su campana.')
    onChanged()
  }
  async function retract(id) {
    if (!window.confirm('¿Retirar esta novedad? Dejará de verse en la campana de los alumnos.')) return
    await retractAnnouncement(id)
    onChanged()
  }

  return (
    <section className="ib-section" aria-labelledby="ib-ann-title">
      <h2 id="ib-ann-title">Novedades del curso</h2>
      <form className="ib-compose" onSubmit={submit} noValidate style={{ marginTop: 0 }}>
        <div className="ib-row">
          <div className="ib-field">
            <label htmlFor="ann-kind">Tipo</label>
            <select id="ann-kind" value={form.kind} onChange={set('kind')}>
              {ANNOUNCEMENT_KINDS.map(kind => <option key={kind.value} value={kind.value}>{kind.label}</option>)}
            </select>
          </div>
          <div className="ib-field">
            <label htmlFor="ann-link">Enlace (opcional)</label>
            <input id="ann-link" value={form.link} onChange={set('link')} placeholder="/cursos/A1/unidad/0" />
          </div>
        </div>
        <div className="ib-field">
          <label htmlFor="ann-title">Título</label>
          <input id="ann-title" value={form.title} onChange={set('title')} maxLength={140} placeholder="Corregimos los audios de la Unidad 0" />
        </div>
        <div className="ib-field">
          <label htmlFor="ann-body">Detalle (opcional)</label>
          <textarea id="ann-body" value={form.body} onChange={set('body')} maxLength={600} style={{ minHeight: 70 }} />
        </div>
        {message && <p className="ib-note" role="status">{message}</p>}
        <button type="submit" className="ib-btn" disabled={busy}>{busy ? 'Publicando…' : 'Publicar novedad'}</button>
      </form>
      <ul className="ib-list" style={{ marginTop: 12 }}>
        {items.map(item => (
          <li key={item.id} className={`ib-ann${item.retracted_at ? ' retracted' : ''}`}>
            <p><strong>{NOTIFICATION_LABELS[item.kind]}:</strong> {item.title} · {relativeTime(item.published_at)}{item.retracted_at ? ' · retirada' : ''}</p>
            {!item.retracted_at && <button type="button" className="ib-btn ghost" onClick={() => void retract(item.id)}>Retirar</button>}
          </li>
        ))}
      </ul>
    </section>
  )
}
