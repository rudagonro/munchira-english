# HANDOFF A2 · Munchira English (para Claude Code)

Estado al 18 dic 2026 (hora de Bogotá, UTC-5): unidades 0 a 8 en main con contenido; el audio US/UK de las Unidades 3 a 8 queda completo en la rama `a2-audio-unidades-3-8` (2.679 MP3 en total en `public/audio/a2`) y entra a main con su PR. Examen final A2 en main (#88). Esta guía permite seguir en la misma línea.

## 1. Temario A2 aprobado (Rubén, t193u)

| # | Unidad | Contenido | Proyecto / evaluación | Estado |
|---|---|---|---|---|
| 0 | Punto de partida (obligatoria) | Repaso A1 + can/can't (habilidad), this/that/these/those, ropa | Perfil + cuestionario de entrada (14 preguntas, 70%) | ✅ contenido |
| 1 | Last weekend | Pasado simple (was/were, -ed, irregulares, didn't/Did…?) | Relato de fin de semana | ✅ contenido |
| 2 | A trip | Going to (planes), transporte (by bus, on foot, take a taxi), How long / How much | Plan de viaje | ✅ contenido |
| 3 | Shopping & services | Contables/incontables, some/any, how much/many, comparativos (+ I'd like para pedir) | Diálogo de compra | ✅ contenido · ✅ audio US/UK |
| 4 | Health | Should/shouldn't, have to/don't have to, imperativos (+ mustn't para lo prohibido) | Consejos de salud | ✅ contenido · ✅ audio US/UK |
| 5 | Work and study | Presente continuo vs simple, can/could (habilidad) (+ pasado continuo con when/while) | Día de trabajo/estudio | ✅ contenido · ✅ audio US/UK |
| 6 | Free time & experiences | Superlativos, like + -ing, intro presente perfecto (Have you ever / I've never) (+ adverbios de modo) | Encuesta | ✅ contenido · ✅ audio US/UK |
| 7 | Future plans | Will vs going to, presente continuo para citas (+ pronombres de objeto) | Correo de invitación | ✅ contenido · ✅ audio US/UK |
| 8 | Review & Project | Repaso integrador (+ too/enough y pronombres posesivos) | Proyecto final: relato oral de un viaje + correo de 80–100 palabras | ✅ contenido · ✅ audio US/UK |

Detalle y notas: `tools/a2-build/syllabus-a2.md`.

## 2. Qué está hecho

- Unidades 0, 1 y 2 completas en la plantilla de 15 pasos de A1 (`content/a2/units.json`).
- Vista solo para personal (teacher/admin): `/revisor/A2/unidad/0`, `/1`, `/2` (`src/App.jsx`, `ReviewerUnit level="A2"`).
- `OPEN_LEVELS = ['A1']` en `src/data/levelAccess.js`. **No añadir 'A2' hasta que Rubén lo apruebe.** A2 sigue detrás de la lista de espera.
- Cuestionario A2 calificado solo en local (`localOnly`), no guarda nada.
- Audio: 2.679 MP3 en `public/audio/a2/` (unidades 0 a 8) (manifiesto `src/data/modelLessons/a2-units.audio.json`), US y UK para cada texto; `npm run audio:check -- --strict` pasa sin faltantes y sin huérfanos.

## 3. Qué falta exactamente

1. Audio de las unidades 0–2: ✅ completo (lint, test, build, content:validate y audio:check --strict pasan).
2. Audio de las Unidades 3 a 8: ✅ completo (18-dic; `npm run audio:check -- --strict` pasa: 2.877 textos con US y UK). Examen final A2: hecho (30 preguntas en `content/a2/final-exam.json`, clave en `final-exam-key.json`, vista previa en `/revisor/A2/examen-final` y migración aditiva `20261218000100_a2_final_exam.sql`, aplicada en Supabase el 18-dic con el OK de Rubén). Los alumnos lo presentan cuando se abra A2.
3. Para abrir A2 a alumnos (solo cuando Rubén lo apruebe): 'A2' en OPEN_LEVELS, rutas públicas `/cursos/A2/unidad/:n` con puerta de la Unidad 0, migración aditiva con clave de respuestas A2 y RPC de calificación en servidor (como `submit_a1_unit_quiz_v2`) guardando en una tabla `a2_unit_progress` (user_id, unit_number, completed_at: es la que lee `submit_a2_final_exam` para abrir el examen), Repaso A2 y la pantalla del examen final A2 para alumnos (`/cursos/A2/examen-final`, como la de A1).
4. (Hecho) Ya no quedan MP3 huérfanos en `public/audio/a2`.
5. Pendientes aplazados por Rubén: «lo de la oruga» (luego). La calificación de pronunciación está en pausa.

Estado detallado de la generación: `tools/a2-build/progress.json` (47 lotes, todos hechos). Créditos ElevenLabs en A2: ≈25646 en total (`tools/a2-build/credits-log.txt`).

## 4. Estructura y patrones a copiar

- **Fuente del contenido:** `tools/a2-build/unit0.py`, `unit1.py`, `unit2.py` (dicts de Python: `UNIT0`, …). `build_content.py` los junta y escribe `content/a2/units.json`. **No editar units.json a mano**: editar el `unitN.py` y regenerar.
  - Las rutas de los scripts son absolutas (`/workspace/munchira-notes/a2-build`, `/workspace/mo-a2-piloto`). Ajústalas a tu checkout (p. ej. `ST = Path(__file__).parent`, `ROOT = ST.parent.parent`).
- **Cargador:** `src/data/modelLessons/a2-units.js` (`getA2Unit`, `loadA2Lesson` con `nextPath`, `A2_REVIEW_PATH`).
- **Tests:** `tests/a2-units.test.js` (lista de unidades, títulos, `nextPath`, contenidos clave) y `tests/reviewer-units.test.js`.
- **Validador:** `content/lib/units.js` (`npm run content:validate`).
- **Componentes compartidos con A1:** `src/public/ModelLesson.jsx`, `DialogueBlock.jsx`, `StudyCard.jsx`, `FlipCard.jsx`, `CardControls.jsx`, `lessonSpeech.js`, `speechText.js`, `accent-speakers.css`. Los iconos de altavoz son **solo los megáfonos con bandera de Rubén** (🇺🇸/🇬🇧); no cambiar por otros iconos.

### Esquema de una unidad (lo que exige el validador)
- `order` 0..n sin huecos; `slug` `a2-unidad-N`; `title`; minutos.
- `practice.vocab` ≥10 (palabra + traducción); `cardWords`.
- `explanations` (título, texto en español, ejemplo en inglés).
- `examples` ≥4 con `focus` contenido en la frase; tabla; `mistakes`.
- `theory.rules`: cada regla con 3 formas; `apply.words` = palabras de `apply.answer`.
- Ejercicios guiados ≥12 (en los de ordenar, las palabras = palabras de la respuesta); `why` y `hint` en español.
- Traducciones ≥5, dictado ≥5, lectura (80–110 palabras) con ≥3 preguntas.
- ≥3 diálogos con títulos únicos y voces `nova` (mujer) / `onyx` (hombre).
- Pronunciación (escucha y repite) ≥5; tarea libre + modelo; checklist; resumen.
- Cuestionario ≥10 preguntas, 4 opciones únicas; 70% para aprobar.

## 5. Reglas de audio (obligatorias)

- **Solo ElevenLabs** (nunca TTS del dispositivo). Cada texto en inglés lleva **dos MP3: US y UK**. El español no lleva audio.
- Modelo `eleven_multilingual_v2`; stability 0.6, similarity 0.75, style 0.15, speaker boost on; MP3 44.1 kHz mono 128 kbps (`mp3_44100_128`).
- Texto hablado vía `ttsText` (`tools/a2-build/tts_text.py`, misma lógica que `src/public/speechText.js`): sin barras, huecos (`...`/`___`), símbolos, ni etiquetas `A:`/`B:`. **Las alternativas se separan con punto** («I can. I can't.»). Celdas con « + » o «verbo» no se hablan.
- Ojo: frases en español en `why`/`hint` pueden clasificarse como inglés; revisa la lista de faltantes y reescríbelas si aparecen.
- Voces (US / UK):
  - Palabra suelta (`nova`, 1 palabra): Sarah `EXAVITQu4vr4xnSDxMaL` / Lily `pFZP5JQG7iQjIQuC4Bku`, speed 0.75.
  - Frase corta ≤5 palabras (`nova`): Jessica `cgSgspJ2msm6clMCkdW9` / Alice `Xb7hH8MSUJpSbSDYk0k2`, 0.8; más larga 0.9.
  - Hombre en diálogos (`onyx`): Brian `nPczCjzI2devNBz1zQrb` / Daniel `onwK4e9ZLuTAKqWW03F9`, 0.8 (≤5 palabras) o 0.9.
  - Voces infantiles **solo** Cherry `XJ2fW4ybq7HouelYYGcL` y Emmaline `nDJIICjR9zfJExIFeSCN`. **Nunca VALF ni Teddy.**
- Nombre del archivo: `public/audio/a2/<key>-us.mp3` / `<key>-gb.mp3`; sprite `a2-<key>-<acento>` en `a2-units.audio.json`. La `key` la calcula `scripts/audio-check.mjs`. Si el mismo texto lo dicen las dos voces (hombre en un diálogo y mujer en otra parte), la segunda voz lleva su nombre en el archivo: `<key>-<voz>-<acento>.mp3` (lo hace `tools/a2-build/build_jobs.py`).
- Límite de ElevenLabs Flows: **1 000 generaciones por 24 h móviles** (se alcanzó el 28 nov ~00:28). Lotes ≤20, `generations_count` 1.

## 6. Cómo reanudar la generación de audio

Con el MCP de ElevenLabs (Flow `CEk2HspE6i5z2IB2ytaT`, IDs de nodos en `tools/a2-build/batch39-node-ids.json`):
1. `node scripts/audio-check.mjs --json tools/a2-build/missing.json`
2. `python3 tools/a2-build/build_jobs.py` → `jobs.json` (voz, velocidad, texto hablado, archivo).
3. `python3 tools/a2-build/prepare_batch.py N` → `batchN-pending.json` (node_ids) y `batchN-updates.json`.
4. `creative_update_flow_nodes` con las updates → luego (nunca en paralelo) `creative_run_flow_nodes` con los `node_ids` en ese orden y `generations_count` 1.
5. `python3 sess.py N <archivo_run>` → `creative_get_flow_run_status` con los session_ids → `./next.sh N <archivo_status>` (descarga, convierte, añade al manifiesto, prepara el lote N+1). Código 3 = incompleto: vuelve a consultar solo las sesiones que faltan y pasa ambos archivos.
6. Si da 429: guarda el estado y espera a que se libere la ventana de 24 h.

Sin MCP: usar la API de ElevenLabs con los mismos parámetros (clave en variable de entorno, **nunca** en el repo ni en el navegador), guardando en las rutas de arriba y actualizando el manifiesto.

## 7. Cómo añadir una unidad nueva (p. ej. la 3)

1. Crear `tools/a2-build/unit3.py` copiando la estructura de `unit2.py` (15 pasos, mínimos del §4) con el temario del §1.
2. Importarla en `build_content.py` y añadirla a la lista de módulos; regenerar `content/a2/units.json`.
3. Ampliar `tests/a2-units.test.js` (lista de unidades, título, `nextPath` de la anterior, null en la última).
4. `npm run content:validate`; revisar faltantes de audio (sin español) y generar US+UK (§6).
5. Pasar todos los checks (§8) y abrir PR.

## 8. Reglas del repo

- Siempre rama + PR. **Nunca push a main.** Rubén aprueba/mergea.
- Migraciones solo si hacen falta: aditivas, con prefijo de fecha único (`supabase/migrations/2026MMDDhhmmss_nombre.sql`), sin aplicar a producción sin aprobación.
- Deben pasar: `npm run lint`, `npm test`, `npm run build`, `npm run content:validate`, `npm run audio:check -- --strict`.
- Sin secretos; nunca la clave `service_role` en el navegador.
- No tocar: DNS/MX/SPF/DKIM/reenvío de correo, auth, roles, storage, calificación, ni contenido A1 (salvo componentes compartidos).
- Preguntar antes de enviar, borrar o actuar en nombre de Rubén; confirmar todo lo destructivo, pago o público.
