// A2 piloto: Unidad 0 «Punto de partida» y Unidades 1 a 8, sobre la plantilla de A1. Solo el personal las ve.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import course from '../content/a2/units.json' with { type: 'json' }
import legacyA2 from '../content/cycles/A2.json' with { type: 'json' }
import a2Audio from '../src/data/modelLessons/a2-units.audio.json' with { type: 'json' }
import { validateRepositoryUnits } from '../content/lib/units.js'
import { A2_UNITS, A2_LESSON_AUDIO, getA2Unit, loadA2Lesson, mergeAudioManifests } from '../src/data/modelLessons/a2-units.js'
import { OPEN_LEVELS, isWaitlisted, unit0For } from '../src/data/levelAccess.js'
import { LESSON_STEPS } from '../src/public/model-lesson.js'
import { hasReadAloudMarks, ttsText } from '../src/public/speechText.js'

const src = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('el contenido A2 por pasos es válido y empieza por la Unidad 0 obligatoria', () => {
  assert.deepEqual(validateRepositoryUnits(course, 'A2'), [])
  assert.deepEqual(A2_UNITS.map(unit => unit.number), [0, 1, 2, 3, 4, 5, 6, 7, 8])
  assert.equal(A2_UNITS[0].title, unit0For('A2').title, 'el mismo nombre que anuncia la lista de espera')
  assert.equal(course.delivery, 'repository-only')
  assert.equal(getA2Unit('2').title, 'A trip: planes con going to')
  assert.equal(getA2Unit('3').title, 'Shopping & services: some, any y comparativos')
  assert.equal(getA2Unit('4').title, 'Health: should, have to e imperativos')
  assert.equal(getA2Unit('5').title, 'Work and study: presente continuo, pasado continuo y could')
  assert.equal(getA2Unit('6').title, 'Free time & experiences: superlativos, like + -ing y Have you ever…?')
  assert.equal(getA2Unit('7').title, 'Future plans: will, going to y citas con el presente continuo')
  assert.equal(getA2Unit('8').title, 'Review & Project: repaso de A2')
  assert.equal(getA2Unit('9'), null)
  assert.equal(getA2Unit('1x'), null)
})

