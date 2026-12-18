// Examen final de A2 (como el de A1): 30 preguntas de las Unidades 1–8, 70% para aprobar, calificado en el
// servidor, y paso a B1, que está en preparación. Mientras A2 no esté abierto, solo el personal lo ve en el revisor.
import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'
import { addUser, asAnon, asUser, createDb } from './helpers/db.js'
import units from '../content/a2/units.json' with { type: 'json' }
import answerKey from '../content/a2/final-exam-key.json' with { type: 'json' }
import { A2_FINAL_EXAM, A2_FINAL_EXAM_REVIEW_PATH, scoreA2FinalExam } from '../src/data/a2FinalExam.js'

const src = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const MIGRATION = readFileSync(new URL('../supabase/migrations/20261218000100_a2_final_exam.sql', import.meta.url), 'utf8')
const { questions } = A2_FINAL_EXAM
const KEY = answerKey.key
const unit = number => units.modules.find(item => item.order === number).practice

test('contenido: 30 preguntas de las Unidades 1–8 en vocabulario, gramática, escucha y lectura, 70% para aprobar', () => {
  assert.equal(questions.length, 30)
  assert.equal(A2_FINAL_EXAM.level, 'A2')
  assert.equal(A2_FINAL_EXAM.pass_score, 70)
  const bySection = Object.groupBy(questions, question => question.section)
  assert.deepEqual(Object.keys(bySection).sort(), ['grammar', 'listening', 'reading', 'vocab'])
  for (const items of Object.values(bySection)) assert.ok(items.length >= 6)
  assert.deepEqual([...new Set(questions.map(question => question.unit))].sort(), [1, 2, 3, 4, 5, 6, 7, 8], 'cubre todas las unidades')
  assert.equal(new Set(questions.map(question => question.id)).size, 30)
  for (const question of questions) {
    assert.equal(question.options.length, 4, question.id)
    assert.equal(new Set(question.options).size, 4, `${question.id}: opciones distintas`)
    assert.ok(answerKey.why[question.id], `${question.id}: explica la respuesta (en la clave)`)
    assert.equal('correct_idx' in question || 'why' in question, false, `${question.id}: sin respuesta en el navegador`)
    if (question.section === 'reading') assert.ok(A2_FINAL_EXAM.passages[question.passage], question.id)
  }
  assert.equal(KEY.length, 30)
  assert.ok(KEY.every(value => Number.isInteger(value) && value >= 0 && value < 4))
  assert.equal(new Set(KEY).size, 4, 'la respuesta no está siempre en la misma posición')
})

test('lectura y escucha usan textos de las unidades A2 (su audio sale con el de cada unidad, sin voces nuevas)', () => {
  const squash = text => text.replace(/\s+/g, ' ').trim()
  for (const passage of Object.values(A2_FINAL_EXAM.passages)) assert.equal(squash(passage.text), squash(unit(passage.unit).reading.text))
  const listening = questions.filter(question => question.section === 'listening')
  assert.ok(listening.length >= 6)
  for (const question of listening) assert.ok(unit(question.unit_audio).dictation.includes(question.audio), `${question.id}: «${question.audio}» es un dictado de su unidad`)
  assert.doesNotMatch(src('pages/A2FinalExam.jsx'), /generate|elevenlabs|tts/i, 'solo audio ya grabado')
})

test('la clave del examen no llega al navegador y la del servidor coincide con content/a2/final-exam-key.json', () => {
  assert.doesNotMatch(src('data/a2FinalExam.js'), /final-exam-key|correct_idx/)
  assert.doesNotMatch(src('pages/A2FinalExam.jsx'), /final-exam-key/)
  const sqlKey = JSON.parse(/as \$\$ select '(\[[0-9,]+\])'::jsonb \$\$;/.exec(MIGRATION)[1])
  assert.deepEqual(sqlKey, KEY)
  assert.match(MIGRATION, /v_pass integer := 70;/)
  assert.match(MIGRATION, new RegExp(`v_cooldown interval := interval '${A2_FINAL_EXAM.cooldown_minutes} minutes'`))
  assert.deepEqual(scoreA2FinalExam(KEY, KEY), { correct: 30, total: 30, score: 100 })
  assert.equal(scoreA2FinalExam(KEY.map((value, index) => index < 21 ? value : (value + 1) % 4), KEY).score, 70)
})

