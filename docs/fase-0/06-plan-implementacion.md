# 06 — Plan incremental, pruebas, seguridad y aceptación

## Regla de avance

Cada incremento debe ser desplegable en preview, pequeño, reversible y cubierto por pruebas proporcionales al riesgo. Ninguna fase autoriza credenciales inventadas ni presupone cuentas configuradas.

## Fase 0 — Arquitectura y fuentes

**Entregable:** estos documentos.

**Estado documental:** `AGENTS.md` está disponible y el [handoff operativo](README.md#handoff-operativo) reúne las fuentes y decisiones vigentes. Las decisiones abiertas están registradas allí.

**Aceptación documental:** los entregables de Fase 0 están disponibles, Commerce queda fuera de alcance y los supuestos y bloqueos están registrados.

## Fase 1 — Fundación local

- Inicializar Git solo tras confirmar el paquete correcto.
- Scaffold Next.js + TypeScript con versión estable fijada y lockfile.
- Estructura modular, lint, format, typecheck y test runner.
- `.env.example` con nombres, nunca valores; validación de entorno al arranque.
- Tokens visuales extraídos de la fuente normativa y Storybook o catálogo equivalente opcional.
- CI: install reproducible, lint, typecheck, unit tests, build y secret scan.

**Tests:** configuración, imports entre capas, render básico, tema claro/oscuro, axe smoke.

**Aceptación:** una persona clona, instala y ejecuta con adaptadores falsos; no necesita cuentas externas para ver el shell; no hay secretos en repo.

## Fase 2 — Lectura editorial bilingüe

- Esquema Hygraph versionado/documentado y cliente GraphQL tipado.
- Fixtures/adaptador falso antes de conectar credenciales.
- Inicio, índices, artículo, disciplinas y series.
- Detalle de artículo con hero, autoría, TOC, resumen, cuerpo tipado, figuras, anexos gratuitos, serie y relacionados.
- Rutas `/es` y `/en`, metadata, canonical, `hreflang`, sitemap y RSS.
- Preview técnico de borradores solo para owner.

**Tests:** contratos GraphQL, edición ausente, idioma independiente, slugs distintos, 404 de borrador, anclas estables y únicas, sanitización de bloques, alt/pies de figura, validación de anexos, snapshots de metadata, responsive y accesibilidad.

**Aceptación:** publicar ES no vuelve accesible EN; la navegación nunca mezcla idiomas; el TOC funciona con teclado y compensa el header fijo; anexos son gratuitos, válidos y etiquetados; Lighthouse/axe sin errores críticos; sin layout shift material por fuentes/imágenes.

## Fase 3 — Identidad y Mi espacio

**Primer incremento local:** las ocho rutas ES/EN requieren sesión Clerk. Guardados, progreso y preferencias de lectura se guardan en el navegador por cuenta. El seguimiento automático es optativo. La aceptación de persistencia en servidor y RLS sigue pendiente de la decisión sobre la base operativa.

- Clerk con páginas de acceso.
- Provisionamiento idempotente de `profiles` por webhook y reparación al primer login.
- Migraciones Supabase, RLS y repositorios.
- Biblioteca, progreso, preferencias y notificaciones básicas.

**Tests:** webhooks con firma válida/inválida y replay; usuario A no accede a B; anónimo bloqueado; progreso concurrente; agregación de sesiones; preferencias; eliminación/desactivación.

**Aceptación:** los datos privados solo son visibles al dueño; una caída de Supabase no rompe artículos públicos; Clerk sigue siendo el único login.

## Fase 4 — Comunidad y moderación

**Primer incremento local:** SQLite comparte publicaciones, respuestas, comentarios, reportes y decisiones de moderación entre las sesiones del mismo servidor. La edición del autor tiene una ventana de 15 minutos. Los reportes entran en revisión y la visibilidad cambia por decisión del propietario. La base de producción y la política final de cuarentena siguen pendientes.

- Publicaciones autónomas por tipo, respuestas, comentarios de artículos y edición con ventana definida.
- Etiquetas y filtros de comunidad; reacciones solo si se aprueban como alcance real.
- Reportes, cola owner y acciones auditadas.
- Rate limits, bloqueo de spam básico y normas de comunidad.
- Política final de cuarentena aprobada.

**Tests:** XSS, payloads grandes, spam/replay, carrera de edición/moderación, reportes duplicados, reacciones duplicadas, permisos, borrado lógico y auditoría.

**Aceptación:** no se renderiza HTML arbitrario de usuario; cada acción de moderación registra actor/motivo/fecha; el conteo de reportes no permite ocultamiento coordinado no autorizado; filtros y conteos no mezclan estados ocultos.

## Fase 5 — Editor propio `/admin`

- Shell de Journal Studio, visión general y búsqueda por comandos.
- Lista/creación/edición de artículos con bloques tipados y panel de propiedades.
- Autosave con debounce, control de versión optimista y recuperación de borrador.
- Preview por idioma y publicación/despublicación explícita.
- Biblioteca serie → volumen → parte → capítulo → artículo con reordenamiento accesible.
- Calendario editorial y programación idempotente.
- Gestión acotada de disciplinas, series y newsletter editorial.
- Moderación, lectores agregados, analítica mínima y configuración segura.
- Receptor Hygraph idempotente y revalidación de caché.

**Tests:** owner/no-owner, CSRF/origin, conflicto/autosave, reordenamiento, zona horaria, worker duplicado, fallo parcial de mutación, publicación independiente, import dry-run, webhook duplicado, privacidad de lectores y reconciliación.

**Aceptación:** ningún token de gestión llega al cliente; no-owner no puede mutar aunque invoque el endpoint manualmente; se confirma visualmente idioma/slug antes de publicar; una programación duplicada produce una sola acción; Studio no muestra controles multiusuario aún no aprobados.

El primer incremento incluye acceso del propietario, búsqueda editorial, edición de metadatos y resumen, recuperación local, vista previa y confirmación de publicación. La biblioteca y el calendario consultan publicaciones de Hygraph. Quedan pendientes el editor de bloques, el reordenamiento, la programación y el flujo del webhook. La prueba de escritura real requiere el token de Studio y contenido de prueba en Hygraph.

## Fase 6 — Newsletter y analítica

- Consentimiento versionado y double opt-in.
- Outbox/reintentos Brevo y webhook de baja.
- Editor/preview de campaña con comandos separados para prueba, programación y envío final.
- Eventos first-party mínimos, agregados editoriales y panel owner.
- Presupuestos/alertas de cuota.

**Tests:** idempotencia, confirmación de audiencia/locale, prueba versus envío real, cuota agotada, timeout, baja prevalece sobre reintento de alta, minimización, exportación y retención.

**Aceptación:** una falla de Brevo no pierde el consentimiento ni duplica contactos; la baja se respeta; el panel no expone datos personales innecesarios.

## Fase 7 — Endurecimiento y salida

- CSP, HSTS, headers, cookies seguras, límites de cuerpo y matriz CORS/origin.
- Revisión de dependencias, SBOM/lockfile y actualización controlada.
- Backups/exportaciones y ensayo de restauración.
- Pruebas E2E de historias completas y visual regression desktop contra los diez mockups públicos y nueve de Studio, más variantes responsive aprobadas.
- Carga, caché, degradación de proveedores y presupuesto de costos.
- Runbooks de incidente, cuota, rotación de secretos y rollback.

**Aceptación:** checklist OWASP aplicable cerrado; restauración ensayada; owner puede publicar, moderar y despublicar; usuario puede guardar, progresar, comentar, exportar y solicitar borrado; no existe superficie Commerce.

## Pirámide de pruebas

| Nivel | Cobertura principal |
| --- | --- |
| Unitarias | validadores, permisos, locale/slug, moderación, transformadores |
| Integración | repositorios, RLS, GraphQL, webhooks, outbox, caché |
| Contrato | esquemas/respuestas de Hygraph, Clerk y Brevo con fixtures versionados |
| E2E | lectura, login, biblioteca, comentario, reporte, admin, publicación |
| Visual/a11y | desktop/móvil, claro/oscuro, zoom 200%, teclado, reduced motion |
| Seguridad | IDOR, CSRF, XSS, replay, rate limit, secretos y headers |

## Definition of Done transversal

- Requisito y criterio de aceptación enlazados.
- Tipos, lint, tests y build en verde.
- Accesibilidad de teclado y estados de error/carga/vacío.
- Logs sin secretos ni contenido personal.
- Migración y rollback documentados si hay datos.
- Cuota/costo y degradación considerados.
- Documentación y ADR actualizados.
- Revisión explícita de que no se introdujo Commerce.

## Primer siguiente paso recomendado

Retomar desde el [handoff operativo](README.md#handoff-operativo). Cerrar el flujo mínimo de Fase 2 con una obra bilingüe y otra solo en español, ambas consumidas desde Hygraph. Completar en paralelo la línea base de Git y las verificaciones de CI de Fase 1.
