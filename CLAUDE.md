# Contexto para Claude — Munchira English

Última actualización: 2 de diciembre de 2026. Léelo completo antes de tocar nada; luego lee `AGENTS.md` (reglas de ingeniería), `README.md` y, según la tarea, `A1_UNIFICACION.md`, `HANDOFF-NOTIFICACIONES.md` y `MUNCHIRA_NEXT_STEPS.md`. Los `MUNCHIRA_*_AUDIT/ROADMAP` y `REVIEW_*` son antecedentes: no prueban el estado actual.

Propietario: **Rubén González**. Responde en español, directo y por pasos. No añadas avisos que no pidió.

## Marca y dominios

La app se llamaba NIVelo English. Rubén eligió **Munchira English** porque existe otra app NIVelo en la App Store. No volver a usar NIVelo como nombre comercial (no es una validación legal de marca). Los identificadores internos, el nombre histórico del CSV y las cuentas con «nivelo» en el correo se conservan: son credenciales o buzones reales.

- `https://munchira.com` es el principal de Production en el proyecto de Vercel `munchira-english`. `www.munchira.com`, `munchira.app` y `www.munchira.app` redirigen con 308 a `https://munchira.com`. Verificado el 29-nov-2026. No recomendar comprar dominios.
- La URL de transición `nivelo-english.vercel.app` (y `munchira-english.vercel.app`) **no se pudo comprobar** desde las sesiones en la nube (el proxy bloquea `*.vercel.app`). Rubén cree haberla cambiado. Sigue en la lista de acceso de Supabase; no retirarla sin que él lo confirme.
- DNS y registro de dominios en **Cloudflare**, «DNS only», sin proxy: A `@` → `216.198.79.1` y `64.29.17.1`, y CNAME `www` → `ba067c59dc46a2c2.vercel-dns-017.com` (en ambas zonas). **No tocar MX, SPF ni DKIM**, ni activar el proxy sin comprobar que Vercel sigue emitiendo el certificado. No borrar el registro TXT `google-site-verification` si existe.
- Correo público: **`english@munchira.com`** → Cloudflare Email Routing → `munchira.english@gmail.com`. No quitar la regla ni el destino verificado.
- Logo aprobado con ENGLISH debajo (acceso y registro) y oruga en navegación y favicon, servidos desde `public/brand` con estilos en `src/brand.css`. No redibujar, recolorear ni enmarcar. `brand/presentadora-munchira-retrato.jpg` es la presentadora base para futuros vídeos; el kit antiguo de TikTok (marca NIVelo) se eliminó el 29-nov-2026 y solo queda en el historial de Git.

## Infraestructura (se conserva; no migrar ni crear otro backend)

