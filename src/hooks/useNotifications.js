import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { useAuth } from '../contexts/auth-context'
import { isStaffRole } from '../contexts/review-mode-context'
import { buildFeed, unreadCount } from '../data/notifications'
import { loadNotificationFeed, markNotificationsRead, setPauseMuted } from '../services/notificationsService'

// Un solo pedido compartido por la campana y el panel; se renueva al minuto o al pedirlo.
const MAX_AGE_MS = 60000
let cache = { userId: null, at: 0, data: null, pending: null }
const listeners = new Set()
const emit = () => { for (const listener of listeners) listener() }
const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener) }
const snapshot = () => cache

function fetchFeed(userId, force = false) {
  if (!force && cache.userId === userId && (cache.pending || Date.now() - cache.at < MAX_AGE_MS)) return cache.pending ?? Promise.resolve(cache.data)
  const pending = loadNotificationFeed(userId).then(data => {
    if (cache.pending === pending) { cache = { userId, at: Date.now(), data, pending: null }; emit() }
    return data
  })
  cache = { ...cache, userId, pending }
  return pending
}

/** Estado de la campana del alumno. El personal no tiene campana (usa el buzón docente). */
export function useNotifications() {
  const { user, role, profile } = useAuth()
  const staff = isStaffRole(role ?? profile?.role)
  const userId = user?.id ?? null
  const state = useSyncExternalStore(subscribe, snapshot, snapshot)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    if (!userId || staff) return
    void fetchFeed(userId).then(() => setNow(new Date()))
  }, [userId, staff])

  const reload = useCallback(() => (userId && !staff ? fetchFeed(userId, true) : Promise.resolve(null)), [userId, staff])
  const data = state.userId === userId ? state.data : null
  const ready = Boolean(data && !data.error)
  const feed = ready ? buildFeed(data) : []

  const markAll = useCallback(async () => { await markNotificationsRead(null); await reload() }, [reload])
  const markOne = useCallback(async item => {
    if (item?.source === 'personal' && item.unread) { await markNotificationsRead([item.ref]); await reload() }
  }, [reload])
  const toggleMute = useCallback(async () => { await setPauseMuted(!data?.settings?.mute_pause); await reload() }, [data, reload])

  return {
    available: !staff && ready,
    loading: Boolean(userId) && !staff && !data,
    feed,
    unread: unreadCount(feed),
    muted: Boolean(data?.settings?.mute_pause),
    settings: ready ? data.settings : null,
    now,
    reload,
    markAll,
    markOne,
    toggleMute,
  }
}

/** Solo para pruebas: vacía el caché compartido. */
export function resetNotificationCache() { cache = { userId: null, at: 0, data: null, pending: null }; emit() }