test('la migración del examen A2 es aditiva: tabla y funciones nuevas, nada existente se toca', () => {
  const outside = MIGRATION.replace(/--.*$/gm, '').split('$$').filter((_, index) => index % 2 === 0).join('\n')
    .replace(/alter table public\.a2_final_exam_progress enable row level security;/g, '')
  assert.doesNotMatch(outside, /\b(alter table|drop table|drop function|delete from|truncate|update public\.|insert into)\b/i)
  assert.match(outside, /create table if not exists public\.a2_final_exam_progress/)
  assert.doesNotMatch(MIGRATION, /insert into public\.level_waitlist/, 'no escribe en la lista de espera de A1')
  assert.match(outside, /revoke all on function public\.submit_a2_final_exam\(jsonb\) from public, anon;/)
  const body = MIGRATION.split('create or replace function public.submit_a2_final_exam')[1]
  assert.ok(body.indexOf("pg_advisory_xact_lock(hashtext('nivelo:' || v_uid::text))") > 0)
  assert.ok(body.indexOf('pg_advisory_xact_lock') < body.indexOf('from public.a2_final_exam_progress where user_id = v_uid'))
})

test('revisor: ruta solo para el personal y tarjeta en la vista previa de A2', () => {
  const app = src('App.jsx')
  assert.match(app, /path="\/revisor\/A2\/examen-final" element=\{<ProtectedRoute allowedRoles=\{\['teacher', 'admin'\]\}><Pg><Layout><Pg><A2FinalExamReview \/><\/Pg><\/Layout>/)
  assert.doesNotMatch(app, /path="\/cursos\/A2\/examen-final"/, 'los alumnos lo verán cuando A2 se abra')
  assert.match(src('pages/ReviewerMode.jsx'), /to=\{A2_FINAL_EXAM_REVIEW_PATH\}/)
  assert.equal(A2_FINAL_EXAM_REVIEW_PATH, '/revisor/A2/examen-final')
  assert.match(src('data/useA2FinalExam.js'), /supabase\.rpc\('staff_a2_final_exam_key'\)/)
  assert.doesNotMatch(src('pages/A2FinalExam.jsx'), /\.rpc\(|\.insert\(|\.update\(|\.upsert\(/, 'el revisor no guarda nada')
})

process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:9'
process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'
const server = await createServer({ configFile: false, logLevel: 'silent', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } })
after(() => server.close())

test('revisor: el examen completo con las respuestas a la vista; sin la clave, solo las preguntas', async () => {
  const { AuthContext } = await server.ssrLoadModule('/src/contexts/auth-context.js')
  const { default: A2FinalExamReview, A2ExamForm } = await server.ssrLoadModule('/src/pages/A2FinalExam.jsx')
  const { ReviewModeContext } = await server.ssrLoadModule('/src/contexts/review-mode-context.js')
  const auth = { user: { id: 'staff-1' }, session: {}, loading: false, role: 'admin', profile: { role: 'admin' } }
  const shell = renderToString(h(AuthContext.Provider, { value: auth }, h(MemoryRouter, null, h(A2FinalExamReview))))
  assert.match(shell, /Modo revisor · Examen final de A2/)
  assert.match(shell, /Nada se guarda/)
  assert.match(shell, /Cargando el examen/, 'la clave se pide al servidor')
  const wrap = props => renderToString(h(AuthContext.Provider, { value: auth }, h(ReviewModeContext.Provider, { value: true }, h(MemoryRouter, null, h(A2ExamForm, props)))))
  const html = wrap({ answerKey: KEY })
  assert.equal((html.match(/class="rv-answer"/g) ?? []).length, 30)
  assert.match(html, /Comprobar \(no se guarda\)/)
  for (const title of ['Vocabulario', 'Gramática', 'Escucha', 'Lectura']) assert.match(html, new RegExp(`>${title}<`))
  assert.match(html, /La gripa de Tomás/); assert.match(html, /Un viaje a San Agustín/)
  const bare = wrap({})
  assert.equal((bare.match(/class="rv-answer"/g) ?? []).length, 0)
  assert.doesNotMatch(bare, /Comprobar/)
})

// ---- PostgreSQL ---------------------------------------------------------------------------------------
// a2_unit_progress llega con la migración que abre A2; aquí se crea igual que a1_unit_progress para simularla.
const A2_UNIT_TABLE = `create table public.a2_unit_progress (
  user_id uuid not null references auth.users(id) on delete cascade, unit_number integer not null,
  best_score integer not null, last_score integer not null, completed_at timestamptz, primary key (user_id, unit_number))`

async function setup({ unitTable = true } = {}) {
  const db = await createDb()
  if (unitTable) await db.query(A2_UNIT_TABLE)
  const student = await addUser(db, { email: 'alumna@x.test' })
  const other = await addUser(db, { email: 'otra@x.test' })
  const teacher = await addUser(db, { email: 'profe@x.test', role: 'teacher' })
  const otherTeacher = await addUser(db, { email: 'profe2@x.test', role: 'teacher' })
  const admin = await addUser(db, { email: 'admin@x.test', role: 'admin' })
  const cycleId = async level => {
    const found = (await db.query('select id from public.cycles where cefr_level = $1', [level])).rows[0]
    return found?.id ?? (await db.query("insert into public.cycles(cefr_level,title,duration_weeks_min,duration_weeks_max) values ($1::public.cefr_level,$2,8,12) returning id", [level, `Curso ${level}`])).rows[0].id
  }
  const a1 = await cycleId('A1'); const a2 = await cycleId('A2'); const b1 = await cycleId('B1')
  const enrollment = (await db.query("insert into public.enrollments(user_id,cycle_id,status) values ($1,$2,'active') returning id", [student, a2])).rows[0].id
  await db.query("insert into public.enrollments(user_id,cycle_id,status) values ($1,$2,'active')", [other, a2])
  await db.query('insert into public.teacher_students(teacher_id,student_id) values ($1,$2)', [teacher, student])
  return { db, student, other, teacher, otherTeacher, admin, a1, a2, b1, enrollment }
}
const passUnits = (db, user, n = 8) => db.query(`insert into public.a2_unit_progress(user_id,unit_number,best_score,last_score,completed_at)
  select $1::uuid, n, 80, 80, now() from generate_series(1, $2::int) n on conflict do nothing`, [user, n])
const submit = (c, answers) => c.query('select public.submit_a2_final_exam($1::jsonb) as r', [JSON.stringify(answers)]).then(result => result.rows[0].r)
const wrong = KEY.map((value, index) => index < 15 ? value : (value + 1) % 4) // 50%

test('PostgreSQL: sin el avance por unidades de A2 (aún no existe) el examen está cerrado para todos', async () => {
  const { db, student } = await setup({ unitTable: false })
  try {
    await asUser(db, student, async c => { await assert.rejects(submit(c, KEY), /final_exam_locked/) })
    assert.equal((await db.query('select count(*)::int n from public.a2_final_exam_progress')).rows[0].n, 0)
  } finally { await db.close() }
})

test('PostgreSQL: bloqueado sin las 8 unidades; un intento fallido espera 15 minutos; aprobar pasa a B1 con historial', async () => {
  const { db, student, a2, b1, enrollment } = await setup()
  try {
    await passUnits(db, student, 7)
    await asUser(db, student, async c => { await assert.rejects(submit(c, KEY), /final_exam_locked/) })
    await passUnits(db, student)
    await asUser(db, student, async c => {
      await assert.rejects(submit(c, KEY.slice(1)), /invalid_answers/)
      await assert.rejects(submit(c, KEY.map(() => 4)), /invalid_answers/)
      const failed = await submit(c, wrong)
      assert.equal(failed.score, 50); assert.equal(failed.passed, false); assert.ok(failed.next_attempt_at)
      await assert.rejects(submit(c, KEY), /final_exam_cooldown/, 'hay que esperar antes de repetir')
      await assert.rejects(c.query('update public.a2_final_exam_progress set passed_at = now()'), /permission denied/)
    })
    await db.query("update public.a2_final_exam_progress set last_attempt_at = now() - interval '16 minutes' where user_id = $1", [student])
    await asUser(db, student, async c => {
      const passed = await submit(c, KEY)
      assert.equal(passed.score, 100); assert.equal(passed.passed, true); assert.equal(passed.promoted_to, 'B1'); assert.equal(passed.attempts, 2)
      const again = await submit(c, wrong)
      assert.equal(again.already_passed, true, 'aprobado una vez, no se vuelve a calificar'); assert.equal(again.best_score, 100)
    })
    const enrollments = (await db.query('select id, cycle_id, status::text, completed_at from public.enrollments where user_id = $1', [student])).rows
    assert.equal(enrollments.length, 2)
    const old = enrollments.find(row => row.id === enrollment)
    assert.equal(old.status, 'completed'); assert.ok(old.completed_at); assert.equal(old.cycle_id, a2)
    const next = enrollments.find(row => row.id !== enrollment)
    assert.equal(next.status, 'active'); assert.equal(next.cycle_id, b1)
    assert.equal((await db.query('select count(*)::int n from public.level_waitlist')).rows[0].n, 0, 'no toca la lista de espera de A1')
  } finally { await db.close() }
})

test('PostgreSQL: si vuelve a A2 tras aprobar, regresa a B1 sin recalificar; una B1 en pausa se reactiva', async () => {
  const { db, student, a2, b1 } = await setup()
  try {
    await db.query("insert into public.enrollments(user_id,cycle_id,status,started_at) values ($1,$2,'paused', now() - interval '30 days')", [student, b1])
    await passUnits(db, student)
    await asUser(db, student, async c => { assert.equal((await submit(c, KEY)).passed, true) })
    assert.deepEqual((await db.query('select status::text from public.enrollments where user_id = $1 and cycle_id = $2', [student, b1])).rows, [{ status: 'active' }])
    await db.query("update public.enrollments set status = 'paused' where user_id = $1 and cycle_id = $2", [student, b1])
    await db.query("insert into public.enrollments(user_id,cycle_id,status) values ($1,$2,'active')", [student, a2])
    await asUser(db, student, async c => {
      const again = await submit(c, [])
      assert.equal(again.already_passed, true); assert.equal(again.promoted_to, 'B1'); assert.equal(again.attempts, 1)
    })
    const active = (await db.query("select c.cefr_level::text level from public.enrollments e join public.cycles c on c.id = e.cycle_id where e.user_id = $1 and e.status = 'active'", [student])).rows
    assert.deepEqual(active, [{ level: 'B1' }])
    assert.equal((await db.query('select count(*)::int n from public.enrollments where user_id = $1 and cycle_id = $2', [student, b1])).rows[0].n, 1, 'reactiva la B1, no la duplica')
  } finally { await db.close() }
})

test('PostgreSQL: el personal no lo presenta; solo alumnos de A2; cada quien ve lo suyo; la clave solo para el personal', async () => {
  const { db, student, other, teacher, otherTeacher, admin, a1 } = await setup()
  try {
    await passUnits(db, student); await passUnits(db, admin)
    await asUser(db, student, async c => { await submit(c, wrong) })
    await asUser(db, admin, async c => { await assert.rejects(submit(c, KEY), /staff_no_write/) })
    await asUser(db, teacher, async c => { await assert.rejects(submit(c, KEY), /staff_no_write/) })
    await asUser(db, other, async c => {
      assert.equal((await c.query('select * from public.a2_final_exam_progress')).rows.length, 0, 'no ve el examen de otra persona')
      await assert.rejects(c.query('insert into public.a2_final_exam_progress(user_id,best_score,last_score) values ($1,100,100)', [other]), /permission denied/)
    })
    const inA1 = await addUser(db, { email: 'en-a1@x.test' })
    await db.query("insert into public.enrollments(user_id,cycle_id,status) values ($1,$2,'active')", [inA1, a1])
    await passUnits(db, inA1)
    await asUser(db, inA1, async c => { await assert.rejects(submit(c, KEY), /no_active_a2_enrollment/) })
    await asUser(db, teacher, async c => { assert.deepEqual((await c.query('select user_id, best_score from public.a2_final_exam_progress')).rows, [{ user_id: student, best_score: 50 }]) })
    await asUser(db, otherTeacher, async c => { assert.equal((await c.query('select * from public.a2_final_exam_progress')).rows.length, 0) })
    await asUser(db, admin, async c => { assert.equal((await c.query('select * from public.a2_final_exam_progress')).rows.length, 1) })
    await asAnon(db, async c => {
      await assert.rejects(submit(c, KEY), /permission denied/)
      await assert.rejects(c.query('select public.staff_a2_final_exam_key()'), /permission denied/)
    })
    await asUser(db, teacher, async c => { assert.deepEqual((await c.query('select public.staff_a2_final_exam_key() k')).rows[0].k, KEY) })
    await asUser(db, student, async c => {
      await assert.rejects(c.query('select public.staff_a2_final_exam_key()'), /forbidden/)
      await assert.rejects(c.query('select public.a2_final_exam_key()'), /permission denied/)
      await assert.rejects(c.query('select public.a2_final_exam_promote($1)', [student]), /permission denied/)
      await assert.rejects(c.query('select public.a2_final_exam_units_passed($1)', [student]), /permission denied/)
    })
    await db.query('update public.profiles set suspended_at = now() where id = $1', [other])
    await passUnits(db, other)
    await asUser(db, other, async c => { await assert.rejects(submit(c, KEY), /account_suspended/) })
  } finally { await db.close() }
})