| Pieza | Dato |
|---|---|
| Código | GitHub `rudagonro/munchira-english`. Solo PR; **nunca push a `main`** (las sesiones en la nube no pueden fusionar ni cambiar ajustes de GitHub ni borrar ramas). CI `.github/workflows/ci.yml`: lint, test y build. |
| Publicación | Vercel, proyecto `munchira-english`. Un commit no prueba el despliegue: comprobar producción con `curl`. La API de Vercel exige reautenticar el equipo (SAML); sin eso no se ve el historial de despliegues. |
| Datos, Auth y archivos | Supabase `rzrorsobcprhibllpxpr` (nombre visible `munchira`). Site URL `https://munchira.com`; Redirect URLs de `munchira.com`, `www.munchira.com`, `munchira.app` y la URL antigua. |
| Correo de Auth | SMTP propio con Resend (`smtp.resend.com:465`, remitente `english@munchira.com`). La clave vive solo en Supabase y Resend. Plantillas en español en `supabase/auth-email-templates/`. Confirmación de cuenta con código de 6 dígitos (caduca en 600 s). Límite de Auth: 30 correos por hora. Entrega a Hotmail/Outlook sin probar. |
| Audio | MP3 de **ElevenLabs** (US/UK, voz masculina y femenina) en `public/audio/`; solo bocinas con bandera, **nunca la voz del dispositivo** ni servicios de IA en tiempo de ejecución. El límite diario de generaciones de ElevenLabs se agotó el 28-nov (ver PR #68). |
| Edge Functions | `tts-generate`, `admin-account-status`, `admin-delete-user`. El `service_role` solo existe dentro de las funciones; nunca en el navegador, el código ni la documentación. |
| Stack | React 19, Vite y React Router (SPA). No migrar a otro framework. La portada pública independiente de Lovable no es esta app. |

Sin verificar de punta a punta: acceso con Google en `munchira.com` (consola de Google Cloud: URI autorizadas y pantalla de consentimiento), CORS de audio (`*`) y entrega de correos a Hotmail/Outlook.

## Estado del producto (2-dic-2026)

- **A1: un solo curso de 8 unidades** (`content/cycles/A1.json`), más la **Unidad 0 «Primeros pasos»** (`content/a1/unit0.json`) que abre la Unidad 1 y un **examen final de A1** (`/cursos/A1/examen-final`). Los 4 módulos antiguos de Supabase no se borran ni se modifican: solo se leen. Una unidad se completa solo aprobando su cuestionario con **70 % o más**, calificado en el servidor (`a1_unit_progress`). Detalle y reglas de crédito en `A1_UNIFICACION.md`. Nunca bloquear a quien ya tiene avance A1 ni por un fallo de lectura.
- **A2–C2 en lista de espera** (`OPEN_LEVELS = ['A1']`). Los JSON A2–C2 tienen 81 lecciones válidas, pero «ready» no significa publicado ni revisado. El PR #68 (fusionado el 12-dic-2026) añadió la vista previa de A2 Unidades 0–2, con audio, solo para revisor y docente y sin guardar nada. Las Unidades 3 a 8 están en main; su audio US/UK queda completo con el PR de la rama `a2-audio-unidades-3-8`; estado al día en `HANDOFF-A2.md`.
- **Cuentas**: registro con nombre, apellido, fecha de nacimiento (≥ 14 años) y país; recuperación de contraseña (`/recuperar`, `/restablecer`), «Mi cuenta» (`/cuenta`), completar datos de cuentas de Google (`/completar-datos`, RPC `complete_my_profile`). La fecha de nacimiento NO es legible por la API; usar columnas explícitas en `profiles` (un `select *` da «permission denied»). Administración puede suspender, reactivar y eliminar cuentas (Edge Functions; la regla vive en SQL: admin activo, nunca a sí mismo ni a otro admin, siempre queda un admin).
- **Roles**: solo `profiles.role` (`student`, `teacher`, `admin`; «revisor» no es un rol: el Modo revisor lo usan docentes y administradores). Administradoras actuales: `munchira.english@gmail.com` y `auditor@munchira.com`. `auditor@munchira.com` y `test.nivelo.e2e@gmail.com` son cuentas de prueba conservadas.
- **Inicio por rol**: alumnos ven su panel; docentes y administradores ven su propio inicio (`src/pages/StaffHome.jsx`), sin «Elige cómo empezar».
- **Aprendizaje**: repaso espaciado de vocabulario, **repaso acumulado** (`/repaso-acumulado`), borradores por lección con control de revisión entre dispositivos, **campana de avisos** y **buzón** del alumno (`/buzon`) y del personal (`/teacher/buzon`), panel docente con avance por unidades (`/cycle`, `/teacher`), Modo revisor (`/revisor`, ve unidades y examen abiertos, sin guardar). Detalle en `HANDOFF-NOTIFICACIONES.md`.
- **Páginas públicas**: portada, `/cursos`, `/cursos/:nivel`, `/blog`, `/gramatica`, privacidad y términos. El contenido editorial son Markdown en `content/blog` y `content/grammar`.

## SEO y prerender

`npm run build` = `vite build` + `scripts/prerender-public.mjs`: genera HTML real con título, descripción, canonical, Open Graph y JSON-LD para las rutas públicas (`src/prerender/entry-server.jsx`, `PUBLIC_PAGES`), más `sitemap.xml` (sin las páginas `noindex`). Las rutas privadas sirven `app-shell.html` (`vercel.json`). `public/robots.txt` bloquea las zonas privadas. **Al añadir una ruta pública en `src/App.jsx`, añádela también a `PUBLIC_PAGES`.** Prueba: `tests/seo-prerender.test.js`. Verificado en producción el 28–29-nov-2026 (26 URL en el sitemap, todas 200, sin `noindex` ni redirecciones).

**Google Search Console**: propiedad de dominio `munchira.com` verificada por Rubén y sitemap enviado el 26-nov-2026. Pendiente que Google indexe (días o semanas). La imagen para compartir es `public/brand/og-munchira-english.jpg` (1200×630: oruga aprobada + «MUNCHIRA English», sin cambiar el diseño); si se cambia, cambiar también su URL para que WhatsApp y Facebook no sirvan la copia en caché.

## Base de datos y seguridad

- Las 20 migraciones de `supabase/migrations/` (hasta `20261128000200_student_inbox`) **están aplicadas en producción** (comprobado el 29-nov-2026). Los PR antiguos que dicen «migración sin aplicar» están desactualizados. Prefijos de versión únicos; solo añadir, nunca reescribir una ya aplicada; no aplicar nada sin el OK de Rubén y sin copia de seguridad previa de las tablas que toca.
- Las 27 tablas de `public` tienen RLS. `tts_usage` no tiene políticas a propósito (solo la usa el servidor). Toda escritura de progreso y calificación pasa por funciones `SECURITY DEFINER` con `search_path` vacío que comprueban `auth.uid()` o el rol; ninguna es ejecutable por `anon`. El aviso de Supabase de «49 funciones SECURITY DEFINER ejecutables por usuarios con sesión» es el diseño esperado.
- Abierto: la **protección contra contraseñas filtradas** de Supabase Auth está desactivada (se activa en Auth → Passwords; suele requerir plan de pago). Decisión de Rubén.
- Nunca guardar contraseñas, sesiones, tokens ni claves privadas en documentación, código o commits. Una clave `service_role` jamás va al navegador.

## Regla de contenido en pantalla

**La web no cuenta su historia.** Ninguna pantalla (alumno, docente, revisor ni páginas públicas) menciona «módulos anteriores», «curso anterior» ni de dónde salió el avance de alguien. Los niveles son A1, A2, B1, B2, C1 y C2, y cada nivel se organiza en unidades. El historial de cómo se hizo vive solo en los documentos (README, `A1_UNIFICACION.md`, etc.). Lo vigila `tests/no-history-copy.test.js`: si un texto nuevo lo incumple, la prueba falla.

## Cómo trabajar con los otros agentes

Lovable (diseño y páginas públicas), Devin (unificación de A1), Drew (agente Grok: revisa textos y retroalimentación de escritura) y Claude trabajan en ramas y PR pequeños; **Rubén fusiona**. No hay documento propio de Drew en el repositorio: su contexto es este archivo y `AGENTS.md`. No toques DNS de correo, calificaciones, almacenamiento, autenticación ni roles sin una petición aparte, ni el contenido A2–C2 sin acuerdo. Antes de cada push:

```sh
npm run lint && npm test && npm run build && npm run content:validate && npm run audio:check -- --strict
```

(En una sesión sin las variables de Supabase, la app compilada no arranca en login/registro; en Vercel sí existen. No declarar comprobado lo que no se probó.)

## Pendiente (decide Rubén)

- Política de crédito del progreso antiguo y revisión de las 16 reglas de teoría.
- Carga por partes (1-dic-2026): `src/App.jsx` carga cada pantalla bajo demanda (`lazyPage`) y descarga en paralelo, mientras se carga el perfil, el menú y la pantalla de la ruta si ya hay sesión. **No importes contenido pesado (A1.json, card-bank, etc.) desde `main.jsx`, `Layout`, `Nav` ni nada que se cargue siempre**: `tests/code-splitting.test.js` lo vigila. Medido con 4G lento y móvil modesto: portada 4,4 s → 2,9 s; alumno al entrar 5,3 s → 3,1 s. La fuente Inter se sirve desde `public/fonts` (licencia OFL); la portada usa su propia tipografía y las pantallas de la app descargan Inter solo al usarla. **No vuelvas a enlazar Google Fonts** (`tests/own-font.test.js`). Lo que queda: separar de `A1.json` el esquema pequeño que usa el panel del contenido de las lecciones.
- Rendimiento del panel (29-nov-2026): el ciclo activo se carga con `src/lib/cycleData.js` en 3 capas y una sola consulta compartida; perfil y estado de cuenta van a la vez. Medido contra producción: alumno al entrar 7,7 s → 4,5 s (27 → 19 peticiones), al recargar 5,0 s → 2,8 s. No volver a encadenar consultas independientes ni pedir el ciclo dos veces. Prueba: `tests/panel-performance.test.js`.
- Recorrido autenticado en producción: hecho el 29-nov y el 1-dic-2026 con cuentas desechables (registro, Unidad 0, lecciones, cuestionarios, examen final, buzón, panel docente; todas borradas después). Sigue sin probarse el acceso con Google; reautenticar Vercel (la API pide SAML).
- Terminología: en pantalla se usa «niveles» (A1–C2) y «unidades» (Unidad 0 y 1–8). Rubén habla de «lecciones»: **pendiente que confirme** si las unidades deben llamarse así en pantalla (es solo cambiar textos).
- Panel de A1: separar de `A1.json` el esquema pequeño (títulos, reglas de teoría) del contenido completo de las lecciones. Tocaría `a1Course.js`, `a1Starter.js` y `a1Review.js`, que alimentan avisos y repaso acumulado: hacerlo con supervisión y con prueba de equivalencia (hoy el ahorro medido es ~0,3 s).
- Contraseñas filtradas (HaveIBeenPwned) en Supabase Auth: decisión de Rubén; si se activa, revisar que el registro muestre en español el rechazo.
- A2: Unidades 0 a 8 en main; audio US/UK de 0–2 en main (#68) y de 3–8 en el PR de la rama `a2-audio-unidades-3-8` (2.679 MP3, `audio:check --strict` pasa). Examen final A2 listo en el revisor (`/revisor/A2/examen-final`); su migración `20261218000100` ya está aplicada en Supabase (18-dic, con el OK de Rubén). Abrir A2 requiere migración aditiva, rutas públicas y Repaso A2 (ver `HANDOFF-A2.md`).
- Antes de conversación o pronunciación: acordar costes, proveedor, límites y privacidad. No activar servicios de pago ni enviar grabaciones sin acordarlo.
- Activar 2FA de GitHub (plazo del 5-ene-2027), pantalla de consentimiento de Google con la marca nueva y retirar los tokens de Cloudflare y Vercel que se usaron en la configuración.
- Ramas ya fusionadas sin borrar en GitHub (la sesión en la nube no puede borrarlas); Rubén las elimina desde su equipo.