test('A2 sigue en lista de espera para los alumnos: solo el revisor abre estas unidades', () => {
  assert.deepEqual([...OPEN_LEVELS], ['A1'])
  assert.equal(isWaitlisted('A2'), true)
  const app = src('src/App.jsx')
  assert.match(app, /path="\/revisor\/A2\/unidad\/:number" element=\{<ProtectedRoute allowedRoles=\{\['teacher', 'admin'\]\}>(?:<Pg>)?<Layout>(?:<Pg>)?<ReviewerUnit level="A2" \/>/)
  assert.doesNotMatch(app, /path="\/cursos\/A2\/unidad/, 'no hay ruta pública de A2 todavía')
  assert.match(src('src/pages/ReviewerMode.jsx'), /Curso A2: vista previa/)
})

test('el cuestionario A2 se corrige en el navegador y no se guarda (sin RPC ni migración nueva)', () => {
  const lesson = loadA2Lesson(1)
  assert.equal(lesson.level, 'A2')
  assert.equal(lesson.quiz.length, 10)
  assert.equal(lesson.nextPath, '/revisor/A2/unidad/2')
  assert.equal(loadA2Lesson(2).nextPath, '/revisor/A2/unidad/3')
  assert.equal(loadA2Lesson(3).nextPath, '/revisor/A2/unidad/4')
  assert.equal(loadA2Lesson(4).nextPath, '/revisor/A2/unidad/5')
  assert.equal(loadA2Lesson(5).nextPath, '/revisor/A2/unidad/6')
  assert.equal(loadA2Lesson(6).nextPath, '/revisor/A2/unidad/7')
  assert.equal(loadA2Lesson(7).nextPath, '/revisor/A2/unidad/8')
  assert.equal(loadA2Lesson(8).nextPath, null)
  assert.equal(loadA2Lesson(0).nextPath, '/revisor/A2/unidad/1')
  const model = src('src/public/ModelLesson.jsx')
  assert.match(model, /questions=\{lesson\.quiz\} localOnly/)
  assert.match(model, /enabled=\{!noSave && isA1Lesson\(lesson\)\}/, 'sin borradores A2 que choquen con los de A1')
  assert.match(model, /!isA1Lesson\(lesson\)\) return\n {4}void recordA1Text/, 'A2 no escribe en el Repaso de A1')
  const completion = src('src/public/UnitCompletion.jsx')
  assert.match(completion, /const review = noSave \|\| localOnly/)
})

test('cada unidad tiene los 15 pasos de A1 con contenido', () => {
  assert.equal(LESSON_STEPS.length, 15)
  for (const unit of course.modules) {
    const l = unit.practice
    for (const field of ['vocab', 'explanation', 'examples', 'mistakes', 'guided', 'translations', 'dictation', 'dialogues', 'pronunciation', 'summary']) assert.ok(l[field].length > 0, `${unit.order}: ${field}`)
    assert.ok(l.theory.length >= 3, 'tres reglas paso a paso')
    assert.ok(l.reading.text.split(/\s+/).length >= 80, 'lectura A2 de 80 palabras o más')
    assert.ok(l.dialogues.every(d => d.lines.some(x => x.voice === 'onyx') && d.lines.some(x => x.voice === 'nova')), 'diálogos con voz de hombre y de mujer')
  }
})

test('la Unidad 1 enseña el pasado simple: was/were, regulares, irregulares y did', () => {
  const l = course.modules[1].practice
  const titles = l.theory.map(rule => rule.title).join(' | ')
  assert.match(titles, /Was y were/)
  assert.match(titles, /regulares e irregulares/)
  assert.match(titles, /did/)
  for (const verb of ['Went', 'Had', 'Saw', 'Bought', 'Met']) assert.ok(l.vocab.some(v => v.en === verb), verb)
  assert.ok(l.mistakes.some(m => /didn't went/.test(m.wrong)))
})

test('el texto hablado no lee barras, huecos, símbolos ni etiquetas A:/B:', () => {
  for (const item of Object.values(JSON.parse(readFileSync(new URL('../src/data/modelLessons/a2-units.audio.json', import.meta.url), 'utf8')).clips)) assert.ok(item)
  const texts = []
  for (const unit of course.modules) {
    for (const q of unit.quiz) texts.push(q.question)
    for (const ex of unit.practice.guided) texts.push(ex.q ?? ex.sentence)
  }
  for (const text of texts) assert.equal(hasReadAloudMarks(ttsText(text)), false, text)
  assert.equal(ttsText('A: Did you have fun? B: ___'), 'Did you have fun? ...')
})

test('audio A2: archivos locales MP3 por clave y acento, sin voz del dispositivo', () => {
  for (const [id, url] of Object.entries(a2Audio.sprites)) {
    assert.match(id, /^a2-[0-9a-f]{8}(-(nova|onyx))?-(us|gb)$/)
    assert.match(url, /^\/audio\/a2\/[0-9a-f]{8}(-(nova|onyx))?-(us|gb)\.mp3$/)
    assert.ok(existsSync(new URL(`../public${url}`, import.meta.url)), url)
  }
  for (const voices of Object.values(a2Audio.clips)) for (const accents of Object.values(voices)) for (const cue of Object.values(accents)) assert.ok(cue[0] in a2Audio.sprites && cue[2] > 0)
  // El manifiesto combinado prioriza A2 y reutiliza clips A1 idénticos (misma voz y acento).
  const merged = mergeAudioManifests([{ sprites: { a: '/a.mp3' }, clips: { k: { nova: { us: ['a', 0, 1] } } } }, { sprites: { b: '/b.mp3' }, clips: { k: { nova: { us: ['b', 0, 2], gb: ['b', 0, 2] } } } }])
  assert.deepEqual(merged.clips.k.nova, { us: ['a', 0, 1], gb: ['b', 0, 2] })
  assert.ok(Object.keys(A2_LESSON_AUDIO.sprites).length >= Object.keys(a2Audio.sprites).length)
})

test('los módulos antiguos de A2 (content/cycles/A2.json) no cambian', () => {
  assert.equal(legacyA2.level, 'A2')
  assert.equal(legacyA2.modules.length, 4)
  assert.equal(legacyA2.modules[0].title, 'Pasado simple y futuro con going to')
})

test("la Unidad 0 suma lo que A1 no cubre: can y can't, this/that/these/those y la ropa", () => {
  const unit = course.modules[0]
  const l = unit.practice
  const titles = l.theory.map(rule => rule.title).join(' | ')
  assert.match(titles, /Can y can't/)
  assert.match(titles, /This, that, these, those/)
  for (const word of ['Shirt', 'Trousers', 'Shoes', 'Jacket', 'Dress', 'Swim', 'Drive']) assert.ok(l.vocab.some(v => v.en === word), word)
  assert.ok(l.explanation.some(p => /Can y can't/.test(p.title)) && l.explanation.some(p => /these/.test(p.title)))
  assert.ok(l.guided.some(ex => /can/i.test(ex.q ?? ex.sentence ?? ex.answer)) && l.guided.some(ex => ex.opts?.includes('those') || ex.answer === 'that'))
  assert.ok(unit.quiz.some(q => q.options.includes('cans')) && unit.quiz.some(q => q.options.includes('those')))
  assert.ok(l.dialogues.some(d => /tienda de ropa/.test(d.title)))
})

test('la Unidad 2 «A trip»: going to para planes, transporte y preguntas con How long y How much', () => {
  const unit = course.modules[2]
  const l = unit.practice
  assert.equal(unit.quiz.length, 10)
  const titles = l.theory.map(rule => rule.title).join(' | ')
  assert.match(titles, /Going to/)
  assert.match(titles, /by, on foot y take/)
  assert.match(titles, /How long y How much/)
  assert.ok(l.mistakes.some(m => /travel in bus/.test(m.wrong)))
  assert.ok(l.guided.some(ex => ex.answer === 'How long') && l.guided.some(ex => ex.answer === 'How'))
  assert.equal(new Set(course.modules.flatMap(u => u.practice.dialogues.map(d => d.title))).size, course.modules.reduce((n, u) => n + u.practice.dialogues.length, 0), 'títulos de diálogo únicos en todo A2')
})

test('la Unidad 3 «Shopping & services»: some y any, How much y How many, comparativos e I\'d like', () => {
  const unit = course.modules[3]
  const l = unit.practice
  assert.equal(unit.quiz.length, 10)
  const titles = l.theory.map(rule => rule.title).join(' | ')
  assert.match(titles, /some y any/)
  assert.match(titles, /How much y how many/)
  assert.match(titles, /Comparativos/)
  assert.ok(l.explanation.some(p => /I'd like/.test(p.title)), 'pedir con cortesía')
  for (const word of ['Price', 'Cash', 'Receipt', 'Better', 'Worse']) assert.ok(l.vocab.some(v => v.en === word), word)
  assert.ok(l.mistakes.some(m => /How much eggs/.test(m.wrong)) && l.mistakes.some(m => /more cheap/.test(m.wrong)))
  assert.ok(l.guided.some(ex => ex.answer === 'any') && l.guided.some(ex => ex.answer === 'than'))
  assert.ok(unit.quiz.some(q => q.options.includes('bigger')) && unit.quiz.some(q => q.options.includes('How many')))
  assert.ok(l.dialogues.some(d => d.lines.some(x => /I'd like/.test(x.text))))
})

test('la Unidad 4 «Health»: should, have to y don\'t have to, mustn\'t e imperativos', () => {
  const unit = course.modules[4]
  const l = unit.practice
  assert.equal(unit.quiz.length, 10)
  const titles = l.theory.map(rule => rule.title).join(' | ')
  assert.match(titles, /Should y shouldn't/)
  assert.match(titles, /Have to y don't have to/)
  assert.match(titles, /Imperativos/)
  assert.ok(l.explanation.some(p => /Mustn't/.test(p.title)), 'mustn\'t frente a don\'t have to')
  for (const word of ['Headache', 'Sore throat', 'Fever', 'Medicine', 'Pharmacy']) assert.ok(l.vocab.some(v => v.en === word), word)
  assert.ok(l.mistakes.some(m => /She have to/.test(m.wrong)) && l.mistakes.some(m => /should to/.test(m.wrong)))
  assert.ok(unit.quiz.some(q => q.options.includes('mustn\'t')) && unit.quiz.some(q => q.options.includes("Don't")))
})

test('la Unidad 5 «Work and study»: presente simple y continuo, pasado continuo y could', () => {
  const unit = course.modules[5]
  const l = unit.practice
  assert.equal(unit.quiz.length, 10)
  const titles = l.theory.map(rule => rule.title).join(' | ')
  assert.match(titles, /Presente simple y presente continuo/)
  assert.match(titles, /Pasado continuo/)
  assert.match(titles, /Can y could/)
  for (const word of ['Job', 'Meeting', 'Deadline', 'While', 'Could']) assert.ok(l.vocab.some(v => v.en === word), word)
  assert.ok(l.mistakes.some(m => /am needing/.test(m.wrong)) && l.mistakes.some(m => /I can swim/.test(m.wrong)))
  assert.ok(l.guided.some(ex => ex.answer === 'when') && l.guided.some(ex => ex.answer === 'were'))
  assert.ok(unit.quiz.some(q => q.options.includes('was taking')) && unit.quiz.some(q => q.options.includes("couldn't")))
})

test('la Unidad 6 «Free time & experiences»: superlativos, like + -ing, Have you ever…? y adverbios de modo', () => {
  const unit = course.modules[6]
  const l = unit.practice
  assert.equal(unit.quiz.length, 10)
  const titles = l.theory.map(rule => rule.title).join(' | ')
  assert.match(titles, /Superlativos/)
  assert.match(titles, /enjoy y hate \+ -ing/)
  assert.match(titles, /Presente perfecto/)
  assert.ok(l.explanation.some(p => /Adverbios de modo/.test(p.title)))
  for (const word of ['Hobby', 'Ever', 'Never', 'Been', 'Slowly']) assert.ok(l.vocab.some(v => v.en === word), word)
  assert.ok(l.mistakes.some(m => /ever went/.test(m.wrong)) && l.mistakes.some(m => /enjoy to/.test(m.wrong)))
  assert.ok(unit.quiz.some(q => q.options.includes('seen')) && unit.quiz.some(q => q.options.includes('carefully')))
})

test('la Unidad 7 «Future plans»: will, going to, presente continuo para citas y pronombres de objeto', () => {
  const unit = course.modules[7]
  const l = unit.practice
  assert.equal(unit.quiz.length, 10)
  const titles = l.theory.map(rule => rule.title).join(' | ')
  assert.match(titles, /Will y won't/)
  assert.match(titles, /Will o going to/)
  assert.match(titles, /Presente continuo para citas/)
  assert.ok(l.explanation.some(p => /Pronombres de objeto/.test(p.title)))
  for (const word of ['Invitation', 'Wedding', 'Promise', 'Reply', "Won't"]) assert.ok(l.vocab.some(v => v.en === word), word)
  assert.ok(l.mistakes.some(m => /will to/.test(m.wrong)) && l.mistakes.some(m => /call I/.test(m.wrong)))
  assert.ok(l.guided.some(ex => ex.answer === 'them') && l.guided.some(ex => ex.answer === 'him'))
  assert.ok(unit.quiz.some(q => q.options.includes("won't")) && unit.quiz.some(q => q.options.includes('them')))
})

test('la Unidad 8 «Review & Project»: repaso de A2, too y enough, posesivos y el proyecto final', () => {
  const unit = course.modules[8]
  const l = unit.practice
  assert.equal(unit.quiz.length, 10)
  const titles = l.theory.map(rule => rule.title).join(' | ')
  assert.match(titles, /pasado simple y pasado continuo/)
  assert.match(titles, /going to, will y el presente continuo/)
  assert.match(titles, /Too y enough/)
  assert.ok(l.explanation.some(p => /posesivos/.test(p.title)))
  assert.match(l.freeTask, /80 a 100 palabras/)
  const words = l.freeModel.split(/\s+/).length
  assert.ok(words >= 80 && words <= 100, `el correo modelo tiene ${words} palabras`)
  for (const word of ['Passport', 'Flight', 'Too', 'Enough', 'Mine']) assert.ok(l.vocab.some(v => v.en === word), word)
  assert.ok(unit.quiz.some(q => q.options.includes('enough')) && unit.quiz.some(q => q.options.includes('Mine')))
})
