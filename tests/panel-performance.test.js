// Panel más rápido: menos consultas encadenadas y repetidas, con el mismo resultado que antes, y un inicio propio para el personal.
import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { createServer } from 'vite'

process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:9'
process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'
const server = await createServer({ configFile: false, logLevel: 'silent', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } })
after(() => server.close())
const load = path => server.ssrLoadModule(path)
const { loadActiveCycleData, createSharedLoader } = await load('/src/lib/cycleData.js')
const { attachLessonProgress } = await load('/src/data/moduleLessonProgress.js')
const { previousA1Progress, readEnrollmentProgress } = await load('/src/data/useA1Course.js')
const { fetchLegacyA1Progress } = await load('/src/services/teacherService.js')
const { legacyCreditByStudent } = await load('/src/data/courseProgress.js')
const { AuthContext } = await load('/src/contexts/auth-context.js')
const { default: AppHome } = await load('/src/pages/AppHome.jsx')
const { default: StaffHome } = await load('/src/pages/StaffHome.jsx')

// ── Base simulada: cada consulta tarda un poco, así se ve cuántas corren a la vez ──
const ENROLLMENT = { id: 'e1', cycle_id: 'c1', status: 'active', cycles: { cefr_level: 'A1', title: 'A1', duration_weeks_min: 8, duration_weeks_max: 12 } }
const MODULES = [{ id: 'm1', order_index: 1, title: 'Uno', skill_type: 'grammar' }, { id: 'm2', order_index: 2, title: 'Dos', skill_type: 'vocab' }]
const LESSONS = [{ id: 'l1', module_id: 'm1', order_index: 1 }, { id: 'l2', module_id: 'm1', order_index: 2 }, { id: 'l3', module_id: 'm2', order_index: 1 }]
const PROGRESS = [{ module_id: 'm1', status: 'completed', quiz_score: 80, completed_at: '2026-11-01' }]
const CHECKPOINTS = [{ id: 'k1', after_module_order: 2, title: 'Punto', min_score_to_pass: 70 }]
const ATTEMPTS = [{ checkpoint_id: 'k1', score: 60, passed: false, attempted_at: '2026-11-02' }]
const SAVED = [{ lesson_id: 'l1' }]

function fakeClient(overrides = {}) {
  const calls = []; let active = 0; let maxActive = 0
  const handlers = {
    enrollments: q => (q.select.includes('module_progress(') ? { data: [{ id: 'e0', module_progress: PROGRESS }, { id: 'e9', module_progress: [] }], error: null } : { data: ENROLLMENT, error: null }),
    modules: q => ({ data: q.select.includes('lessons(') ? MODULES.map(m => ({ ...m, lessons: LESSONS.filter(l => l.module_id === m.id).map(({ id, order_index }) => ({ id, order_index })) })) : MODULES, error: null }),
    lessons: () => ({ data: LESSONS, error: null }),
    module_progress: () => ({ data: PROGRESS, error: null }),
    checkpoints: () => ({ data: CHECKPOINTS, error: null }),
    checkpoint_attempts: () => ({ data: ATTEMPTS, error: null }),
    lesson_progress: () => ({ data: SAVED, error: null }),
    cycles: () => ({ data: [{ id: 'c1', modules: MODULES.map(m => ({ ...m, lessons: LESSONS.filter(l => l.module_id === m.id).map(({ id, order_index }) => ({ id, order_index })) })) }], error: null }),
    ...overrides,
  }
  return {
    calls,
    get maxActive() { return maxActive },
    from(table) {
      const q = { table, select: '', filters: [] }
      const builder = {}
      for (const name of ['eq', 'neq', 'in', 'order', 'limit']) builder[name] = (...args) => { q.filters.push([name, ...args]); return builder }
      builder.select = columns => { q.select = columns; return builder }
      builder.maybeSingle = () => builder
      builder.single = () => builder
      builder.then = (resolve, reject) => (async () => {
        calls.push(table); active += 1; maxActive = Math.max(maxActive, active)
        await new Promise(done => setTimeout(done, 5))
        active -= 1
        return handlers[table](q)
      })().then(resolve, reject)
      return builder
    },
  }
}

