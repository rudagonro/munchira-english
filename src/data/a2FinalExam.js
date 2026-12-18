import exam from '../../content/a2/final-exam.json' with { type: 'json' }

// Examen final de A2. Se califica en el servidor (submit_a2_final_exam, migración 20261218000100); aquí solo se
// decide qué mostrar. Aprobar pasa al alumno a B1, que está en preparación (lista de espera).
// Este archivo NO trae las respuestas: la clave solo vive en el servidor; el revisor la pide con
// staff_a2_final_exam_key(). Mientras A2 no esté abierto a los alumnos, solo el personal lo ve en el revisor.
export const A2_FINAL_EXAM = exam
export const A2_FINAL_EXAM_REVIEW_PATH = '/revisor/A2/examen-final'
export const A2_FINAL_EXAM_PASS = exam.pass_score
export const A2_FINAL_EXAM_COOLDOWN_MIN = exam.cooldown_minutes

/** Puntaje local (revisor o personal, con la clave del servidor): mismo cálculo que el servidor. */
export function scoreA2FinalExam(answers, key) {
  const correct = key.filter((value, index) => answers[index] === value).length
  return { correct, total: key.length, score: Math.round((correct * 100) / key.length) }
}

/** Códigos de «la función o la tabla aún no existe» (migración sin aplicar). */
export function isMissingA2FinalExamBackend(error) {
  return ['PGRST202', 'PGRST205', '42P01', '42883'].includes(error?.code)
}
