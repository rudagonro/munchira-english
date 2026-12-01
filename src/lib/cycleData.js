import { attachLessonProgress } from '../data/moduleLessonProgress'

/**
 * Datos del ciclo activo del alumno: matrícula, módulos con sus lecciones, progreso, checkpoints y lecciones
 * guardadas. Devuelve exactamente lo mismo que la versión secuencial anterior, pero en 2 «capas» en vez de 7
 * consultas una tras otra: (1) matrícula; (2) módulos con sus lecciones, progreso de módulos, checkpoints, intentos
 * y lecciones guardadas del ciclo, todo a la vez. Solo lectura.
 */
export async function loadActiveCycleData(client, user) {
  if (!user) return { data: null, error: new Error('No hay sesión activa') }

  const { data: enrollment, error: enrollError } = await client
    .from('enrollments')
    .select('id, cycle_id, status, cycles(cefr_level, title, duration_weeks_min, duration_weeks_max)')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .order('started_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (enrollError) return { data: null, error: enrollError }
  if (!enrollment) return { data: null, error: null } // sin inscripción activa, no es un error

  const [modulesRes, progressRes, checkpointsRes, attemptsRes, savedRes] = await Promise.all([
    client.from('modules')
      .select('id, order_index, title, skill_type, lessons(id, order_index)')
      .eq('cycle_id', enrollment.cycle_id)
      .order('order_index')
      .order('order_index', { referencedTable: 'lessons' }),
    client.from('module_progress')
      .select('module_id, status, quiz_score, completed_at')
      .eq('enrollment_id', enrollment.id),
    client.from('checkpoints')
      .select('id, after_module_order, title, min_score_to_pass')
      .eq('cycle_id', enrollment.cycle_id)
      .order('after_module_order'),
    client.from('checkpoint_attempts')
      .select('checkpoint_id, score, passed, attempted_at')
      .eq('enrollment_id', enrollment.id)
      .order('attempted_at', { ascending: false }),
    // Las lecciones guardadas de ESTE ciclo, filtradas en la base (así no hay que esperar a conocer los módulos).
    client.from('lesson_progress')
      .select('lesson_id, lessons!inner(module_id, modules!inner(cycle_id))')
      .eq('user_id', user.id)
      .eq('lessons.modules.cycle_id', enrollment.cycle_id),
  ])
  if (modulesRes.error) return { data: null, error: modulesRes.error }
  if (progressRes.error) return { data: null, error: progressRes.error }
  if (checkpointsRes.error) return { data: null, error: checkpointsRes.error }
  if (attemptsRes.error) return { data: null, error: attemptsRes.error }
  if (savedRes.error) return { data: null, error: savedRes.error }

  const modules = (modulesRes.data ?? []).map(({ id, order_index, title, skill_type }) => ({ id, order_index, title, skill_type }))
  const lessons = (modulesRes.data ?? []).flatMap(module => (module.lessons ?? []).map(lesson => ({ id: lesson.id, module_id: module.id, order_index: lesson.order_index })))

  const completedLessonIds = savedRes.data.map(row => row.lesson_id)
  return {
    data: {
      enrollment,
      modules: attachLessonProgress(modules, lessons, completedLessonIds),
      progress: progressRes.data,
      checkpoints: checkpointsRes.data,
      checkpointAttempts: attemptsRes.data,
      lessons,
      completedLessonIds,
    },
    error: null,
  }
}

/**
 * Comparte la consulta en curso entre quienes la piden a la vez (el panel y el resumen de A1 la pedían los dos).
 * Cada quien recibe su propia copia, así que ninguno puede alterar lo que ve el otro. Una vez terminada, la
 * siguiente petición vuelve a consultar: no guarda nada en memoria.
 */
export function createSharedLoader(load) {
  const inflight = new Map()
  return function shared(key, ...args) {
    let request = inflight.get(key)
    if (!request) {
      request = Promise.resolve(load(...args)).finally(() => { if (inflight.get(key) === request) inflight.delete(key) })
      inflight.set(key, request)
    }
    return request.then(result => ({ data: result.data ? structuredClone(result.data) : result.data, error: result.error }))
  }
}
