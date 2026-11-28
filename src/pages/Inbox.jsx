import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../contexts/auth-context'
import { A1_COURSE_UNITS } from '../data/a1Course'
import { A1_UNIT0 } from '../data/a1Starter'
import { INBOX_KIND_LABEL, INBOX_KINDS, INBOX_STATUS_LABEL, inboxLessonOptions, relativeTime, validateInboxMessage } from '../data/notifications'
import { listMyThreads, loadThread, markThreadRead, replyInboxThread, sendInboxMessage } from '../services/notificationsService'
import { useNotifications } from '../hooks/useNotifications'
import '../components/notifications.css'

const LESSONS = inboxLessonOptions(A1_COURSE_UNITS, A1_UNIT0.label)
const SOON = 'El buzón estará disponible muy pronto. Mientras tanto, sigue con tu curso.'
const formatWhen = value => new Date(value).toLocaleString('es', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

/** Buzón del alumno: lista de conversaciones y formulario para preguntar o reportar un error. */
export default function Inbox() {
  const { id } = useParams()
  return id ? <InboxThread id={id} /> : <InboxList />
}

function InboxList() {
  const { user } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { reload: reloadBell } = useNotifications()
  const [state, setState] = useState({ loading: true, threads: [], error: '', missing: false })
  const [form, setForm] = useState(() => ({
    kind: INBOX_KIND_LABEL[params.get('tipo')] ? params.get('tipo') : 'duda',
    lesson: LESSONS.includes(params.get('leccion')) ? params.get('leccion') : LESSONS[0],
    subject: '',
    body: '',
  }))
  const [formError, setFormError] = useState('')
  const [sending, setSending] = useState(false)
  const [composing, setComposing] = useState(() => params.has('tipo'))

  const load = useCallback(async () => {
    const res = await listMyThreads(user.id)
    return { loading: false, threads: res.data, missing: res.missing, error: res.error && !res.missing ? 'No se pudo cargar tu buzón. Intenta de nuevo más tarde.' : '' }
  }, [user.id])
  useEffect(() => {
    let active = true
    void load().then(next => { if (active) setState(next) })
    return () => { active = false }
  }, [load])

  const set = key => event => setForm(current => ({ ...current, [key]: event.target.value }))
  async function submit(event) {
    event.preventDefault()
    const problem = validateInboxMessage(form)
    setFormError(problem)
    if (problem) return
    setSending(true)
    const res = await sendInboxMessage(form)
    setSending(false)
    if (res.error) {
      setFormError(res.error.message?.includes('inbox_rate_limited') ? 'Ya enviaste muchos mensajes hoy. Intenta de nuevo mañana.' : 'No se pudo enviar tu mensaje. Intenta de nuevo.')
      return
    }
    void reloadBell()
    navigate(`/buzon/${res.data}`, { state: { sent: true } })
  }
  function startReport(kind) {
    setForm(current => ({ ...current, kind }))
    setComposing(true)
  }

  if (state.loading) return <div className="screen-center"><p className="loading-text">Cargando tu buzón...</p></div>
  if (state.missing) return <div className="ib"><h1 className="cycle-title">Buzón</h1><p className="ib-empty">{SOON}</p></div>

  return (
    <div className="ib">
      <div className="ib-head">
        <div>
          <h1>Buzón</h1>
          <p>Escribe una pregunta o reporta un error. Tu profesor te responde aquí.</p>
        </div>
        <div className="ib-actions">
          <button type="button" className="ib-btn" onClick={() => startReport('duda')}>Escribir</button>
          <button type="button" className="ib-btn ghost" onClick={() => startReport('contenido')}>Reportar un error</button>
        </div>
      </div>
      {state.error && <div className="error-banner" role="alert">{state.error}</div>}
      {state.threads.length === 0 ? (
        <p className="ib-empty">Todavía no tienes mensajes. Si algo no se entiende o ves un error, ¡escríbenos!</p>
      ) : (
        <ul className="ib-list">
          {state.threads.map(thread => {
            const unread = thread.status === 'answered' && new Date(thread.updated_at) > new Date(thread.student_read_at)
            return (
              <li key={thread.id}>
                <Link className={`ib-thread${unread ? ' unread' : ''}`} to={`/buzon/${thread.id}`}>
                  <span className="ib-thread-title">{thread.subject}</span>
                  <span className={`ib-status ${thread.status}`}>{INBOX_STATUS_LABEL[thread.status]}</span>
                  <span className="ib-thread-meta">{INBOX_KIND_LABEL[thread.kind]} · {thread.lesson_ref} · {relativeTime(thread.updated_at)}{unread ? ' · respuesta nueva' : ''}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      {composing && (
        <form className="ib-compose" onSubmit={submit} noValidate>
          <h2>Nuevo mensaje</h2>
          <div className="ib-row">
            <div className="ib-field">
              <label htmlFor="ib-kind">Tipo</label>
              <select id="ib-kind" value={form.kind} onChange={set('kind')}>
                {INBOX_KINDS.map(kind => <option key={kind.value} value={kind.value}>{kind.label}</option>)}
              </select>
            </div>
            <div className="ib-field">
              <label htmlFor="ib-lesson">Lección</label>
              <select id="ib-lesson" value={form.lesson} onChange={set('lesson')}>
                {LESSONS.map(lesson => <option key={lesson} value={lesson}>{lesson}</option>)}
              </select>
            </div>
          </div>
          <div className="ib-field">
            <label htmlFor="ib-subject">Título</label>
            <input id="ib-subject" value={form.subject} onChange={set('subject')} maxLength={140} placeholder="Por ejemplo: ¿Cómo se dice 500?" />
          </div>
          <div className="ib-field">
            <label htmlFor="ib-body">Tu mensaje</label>
            <textarea id="ib-body" value={form.body} onChange={set('body')} maxLength={2000} placeholder="Cuéntanos con calma qué pasó o qué no entiendes." />
          </div>
          {formError && <p className="error-banner" role="alert">{formError}</p>}
          <div className="ib-actions">
            <button type="submit" className="ib-btn" disabled={sending}>{sending ? 'Enviando…' : 'Enviar'}</button>
            <button type="button" className="ib-btn ghost" onClick={() => setComposing(false)}>Cancelar</button>
          </div>
          <p className="ib-note">Tu mensaje solo lo ven tú y tus profesores.</p>
        </form>
      )}
    </div>
  )
}

function InboxThread({ id }) {
  const { reload: reloadBell } = useNotifications()
  const [state, setState] = useState({ loading: true, thread: null, messages: [], error: '', missing: false })
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  const [replyError, setReplyError] = useState('')
  const sentNow = useLocation().state?.sent === true

  const load = useCallback(async () => {
    const res = await loadThread(id)
    if (res.thread) { await markThreadRead(id); void reloadBell() }
    return { loading: false, thread: res.thread, messages: res.messages, missing: res.missing, error: res.error && !res.missing ? 'No se pudo cargar la conversación.' : '' }
  }, [id, reloadBell])
  useEffect(() => {
    let active = true
    void load().then(next => { if (active) setState(next) })
    return () => { active = false }
  }, [load])

  async function send(event) {
    event.preventDefault()
    if (!reply.trim()) { setReplyError('Escribe tu respuesta.'); return }
    setSending(true)
    const res = await replyInboxThread(id, reply)
    setSending(false)
    if (res.error) { setReplyError('No se pudo enviar. Intenta de nuevo.'); return }
    setReply(''); setReplyError('')
    setState(await load())
  }

  if (state.loading) return <div className="screen-center"><p className="loading-text">Cargando la conversación...</p></div>
  if (state.missing) return <div className="ib"><p className="ib-empty">{SOON}</p></div>
  if (!state.thread) return <div className="ib"><Link className="ib-back" to="/buzon">← Volver al buzón</Link><p className="ib-empty">{state.error || 'No encontramos esta conversación.'}</p></div>

  const { thread, messages } = state
  return (
    <div className="ib">
      <Link className="ib-back" to="/buzon">← Volver al buzón</Link>
      {sentNow && <p className="ib-ok" role="status">¡Gracias! Tu mensaje llegó. Te avisaremos en la campana cuando te respondan.</p>}
      <article className="ib-conv">
        <span className={`ib-status ${thread.status}`}>{INBOX_STATUS_LABEL[thread.status]}</span>
        <h1>{thread.subject}</h1>
        <p className="ib-conv-sub">{INBOX_KIND_LABEL[thread.kind]} · {thread.lesson_ref}</p>
        <ul className="ib-bubbles">
          {messages.map(message => (
            <li key={message.id} className={`ib-bubble ${message.from_staff ? 'staff' : 'student'}`}>
              <div className="ib-who">{message.from_staff ? `${message.author_name || 'Tu profesor'} · profesor` : (message.author_name || 'Tú')}</div>
              <p>{message.body}</p>
              <div className="ib-when">{formatWhen(message.created_at)}</div>
            </li>
          ))}
        </ul>
        <form className="ib-reply" onSubmit={send}>
          <label className="sr-only" htmlFor="ib-reply">Responder</label>
          <textarea id="ib-reply" value={reply} onChange={e => setReply(e.target.value)} maxLength={2000} placeholder="Escribe una respuesta…" />
          {replyError && <p className="error-banner" role="alert">{replyError}</p>}
          <div><button type="submit" className="ib-btn" disabled={sending}>{sending ? 'Enviando…' : 'Enviar'}</button></div>
        </form>
      </article>
    </div>
  )
}
