// Avisos en la app (pausa 2/4/7, bienvenida, repaso acumulado, novedades) y buzón con RLS, sobre PostgreSQL real.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { addUser, asAnon, asUser, createDb } from './helpers/db.js'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const MIGRATIONS = ['supabase/migrations/20261128000100_student_notifications.sql', 'supabase/migrations/20261128000200_student_inbox.sql']

const daysAgo = n => `now() - interval '${n} days'`
async function setActivity(db, user, days) {
  await db.query(`insert into public.a1_learning_drafts(user_id, lesson_key, fields, updated_at) values ($1, 'unit:3', '{"step":1}', ${daysAgo(days)})
    on conflict (user_id, lesson_key) do update set updated_at = excluded.updated_at`, [user])
}
const refresh = (db, user) => asUser(db, user, c => c.query('select public.refresh_my_notifications()'))
const mine = (db, user) => asUser(db, user, async c => (await c.query('select kind, stage, body, link_path, read_at from public.student_notifications order by created_at, kind')).rows)

test('las migraciones nuevas solo agregan: no tocan tablas, filas ni políticas existentes', () => {
  for (const file of MIGRATIONS) {
    const sql = read(file).replace(/--.*$/gm, '')
    assert.doesNotMatch(sql, /\b(drop table|alter table public\.(?!notification_settings|student_notifications|content_announcements|inbox_threads|inbox_messages)|delete from|truncate)\b/i, file)
    assert.doesNotMatch(sql, /insert into public\.(profiles|a1_|module_|word_progress|enrollments)/i, file)
    assert.doesNotMatch(sql, /update public\.(profiles|a1_|module_|word_progress|enrollments)/i, file)
    assert.doesNotMatch(sql, /service_role.*key|net\.http|pg_net|smtp/i, `${file}: nada sale de la app`)
    for (const m of sql.matchAll(/create or replace function public\.(\w+)/g)) {
      assert.match(sql, new RegExp(`revoke all on function public\\.${m[1]}\\(`), `${m[1]}: sin permisos para anon`)
    }
  }
})

test('pausa: día 1 nada; días 2, 4 y 7 un aviso cada uno; máximo uno por día; bienvenida al volver', async () => {
  const db = await createDb()
  try {
    const s = await addUser(db, { email: 'ruben@x.test', metadata: { full_name: 'Rubén Prueba' } })
    await refresh(db, s)
    assert.equal((await mine(db, s)).length, 0, 'sin actividad nunca hay aviso de pausa')
    await setActivity(db, s, 1); await refresh(db, s)
    assert.equal((await mine(db, s)).length, 0, 'día 1: nada')
    await setActivity(db, s, 2); await refresh(db, s); await refresh(db, s)
    let rows = await mine(db, s)
    assert.equal(rows.length, 1, 'un solo aviso aunque abra la app varias veces')
    assert.equal(rows[0].body, 'Hola Rubén, hemos notado que has estado estudiando pero tu avance se pausó. Te recomendamos no demorar tanto para mantener la fluidez.')
    // Mismo día, la pausa avanza a 4 días (p. ej. reloj): sigue máximo 1 aviso de pausa hoy.
    await setActivity(db, s, 4); await refresh(db, s)
    assert.equal((await mine(db, s)).filter(r => r.kind === 'pause').length, 1, 'máximo un aviso de pausa por día')
    await db.query("update public.student_notifications set created_on = created_on - 3")
    await refresh(db, s)
    rows = await mine(db, s)
    assert.deepEqual(rows.map(r => r.stage), [2, 4])
    assert.match(rows[1].body, /^Hola Rubén, hace unos días que no entras/)
    await db.query("update public.student_notifications set created_on = created_on - 3")
    await setActivity(db, s, 7); await refresh(db, s)
    rows = await mine(db, s)
    assert.deepEqual(rows.map(r => r.stage), [2, 4, 7])
    assert.match(rows[2].body, /te extrañamos/)
    assert.equal(rows[2].link_path, '/cycle')
    // Vuelve a estudiar: un solo «bienvenido de nuevo».
    await setActivity(db, s, 0); await refresh(db, s); await refresh(db, s)
    rows = await mine(db, s)
    assert.equal(rows.filter(r => r.kind === 'welcome').length, 1)
    assert.match(rows.find(r => r.kind === 'welcome').body, /^¡Qué bueno verte de nuevo, Rubén!/)
  } finally { await db.close() }
})