// La versión secuencial anterior (7 consultas una tras otra), para comprobar que el resultado no cambió.
async function legacyLoad(client, user) {
  const { data: enrollment } = await client.from('enrollments').select('id, cycle_id, status, cycles(cefr_level, title, duration_weeks_min, duration_weeks_max)').eq('user_id', user.id).maybeSingle()
  const { data: modules } = await client.from('modules').select('id, order_index, title, skill_type').eq('cycle_id', enrollment.cycle_id)
  const { data: progress } = await client.from('module_progress').select('module_id').eq('enrollment_id', enrollment.id)
  const { data: checkpoints } = await client.from('checkpoints').select('id')
  const { data: checkpointAttempts } = await client.from('checkpoint_attempts').select('checkpoint_id')
  const lessonRes = await client.from('lessons').select('id,module_id,order_index').in('module_id', modules.map(m => m.id))
  const savedRes = await client.from('lesson_progress').select('lesson_id').eq('user_id', user.id).in('lesson_id', lessonRes.data.map(l => l.id))
  return { data: { enrollment, modules: attachLessonProgress(modules, lessonRes.data, savedRes.data.map(r => r.lesson_id)), progress, checkpoints, checkpointAttempts, lessons: lessonRes.data, completedLessonIds: savedRes.data.map(r => r.lesson_id) }, error: null }
}

const user = { id: 'u1' }

test('el ciclo activo devuelve exactamente lo mismo que la versión secuencial anterior', async () => {
  const nuevo = await loadActiveCycleData(fakeClient(), user)
  const antes = await legacyLoad(fakeClient(), user)
  assert.deepEqual(nuevo, antes)
  assert.equal(nuevo.data.modules.length, 2)
  assert.deepEqual(nuevo.data.completedLessonIds, ['l1'])
})

test('el ciclo activo corre en 2 capas: módulos, progreso, checkpoints, intentos y lecciones guardadas van a la vez', async () => {
  const client = fakeClient()
  await loadActiveCycleData(client, user)
  assert.deepEqual(client.calls.slice(0, 1), ['enrollments'])
  assert.deepEqual([...client.calls.slice(1)].sort(), ['checkpoint_attempts', 'checkpoints', 'lesson_progress', 'modules', 'module_progress'].sort())
  assert.equal(client.calls.length, 6, 'ya no se pide la tabla lessons aparte ni las lecciones guardadas después')
  assert.equal(client.maxActive, 5)
})

test('el ciclo activo: sin sesión, sin matrícula y errores', async () => {
  assert.equal((await loadActiveCycleData(fakeClient(), null)).error.message, 'No hay sesión activa')
  assert.deepEqual(await loadActiveCycleData(fakeClient({ enrollments: () => ({ data: null, error: null }) }), user), { data: null, error: null })
  const boom = new Error('sin permiso')
  assert.equal((await loadActiveCycleData(fakeClient({ enrollments: () => ({ data: null, error: boom }) }), user)).error, boom)
  const client = fakeClient({ checkpoints: () => ({ data: null, error: boom }) })
  assert.equal((await loadActiveCycleData(client, user)).error, boom)
  const failedLessons = fakeClient({ lesson_progress: () => ({ data: null, error: boom }) })
  assert.equal((await loadActiveCycleData(failedLessons, user)).error, boom)
  const noEnrollment = fakeClient({ enrollments: () => ({ data: null, error: boom }) })
  await loadActiveCycleData(noEnrollment, user)
  assert.deepEqual(noEnrollment.calls, ['enrollments'], 'sin matrícula no se pide nada más')
  const noLessons = await loadActiveCycleData(fakeClient({ modules: () => ({ data: [], error: null }) }), user)
  assert.deepEqual(noLessons.data.lessons, [])
})

test('la consulta compartida: dos peticiones a la vez hacen una sola consulta y cada una recibe su copia', async () => {
  let loads = 0
  const shared = createSharedLoader(async () => { loads += 1; await new Promise(done => setTimeout(done, 5)); return { data: { modules: [{ id: 'a' }] }, error: null } })
  const [a, b] = await Promise.all([shared('u1'), shared('u1')])
  assert.equal(loads, 1)
  a.data.modules.push({ id: 'b' })
  assert.equal(b.data.modules.length, 1, 'alterar la copia de uno no cambia la del otro')
  await shared('u1')
  assert.equal(loads, 2, 'terminada la consulta, la siguiente vuelve a leer: no hay datos viejos en memoria')
  await Promise.all([shared('u1'), shared('u2')])
  assert.equal(loads, 4, 'cada usuario tiene su propia consulta')
  const failing = createSharedLoader(async () => ({ data: null, error: new Error('x') }))
  assert.equal((await failing('u1')).error.message, 'x')
})

