# Handoff: avisos en la app, buzón y repaso acumulado

> **Actualización 29-nov-2026:** el PR #71 se fusionó y las dos migraciones **ya están aplicadas en producción** (`student_notifications` e `student_inbox`, 28-nov-2026). Donde este documento dice «NO aplicadas», está desactualizado. Sigue sin probarse el flujo con cuentas reales de alumno y docente.

PR: https://github.com/rudagonro/munchira-english/pull/71 (rama `avisos-buzon-repaso`). **No fusionar sin el OK de Rubén.** Nunca hacer push a `main`.

## Estado
**Hecho y probado** (lint, `npm test` 435/435, build, `content:validate`, `audio:check --strict` en 0 faltantes):
- Campana de avisos (`src/components/NotificationBell.jsx`, estilos en `src/components/notifications.css`). Es solo para alumnos y vive en `Nav`.
  - Pausa: el día 1 no llega nada; los días 2, 4 y 7 llega un aviso, como máximo uno por día. El alumno puede silenciarlos y, al retomar, recibe una sola bienvenida.
  - Novedades del curso (unidad, corrección, audio) y respuestas del buzón.
- Buzón del alumno `/buzon` y `/buzon/:id` (`src/pages/Inbox.jsx`): tipo (duda, error en contenido o de audio), lección, título y texto; estado Enviado o Respondido.
- Buzón docente `/teacher/buzon` (`src/pages/StaffInbox.jsx`): roles teacher y admin. Lista, filtra y responde, y además publica o retira novedades.
- Repaso acumulado `/repaso-acumulado` (`src/pages/CumulativeReview.jsx`, reglas en `src/data/cumulativeReview.js`):
  - Trae de 10 a 15 palabras (12 por defecto) de las Unidades 0..N.
  - Da más peso a la última unidad, y hasta la mitad son palabras falladas.
  - Solo usa MP3 de ElevenLabs US/UK, y guarda con `record_a1_vocab_practice`.
  - Hay un banner en `/app` mientras el repaso esté pendiente.
- Capturas a 390 px y 1280 px, hechas con una build local y Supabase simulado, en `/workspace/munchira-mockups/notificaciones-real/`. El script es `shots.mjs`.

**Pendiente o sin verificar:**
- Aplicar las migraciones en Supabase (prod) **solo con el OK de Rubén**. Después, probar con una cuenta real de alumno y otra de docente.
- La RLS solo está verificada en PGlite (`tests/notifications-inbox.test.js`), no en prod.
- Sin verificar el sonido real ni el flujo con cuentas reales.
- Idea aparte, no hecha: retroalimentación de escritura por unidad (Drew revisa los textos).

## Migraciones (solo agregan; NO aplicadas en prod)
- `supabase/migrations/20261128000100_student_notifications.sql`:
  - Tablas `notification_settings`, `student_notifications` y `content_announcements`.
  - RPC `refresh_my_notifications`, `mark_my_notifications_read`, `set_pause_notifications_muted`, `complete_cumulative_review`, `publish_content_announcement` y `retract_content_announcement`.
  - Helpers `munchira_day` (UTC-5) y `my_first_name`.
- `supabase/migrations/20261128000200_student_inbox.sql`:
  - Tablas `inbox_threads` e `inbox_messages`.
  - RPC `inbox_send`, `inbox_reply`, `inbox_mark_read` y `staff_inbox_threads`.
- Reutilizan `is_staff()` e `is_active_user()`. No cambian tablas, roles, auth ni notas existentes. Las tablas solo permiten SELECT con RLS (dueño o personal), y toda escritura pasa por funciones `security definer`.
- Si no están aplicadas, la UI se oculta sola (`isMissingNotificationsBackend`) y `/buzon` muestra «pronto».

## Arquitectura
- `src/services/notificationsService.js`: todas las llamadas a Supabase. Usa solo la clave anon con RLS, nunca `service_role`.
- `src/hooks/useNotifications.js`: un caché compartido de 60 s (`useSyncExternalStore`) para la campana, `Nav` y `AppHome`. No se activa para el personal.
- `src/data/notifications.js`: reglas puras (`buildFeed`, `unreadCount`, `pendingReview`, `validateInboxMessage` y textos). `src/data/cumulativeReview.js`: la selección ponderada.
- La inactividad se calcula en el servidor al abrir la app, sin cron: es la última actividad entre `a1_unit0_progress`, `a1_unit_progress`, `a1_learning_drafts` y `a1_word_progress`.
- Todo queda dentro de la app: nada de correo, push ni mensajes externos.

## Cómo seguir (Claude Code)
1. Trabaja en la rama `avisos-buzon-repaso` o en una rama nueva desde `origin/main`, siempre con PR y sin fusionar sin OK. Las migraciones nuevas llevan prefijo único, solo agregan, y no se aplican en prod sin OK.
2. Antes de cada push corre `npm run lint && npm test && npm run build && npm run content:validate && npm run audio:check -- --strict`.
3. Los textos van en español, con el tono A1 del prototipo y el primer nombre del alumno. Solo bocinas de bandera y audio de ElevenLabs; nunca la voz del dispositivo.
4. No toques DNS de correo, calificaciones, storage, auth o roles, ni el contenido de A2 a C2.
5. Para ajustar los textos de pausa o repaso, cambia la migración, sin aplicarla todavía, y los tests de `tests/notifications-inbox.test.js`.