test('pausa silenciada: no llegan avisos de pausa; marcar como leídos solo afecta lo propio', async () => {
  const db = await createDb()
  try {
    const s = await addUser(db, { email: 'a@x.test', metadata: { full_name: 'Ana' } })
    const other = await addUser(db, { email: 'b@x.test', metadata: { full_name: 'Beto' } })
    await asUser(db, s, c => c.query('select public.set_pause_notifications_muted(true)'))
    await setActivity(db, s, 3); await refresh(db, s)
    assert.equal((await mine(db, s)).length, 0)
    await setActivity(db, other, 3); await refresh(db, other)
    assert.equal((await mine(db, other)).length, 1)
    assert.equal((await mine(db, s)).length, 0, 'el alumno no ve los avisos de otro')
    await asUser(db, s, c => c.query('select public.mark_my_notifications_read()'))
    assert.equal((await mine(db, other))[0].read_at, null)
    // Sin escritura directa en las tablas.
    await asUser(db, s, async c => {
      await assert.rejects(c.query("insert into public.student_notifications(user_id, kind, body, created_on) values ($1, 'pause', 'x', current_date)", [s]))
      await assert.rejects(c.query('update public.notification_settings set mute_pause = false'))
    })
    await asAnon(db, async c => { await assert.rejects(c.query('select public.refresh_my_notifications()')) })
  } finally { await db.close() }
})

test('repaso acumulado: al día siguiente de aprobar la Unidad N y antes de empezar la N+1, una vez por unidad', async () => {
  const db = await createDb()
  try {
    const s = await addUser(db, { email: 'r@x.test', metadata: { full_name: 'Rubén' } })
    await db.query(`insert into public.a1_unit0_progress(user_id, best_score, last_score, completed_at, updated_at) values ($1, 90, 90, now(), now())`, [s])
    await refresh(db, s)
    assert.equal((await mine(db, s)).length, 0, 'el mismo día no se pide repaso')
    await db.query(`update public.a1_unit0_progress set completed_at = ${daysAgo(1)}, updated_at = ${daysAgo(1)} where user_id = $1`, [s])
    await refresh(db, s); await refresh(db, s)
    let rows = (await mine(db, s)).filter(r => r.kind === 'review')
    assert.equal(rows.length, 1)
    assert.equal(rows[0].body, 'Oye, Rubén, repasa lo visto ayer. Son unas pocas palabras de la Unidad 0 antes de empezar la Unidad 1.')
    assert.equal(rows[0].link_path, '/repaso-acumulado')
    await asUser(db, s, c => c.query('select public.complete_cumulative_review(0)'))
    assert.ok((await mine(db, s)).find(r => r.kind === 'review').read_at, 'al terminar el repaso el aviso queda leído')
    // Aprueba la Unidad 1 hoy; mañana el repaso cubre 0 y 1.
    await db.query(`insert into public.a1_unit_progress(user_id, unit_number, best_score, last_score, completed_at, updated_at) values ($1, 1, 85, 85, ${daysAgo(1)}, ${daysAgo(1)})`, [s])
    await refresh(db, s)
    rows = (await mine(db, s)).filter(r => r.kind === 'review')
    assert.equal(rows.length, 2)
    assert.match(rows[1].body, /de las Unidades 0 a 1 antes de empezar la Unidad 2\.$/)
    // Si ya empezó la Unidad 3 tras aprobar la 2, no se pide.
    await db.query(`insert into public.a1_unit_progress(user_id, unit_number, best_score, last_score, completed_at, updated_at) values ($1, 2, 85, 85, ${daysAgo(2)}, ${daysAgo(2)})`, [s])
    await db.query(`insert into public.a1_learning_drafts(user_id, lesson_key, fields) values ($1, 'unit:3', '{}')`, [s])
    await refresh(db, s)
    assert.equal((await mine(db, s)).filter(r => r.kind === 'review').length, 2)
    await asUser(db, s, async c => { await assert.rejects(c.query('select public.complete_cumulative_review(9)'), /invalid_unit/) })
  } finally { await db.close() }
})

