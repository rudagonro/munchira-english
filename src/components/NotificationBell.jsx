import { useEffect, useId, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useNotifications } from '../hooks/useNotifications'
import { relativeTime } from '../data/notifications'
import './notifications.css'

const ICONS = {
  pause: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  welcome: <><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" /></>,
  review: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></>,
  unit: <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></>,
  correction: <><path d="m9 12 2 2 4-4" /><circle cx="12" cy="12" r="9" /></>,
  audio: <><path d="M11 5 6 9H3v6h3l5 4V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /></>,
  reply: <><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></>,
}

function Icon({ kind }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[kind] ?? ICONS.unit}</svg>
}

/** Campana del alumno con contador y lista de avisos. Si la base aún no tiene los avisos, no se muestra. */
export default function NotificationBell() {
  const { available, feed, unread, muted, now, markAll, markOne, toggleMute, reload } = useNotifications()
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)
  const panelId = useId()
  const navigate = useNavigate()

  useEffect(() => {
    if (!open) return
    const onKey = e => { if (e.key === 'Escape') setOpen(false) }
    const onClick = e => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false) }
    window.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onClick) }
  }, [open])

  if (!available) return null

  function toggle() {
    setOpen(value => !value)
    if (!open) void reload()
  }
  function go(item) {
    void markOne(item)
    setOpen(false)
    if (item.link) navigate(item.link)
  }

  return (
    <div className="nb-wrap" ref={wrap}>
      <button type="button" className="nb-bell" aria-expanded={open} aria-controls={panelId} onClick={toggle}
        aria-label={unread ? `Avisos, ${unread} sin leer` : 'Avisos'}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2c0 .5-.2 1-.6 1.4L4 17h5" /><path d="M9.5 17a2.5 2.5 0 0 0 5 0" />
        </svg>
        {unread > 0 && <span className="nb-badge" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="nb-pop" id={panelId} role="dialog" aria-label="Avisos">
          <div className="nb-head">
            <h2>Avisos</h2>
            {unread > 0 && <span className="nb-count">{unread === 1 ? '1 nuevo' : `${unread} nuevos`}</span>}
          </div>
          {feed.length === 0 ? (
            <p className="nb-empty">No tienes avisos por ahora. Cuando haya novedades en tu curso, aparecerán aquí.</p>
          ) : (
            <ul className="nb-list">
              {feed.map(item => (
                <li key={item.id} className={`nb-item${item.unread ? ' unread' : ''}`}>
                  <span className={`nb-ico nb-ico-${item.kind}`}><Icon kind={item.kind} /></span>
                  <div className="nb-body">
                    <div className="nb-meta"><span>{item.label}</span><span className="nb-time">{relativeTime(item.at, now)}</span></div>
                    <p>{item.body}</p>
                    {item.link && item.cta && (
                      <button type="button" className={`nb-cta${['pause', 'review'].includes(item.kind) ? '' : ' ghost'}`} onClick={() => go(item)}>{item.cta}</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="nb-foot">
            <button type="button" onClick={() => void toggleMute()}>{muted ? 'Activar avisos de pausa' : 'Silenciar avisos de pausa'}</button>
            <Link to="/buzon" onClick={() => setOpen(false)}>Ir al buzón</Link>
            {unread > 0 && <button type="button" onClick={() => void markAll()}>Marcar como leídos</button>}
          </div>
        </div>
      )}
    </div>
  )
}
