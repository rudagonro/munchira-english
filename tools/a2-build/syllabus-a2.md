# A2 · Temario aprobado (Unidad 0 + Unidades 1–8)

Aprobado por Rubén el 28 nov 2026 (revisión t193u). Base: temario del propietario `content/curriculum/sources/A2_Curso_Ingles.md` y la plantilla de A1 (15 pasos, reglas paso a paso, 16–23 ejercicios guiados, 3–4 diálogos con voz de hombre y mujer, lectura de 80–110 palabras, dictado, escucha y repite, producción con modelo y cuestionario con 70% para aprobar).

| Unidad | Título | Gramática y contenidos | Proyecto / evaluación | Estado en el PR #68 |
|---|---|---|---|---|
| 0 | Punto de partida *(obligatoria)* | Repaso de A1 (to be, presente simple, Wh- + do/does, there is/are, frecuencia y gustos) **más lo que A1 no cubre:** can / can't (habilidad), this / that / these / those, vocabulario de ropa | Perfil personal + **cuestionario de entrada** (14 preguntas; 70% abre la Unidad 1) | ✅ hecha |
| 1 | Last weekend | Pasado simple: was / were, regulares (-ed y sus 3 sonidos) e irregulares, didn't / Did…? / Wh- + did | Relato de un fin de semana | ✅ hecha |
| 2 | A trip | Going to para planes · transporte (by bus, on foot, take a taxi) · preguntas con How long / How much | Plan de viaje | ✅ hecha |
| 3 | Shopping & services | Contables e incontables · some / any · how much / how many · comparativos | Diálogo de compra | ✅ contenido (PR de la Unidad 3; incluye I'd like para pedir); audio pendiente |
| 4 | Health | Should / shouldn't · have to / don't have to · imperativos | Consejos de salud | ✅ contenido (PR de la Unidad 4; incluye mustn't frente a don't have to); audio pendiente |
| 5 | Work and study | Presente continuo vs presente simple · can / could (habilidad presente y pasada) | Descripción de un día de trabajo o estudio | ✅ contenido (PR de la Unidad 5; incluye pasado continuo con when y while); audio pendiente |
| 6 | Free time & experiences | Superlativos · like + -ing · introducción al presente perfecto: Have you ever…? / I've never… | Encuesta de tiempo libre y experiencias | ✅ contenido (PR de la Unidad 6; incluye adverbios de modo); audio pendiente |
| 7 | Future plans | Will vs going to · presente continuo para citas y arreglos | **Correo de invitación** | ✅ contenido (PR de la Unidad 7; incluye pronombres de objeto); audio pendiente |
| 8 | Review & Project | Repaso integrador de A2 | **Examen final A2:** relato oral de un viaje + correo de 80–100 palabras | ✅ contenido (PR de la Unidad 8; incluye too / enough y pronombres posesivos); audio pendiente |

Notas
- Cada unidad mantiene su cuestionario (≥10 preguntas) y las mismas zonas de audio que A1; `npm run audio:check -- --strict` cubre A2 (US y UK, solo ElevenLabs).
- Going to aparece en la 2 (solo planes de viaje) y se contrasta con will en la 7.
- Can de habilidad entra en la Unidad 0 (presente) y se amplía con could (pasado) en la 5. Have to pasa a la 4 (obligación junto con should); los comparativos se quedan en la 3 y los superlativos en la 6.
- El examen final A2 (como el de A1) promovería a B1.
- Para abrir A2 a los alumnos hará falta: (1) añadir 'A2' a OPEN_LEVELS, (2) rutas públicas /cursos/A2/unidad/:n con la puerta de la Unidad 0, (3) una migración aditiva con la clave de respuestas A2 y su RPC de calificación (como submit_a1_unit_quiz_v2) y (4) el Repaso A2. Nada de eso está en el PR #68.