test('novedades: solo el personal publica; todos los alumnos las leen; retiradas se ocultan', async () => {
  const db = await createDb()
  try {
    const s = await addUser(db, { email: 's@x.test' })
    const t = await addUser(db, { email: 't@x.test', role: 'teacher' })
    await asUser(db, s, async c => {
      await assert.rejects(c.query("select public.publish_content_announcement('unit', 'Hola hola', '', null)"), /staff_only/)
      await assert.rejects(c.query("insert into public.content_announcements(kind, title) values ('unit', 'xxx')"))
    })
    const id = await asUser(db, t, async c => (await c.query("select (public.publish_content_announcement('unit', 'Ya está disponible A2 · Unidad 1: Last weekend', '', '/cycle')).id")).rows[0].id)
    await asUser(db, t, async c => { await assert.rejects(c.query("select public.publish_content_announcement('otro', 'Título', '', null)")) })
    assert.equal((await asUser(db, s, c => c.query('select title from public.content_announcements'))).rows[0].title, 'Ya está disponible A2 · Unidad 1: Last weekend')
    await asUser(db, t, c => c.query('select public.retract_content_announcement($1)', [id]))
    assert.equal((await asUser(db, s, c => c.query('select 1 from public.content_announcements'))).rows.length, 0)
    // El personal no genera avisos de pausa (no deja datos de alumno).
    await setActivity(db, t, 5); await refresh(db, t)
    assert.equal((await db.query('select count(*)::int n from public.student_notifications where user_id = $1', [t])).rows[0].n, 0)
  } finally { await db.close() }
})

test('buzón: el alumno ve solo lo suyo; el personal ve todo y responde; estados Enviado/Respondido', async () => {
  const db = await createDb()
  try {
    const a = await addUser(db, { email: 'a@x.test', metadata: { full_name: 'Rubén Uno' } })
    const b = await addUser(db, { email: 'b@x.test', metadata: { full_name: 'Bea Dos' } })
    const teacher = await addUser(db, { email: 't@x.test', role: 'teacher', metadata: { full_name: 'Drew Profe' } })
    const thread = await asUser(db, a, async c => (await c.query("select public.inbox_send('duda', 'A1 · Unidad 6', '¿at the weekend u on the weekend?', 'Hola, no entiendo la diferencia.') id")).rows[0].id)
    await asUser(db, b, c => c.query("select public.inbox_send('audio', 'A1 · Unidad 0', 'El audio de www', 'Se corta.')"))
    await asUser(db, a, async c => {
      await assert.rejects(c.query("select public.inbox_send('otro', 'A1', 'Asunto', 'x')"))
      await assert.rejects(c.query("insert into public.inbox_threads(student_id, kind, lesson_ref, subject) values ($1, 'duda', 'x', 'xxx')", [a]))
      await assert.rejects(c.query("update public.inbox_threads set status = 'answered'"))
      const threads = (await c.query('select subject, status from public.inbox_threads')).rows
      assert.deepEqual(threads, [{ subject: '¿at the weekend u on the weekend?', status: 'sent' }])
      assert.equal((await c.query('select count(*)::int n from public.inbox_messages')).rows[0].n, 1)
      await assert.rejects(c.query('select public.staff_inbox_threads()'), /staff_only/)
    })
    // Otro alumno no puede responder ni leer el hilo ajeno.
    await asUser(db, b, async c => {
      await assert.rejects(c.query('select public.inbox_reply($1, $2)', [thread, 'me meto']), /thread_not_found/)
      assert.equal((await c.query('select 1 from public.inbox_messages m join public.inbox_threads t on t.id = m.thread_id where t.id = $1', [thread])).rows.length, 0)
    })
    await asUser(db, teacher, async c => {
      const list = (await c.query('select student_name, status, messages from public.staff_inbox_threads()')).rows
      assert.equal(list.length, 2, 'el personal ve todas las conversaciones')
      assert.ok(list.some(r => r.student_name === 'Rubén Uno'))
      await assert.rejects(c.query("select public.inbox_send('duda', 'A1', 'Prueba', 'x')"), /staff_no_write/)
      await c.query('select public.inbox_reply($1, $2)', [thread, 'En británico «at the weekend» y en americano «on the weekend». ¡Sigue así!'])
    })
    await asUser(db, a, async c => {
      assert.equal((await c.query('select status from public.inbox_threads')).rows[0].status, 'answered')
      const msgs = (await c.query('select author_name, from_staff from public.inbox_messages order by created_at')).rows
      assert.deepEqual(msgs, [{ author_name: 'Rubén', from_staff: false }, { author_name: 'Drew', from_staff: true }])
      await c.query('select public.inbox_reply($1, $2)', [thread, 'Gracias, ya lo entendí.'])
      assert.equal((await c.query('select status from public.inbox_threads')).rows[0].status, 'sent')
    })
    await asAnon(db, async c => { await assert.rejects(c.query('select * from public.inbox_threads')) })
  } finally { await db.close() }
})
