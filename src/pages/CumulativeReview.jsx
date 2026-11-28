import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/auth-context'
import { useNoSave } from '../contexts/review-mode-context'
import { useA1Course } from '../data/useA1Course'
import { afterReview, lastCompletedUnit, pickCumulativeReview, reviewScope } from '../data/cumulativeReview'
import { completeCumulativeReview, loadWordHistory, recordCumulativeWord } from '../services/notificationsService'
import { useNotifications } from '../hooks/useNotifications'
import { hasRecording } from '../public/lessonSpeech'
import { A1_UNIT_AUDIO } from '../public/a1UnitAudio'
import VocabFlashcard from '../components/VocabFlashcard'
import StaffNoSaveNote from '../components/StaffNoSaveNote'
import '../components/notifications.css'

// Solo palabras con MP3 de ElevenLabs en los dos acentos (nunca la voz del dispositivo).
const withAudio = text => hasRecording(text, 'en-US', 'nova', A1_UNIT_AUDIO) && hasRecording(text, 'en-GB', 'nova', A1_UNIT_AUDIO)
const today = () => new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10)

/** Repaso acumulado: unas 12 palabras de las Unidades 0..N antes de empezar la N+1. */
export default function CumulativeReview() {
  const { user, profile } = useAuth()
  const noSave = useNoSave()
  const course = useA1Course()
  const navigate = useNavigate()
  const { reload: reloadBell } = useNotifications()
  const [history, setHistory] = useState(null)
  const unit = course.loading ? null : lastCompletedUnit(course.summary)

  useEffect(() => {
    if (!user) return
    let active = true
    void loadWordHistory(user.id).then(res => { if (active) setHistory(res.history) })
    return () => { active = false }
  }, [user])

  const items = useMemo(() => {
    if (unit === null || !history) return []
    return pickCumulativeReview({ lastUnit: unit, history, seed: `${user?.id}|${today()}`, hasAudio: withAudio })
      .map(word => ({ ...word, id: word.key, example_sentence: null }))
  }, [unit, history, user])

  if (course.loading || (unit !== null && !history)) return <div className="screen-center"><p className="loading-text">Preparando tu repaso...</p></div>

  if (unit === null) {
    return (
      <div className="page-shell" style={{ maxWidth: 560, textAlign: 'center', paddingTop: 60 }}>
        <h1 style={{ fontSize: '1.6rem', marginBottom: 12 }}>Aún no hay nada que repasar</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>Cuando termines tu primera unidad, aquí repasarás sus palabras antes de seguir.</p>
        <Link to="/cycle" className="btn-primary" style={{ display: 'inline-block', textDecoration: 'none', maxWidth: 260 }}>Ir a mi curso</Link>
      </div>
    )
  }

  const next = afterReview(unit)
  const name = profile?.full_name?.trim().split(/\s+/)[0]
  async function finish() {
    if (!noSave) { await completeCumulativeReview(unit); void reloadBell() }
    navigate(next.path)
  }

  return (
    <div className="lesson-view">
      <div className="lesson-header">
        <div className="lesson-module-chip">Repaso acumulado · {reviewScope(unit)}</div>
        <h1 className="lesson-title" style={{ fontSize: '1.5rem' }}>{name ? `Oye, ${name}, repasa lo visto` : 'Repasa lo visto'}</h1>
        <p style={{ color: 'var(--text-muted)', marginTop: 6 }}>
          {items.length} palabras de {reviewScope(unit)}: más de lo último que aprendiste y de lo que te costó. Así llegas a la siguiente unidad con todo fresco.
        </p>
      </div>
      <StaffNoSaveNote />
      <VocabFlashcard
        vocabItems={items}
        doneLabel={next.cta}
        onReview={(item, known) => (noSave ? undefined : recordCumulativeWord(item, known))}
        onComplete={() => void finish()}
      />
    </div>
  )
}
