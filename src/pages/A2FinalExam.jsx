import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ReviewModeContext } from '../contexts/review-mode-context'
import { useA2FinalExamKey } from '../data/useA2FinalExam'
import { A2_FINAL_EXAM, A2_FINAL_EXAM_PASS, scoreA2FinalExam } from '../data/a2FinalExam'
import { A2_LESSON_AUDIO } from '../data/modelLessons/a2-units'
import ReviewAnswer from '../components/ReviewAnswer'
import { registerLessonRecordings } from '../public/lessonRecordings'
import { stopLessonAudio } from '../public/lessonSpeech'
import AccentSpeakers, { OptionRow, QuizLegend } from '../public/AccentSpeakers'
import '../public/unit-quiz.css'

// Examen final de A2 en el revisor (A2 aún no está abierto a los alumnos). Escucha y lectura usan textos de las
// unidades A2 y su audio ya grabado (las Unidades 3 a 8 lo reciben con su tanda de audio): sin voces nuevas.
const { questions, sections, passages } = A2_FINAL_EXAM
const SECTION_ORDER = Object.keys(sections)
// El texto de lectura se muestra antes de la primera pregunta que lo usa.
const PASSAGE_STARTS = new Set(Object.keys(passages).map(name => questions.find(question => question.passage === name)?.id).filter(Boolean))
const NOT_READY = 'Las respuestas y la corrección aparecen cuando se aplique la migración del examen final de A2. Mientras tanto puedes leer y responder las preguntas.'

function sectionScores(answers, key) {
  return SECTION_ORDER.map(section => {
    const items = questions.map((question, index) => ({ question, index })).filter(item => item.question.section === section)
    return { section, label: sections[section], correct: items.filter(item => answers[item.index] === key[item.index]).length, total: items.length }
  })
}

/**
 * Las 30 preguntas, agrupadas por sección. Con `answerKey` (pedida al servidor) se corrige aquí y no se guarda
 * nada; sin ella (migración sin aplicar) solo se leen y se marcan.
 */
export function A2ExamForm({ answerKey = null }) {
  const [answers, setAnswers] = useState({})
  const [checked, setChecked] = useState(null)
  useEffect(() => () => { stopLessonAudio(); registerLessonRecordings(null) }, [])
  const complete = questions.every((_, index) => Number.isInteger(answers[index]))
  function submit(event) {
    event.preventDefault()
    if (!complete || !answerKey) return
    const selected = questions.map((_, index) => answers[index])
    setChecked({ ...scoreA2FinalExam(selected, answerKey), bySection: sectionScores(selected, answerKey) })
  }
  return <form onSubmit={submit} className="ml-quiz fx-exam">
    {SECTION_ORDER.map(section => <section key={section} aria-labelledby={`fx2-${section}`}>
      <h2 id={`fx2-${section}`} className="dash-section-title">{sections[section]}</h2>
      {questions.map((question, index) => {
        if (question.section !== section) return null
        const passage = PASSAGE_STARTS.has(question.id) ? passages[question.passage] : null
        return <div key={question.id}>
          {passage && <article className="fx-passage"><h3>{passage.title}</h3><p lang="en">{passage.text} <AccentSpeakers text={passage.text} source={A2_LESSON_AUDIO} label={`el texto «${passage.title}»`} slow /></p></article>}
          <fieldset className="ml-quiz-q">
            <QuizLegend index={index} question={question} source={A2_LESSON_AUDIO} />
            {question.audio && <p className="fx-listen"><AccentSpeakers text={question.audio} source={A2_LESSON_AUDIO} label={`el audio de la pregunta ${question.id}`} slow /></p>}
            {question.options.map((option, value) => <OptionRow key={value} option={option} source={A2_LESSON_AUDIO}><label className="ml-quiz-opt">
              <input type="radio" name={`fx2-${question.id}`} value={value} checked={answers[index] === value} required
                onChange={() => { setChecked(null); setAnswers(previous => ({ ...previous, [index]: value })) }} />
              <span>{option}</span>
            </label></OptionRow>)}
            {answerKey && <ReviewAnswer>{question.options[answerKey[index]]}{question.audio ? ` · audio: «${question.audio}»` : ''}</ReviewAnswer>}
          </fieldset>
        </div>
      })}
    </section>)}
    <p className="tp-hint">{Object.keys(answers).length} de {questions.length} respondidas.</p>
    {answerKey && <button type="submit" className="btn-primary" style={{ maxWidth: 320 }} disabled={!complete}>Comprobar (no se guarda)</button>}
    {checked && <div role="status" className={`ml-feedback ${checked.score >= A2_FINAL_EXAM_PASS ? 'ml-ok' : 'ml-bad'}`}>
      <p><strong>Resultado de prueba: {checked.score}% ({checked.correct} de {checked.total}).</strong> {checked.score >= A2_FINAL_EXAM_PASS ? 'Aprobaría.' : 'No aprobaría.'} No se guardó nada.</p>
      <p>{checked.bySection.map(item => `${item.label}: ${item.correct}/${item.total}`).join(' · ')}</p>
    </div>}
  </form>
}

/** Personal: el examen con la clave del servidor; sin la migración, las preguntas sin respuestas. */
function StaffExam() {
  const key = useA2FinalExamKey()
  if (key.loading) return <p className="loading-text">Cargando el examen…</p>
  if (!key.key) return <>
    <p className="ml-feedback ml-bad" role="note">{key.missing ? NOT_READY : 'No pudimos cargar las respuestas del examen. Inténtalo de nuevo.'}</p>
    <A2ExamForm />
  </>
  return <A2ExamForm answerKey={key.key} />
}

/** Revisor: el examen completo con las respuestas a la vista; se corrige aquí y no se guarda nada. */
export default function A2FinalExamReview() {
  return <ReviewModeContext.Provider value={true}>
    <div className="page-shell rv-page" style={{ maxWidth: 760 }}>
      <div className="rv-banner" role="note"><strong>Modo revisor · Examen final de A2.</strong> Respuestas a la vista. Nada se guarda. <Link to="/revisor">← Volver al revisor</Link></div>
      <div className="cycle-header">
        <div className="cycle-level-badge">A2 · Examen final</div>
        <h1 className="cycle-title">{A2_FINAL_EXAM.title}</h1>
        <p className="cycle-subtitle">{A2_FINAL_EXAM.intro}</p>
      </div>
      <p className="tp-hint">Los alumnos lo presentarán cuando A2 se abra: se habilita al aprobar las Unidades 1 a 8, se califica en el servidor y con {A2_FINAL_EXAM_PASS}% o más pasan a B1.</p>
      <StaffExam />
    </div>
  </ReviewModeContext.Provider>
}