test('progreso de matrículas anteriores de A1: una consulta de usuario y el filtro se hace después', async () => {
  const todas = [{ id: 'e1', cycle_id: 'c1', module_progress: [{ module_id: 'activa' }] }, { id: 'e0', cycle_id: 'c1', module_progress: PROGRESS }, { id: 'e9', cycle_id: 'c1', module_progress: [] }, { id: 'ex', cycle_id: 'c2', module_progress: [{ module_id: 'otro-ciclo' }] }]
  const client = fakeClient({ enrollments: () => ({ data: todas, error: null }) })
  const all = await readEnrollmentProgress('u1', client)
  assert.deepEqual(client.calls, ['enrollments'])
  const { rows, error } = previousA1Progress(all, { id: 'e1', cycle_id: 'c1' })
  assert.equal(error, null)
  assert.deepEqual(rows, PROGRESS, 'solo matrículas anteriores del mismo ciclo: ni la activa ni las de otros ciclos')
  const failing = previousA1Progress(await readEnrollmentProgress('u1', fakeClient({ enrollments: () => ({ data: null, error: new Error('no') }) })), { id: 'e1', cycle_id: 'c1' })
  assert.deepEqual(failing.rows, []); assert.equal(failing.error.message, 'no')
})

test('panel docente: el reconocimiento de A1 se lee en 2 capas y da el mismo resultado', async () => {
  const lessonRows = [{ user_id: 's1', lesson_id: 'l1' }, { user_id: 's1', lesson_id: 'l2' }]
  const moduleRows = [{ module_id: 'm1', status: 'completed', quiz_score: 90, enrollments: { user_id: 's2' } }]
  const client = fakeClient({ lesson_progress: () => ({ data: lessonRows, error: null }), module_progress: () => ({ data: moduleRows, error: null }) })
  const { data, error } = await fetchLegacyA1Progress(client)
  assert.equal(error, null)
  const esperado = legacyCreditByStudent({ modules: MODULES.map(({ id, order_index }) => ({ id, order_index })), lessons: LESSONS, lessonRows, moduleRows: moduleRows.map(row => ({ ...row, user_id: row.enrollments.user_id })) })
  assert.deepEqual([...data.entries()], [...esperado.entries()])
  assert.deepEqual(client.calls, ['cycles', 'lesson_progress', 'module_progress'])
  const vacio = await fetchLegacyA1Progress(fakeClient({ cycles: () => ({ data: [], error: null }) }))
  assert.equal(vacio.data.size, 0)
  const roto = await fetchLegacyA1Progress(fakeClient({ cycles: () => ({ data: null, error: new Error('x') }) }))
  assert.equal(roto.data.size, 0); assert.equal(roto.error.message, 'x')
})

// ── Inicio del personal ──
const page = (role, element = h(AppHome)) => renderToString(h(AuthContext.Provider, { value: { user: { id: 'u1' }, session: {}, loading: false, role, profile: { full_name: 'Ana Pérez', role } } },
  h(MemoryRouter, { initialEntries: ['/app'] }, h(Routes, null, h(Route, { path: '*', element })))))

test('el docente ve su inicio y no la pantalla «Elige cómo empezar» del alumno', () => {
  const html = page('teacher')
  assert.match(html, /Hola, (<!-- -->)?Ana Pérez/)
  assert.match(html, /Tu espacio docente/)
  for (const route of ['/teacher"', '/teacher/buzon"', '/revisor"']) assert.ok(html.includes(`href="${route}`), route)
  assert.doesNotMatch(html, /Elige cómo empezar|Palabras para repasar|Cargando tu panel/)
  assert.doesNotMatch(html, /Usuarios y roles/)
})

test('el administrador ve además Usuarios y roles', () => {
  const html = page('admin')
  assert.match(html, /Tu espacio de administración/)
  assert.match(html, /Usuarios y roles/)
  assert.ok(html.includes('href="/usuarios"'))
  assert.match(renderToString(h(AuthContext.Provider, { value: { user: { id: 'u1' }, role: 'admin', profile: { full_name: '' }, signOut() {} } }, h(MemoryRouter, null, h(StaffHome)))), /Hola, (<!-- -->)?docente/)
})

test('el alumno sigue viendo su panel', () => {
  const html = page('student')
  assert.match(html, /Cargando tu panel/)
  assert.doesNotMatch(html, /Tu espacio docente|Buzón docente/)
})
