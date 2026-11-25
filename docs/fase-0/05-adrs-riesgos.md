# 05 — ADRs críticos, límites y riesgos

## ADR-001 — Monolito modular en Next.js

**Estado:** propuesto.

**Decisión:** UI pública, admin y backend-for-frontend viven en un solo proyecto Next.js, separados por módulos de dominio.

**Motivo:** un owner, una primera versión y flujos estrechamente relacionados no justifican microservicios. Reduce despliegues, contratos y observabilidad distribuida.

**Consecuencia:** se prohíben importaciones arbitrarias entre módulos y acceso a proveedores desde componentes cliente.

## ADR-002 — Autoridad de datos dividida por dominio

**Decisión:** Hygraph es autoridad editorial; Supabase es autoridad de comunidad/progreso; Clerk es autoridad de identidad; Brevo es autoridad de envío.

**Consecuencia:** `article_registry` es una proyección mínima e idempotente, no un segundo CMS.

## ADR-003 — Edición lingüística como entidad independiente

**Decisión:** ES y EN son registros editoriales distintos unidos por `ArticleGroup`.

**Motivo:** un registro con campos localizados puede acoplar estado y publicación; el requisito exige independencia.

**Consecuencia:** más entradas y validaciones de unicidad, a cambio de ciclos editoriales correctos.

## ADR-004 — Clerk autentica; la aplicación autoriza

**Decisión:** Clerk prueba identidad. El servidor asigna permisos y valida owner. Supabase Auth no se habilita.

**Consecuencia:** debe existir un adaptador probado entre sesión Clerk y consultas Supabase/RLS. Nunca se confía en claims editables por el cliente.

## ADR-005 — Sincronización por webhook + reconciliación

**Decisión:** publicación/despublicación actualiza Supabase y caché mediante webhooks idempotentes; un job periódico detecta divergencias.

**Consecuencia:** consistencia eventual medible. Se requiere tabla de eventos, reintentos y DLQ lógica.

## ADR-006 — Contenido comunitario inmediato con moderación reactiva auditada

**Decisión provisional:** tras validaciones y rate limits, publicaciones, respuestas y comentarios se publican; los reportes abren revisión. No se auto-oculta por volumen simple.

**Motivo:** evita censura coordinada y conserva participación fluida.

**Pendiente:** confirmar contra los documentos faltantes. Categorías críticas pueden activar cuarentena mediante regla explícita.

## ADR-007 — Caché por etiquetas y contenido tolerante a fallos sociales

**Decisión:** contenido publicado usa caché/revalidación por tags de edición, disciplina y serie. Los widgets de comunidad no bloquean la lectura.

## ADR-008 — Exclusión estructural de Commerce

**Decisión:** no habrá modelos, rutas, flags, dependencias, textos ni placeholders de comercio, pagos, membresías, tienda o paywall.

**Motivo:** es una restricción absoluta de alcance, no una funcionalidad aplazada dentro de esta versión.

## ADR-009 — Journal Studio como BFF administrativo

**Decisión:** Studio vive bajo `/admin` en el mismo monolito modular y solo llama adaptadores server-side. No expone SDKs privilegiados ni credenciales al navegador.

**Consecuencia:** cada mutación sensible tiene autorización, validación, idempotencia y auditoría propias; la UI no convierte un botón visible en permiso.

## ADR-010 — Privacidad agregada por defecto

**Decisión:** analítica y panel de lectores muestran agregados por defecto. El progreso individual de lectura no se expone al owner salvo finalidad explícita, base informada y política aprobada.

**Motivo:** el mockup muestra porcentajes por persona, pero el requisito de analítica editorial/participación no autoriza vigilancia detallada del consumo individual.

## ADR-011 — Owner único en la primera versión

**Decisión:** aunque Configuración ilustra editor y colaborador, el MVP mantiene un solo owner. El modelo de roles futuro no se activa ni se muestra hasta aprobar permisos, invitaciones y revocación.

## Límites gratuitos observados

Valores consultados el 2026-11-15; deben verificarse de nuevo antes de aprovisionar.

| Servicio | Límite relevante | Riesgo/mitigación |
| --- | --- | --- |
| Hygraph Hobby | 1.000 entradas, 500.000 llamadas API, 100 GB de tráfico de assets, 20 modelos, 2 locales, 5 req/s no cacheadas; al exceder uso Hobby se bloquea hasta el siguiente periodo | Cada asset también cuenta como entrada. Mantener pocos modelos, optimizar imágenes, cachear y alertar al 70/85%. [Fuente oficial](https://hygraph.com/docs/developer-guides/project/update-billing) |
| Supabase Free | 500 MB de base, 5 GB de egress, 1 GB Storage, 2 proyectos activos; pausa tras una semana de inactividad; sin backups automáticos | No usar Storage para assets editoriales; agregación/retención de analítica; exportaciones verificadas; presupuesto de plan Pro antes de producción seria. [Fuente oficial](https://supabase.com/pricing) |
| Clerk Hobby | 50.000 usuarios retenidos mensuales por app, 3 asientos y retención corta de logs | Suficiente para MVP, pero instrumentar conteo y no depender de logs como auditoría propia. [Fuente oficial](https://clerk.com/pricing) |
| Brevo Free | 300 envíos/día, 100.000 contactos, branding de Brevo; 2.000 contactos únicos en automatizaciones | Una campaña >300 tarda varios días; separar transaccional/campañas y observar cola. Double opt-in y bajas deben seguir funcionando aunque haya cuota. [Fuente oficial](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan) |
| Vercel Hobby, si se elige | Orientado a proyectos personales/no comerciales; 1M invocaciones, 4 CPU-h, 360 GB-h de memoria, topes sin compra de excedente | Confirmar que el uso cumple Hobby; bots pueden consumir cuota. Caché, rate limit, firewall y presupuesto de Pro. [Fuente oficial](https://vercel.com/docs/plans/hobby) |

## Riesgos priorizados

| Prioridad | Riesgo | Control propuesto |
| --- | --- | --- |
| Alta | Handoff visual/documental incompleto | No cerrar UI de alta fidelidad hasta recibir y versionar fuentes |
| Alta | Token de Hygraph o service role en cliente | Módulos `server-only`, escaneo de bundle y prueba de secretos |
| Alta | Bypass de owner en `/admin` | Autorización centralizada en cada comando y Route Handler; tests negativos |
| Alta | RLS incorrecta / IDOR | Matriz A/B/anónimo/owner y revisión SQL |
| Alta | Duplicidad o pérdida en webhooks | Firma, event ID único, transacción, reintento y reconciliación |
| Alta | XSS en contenido/comentarios | Comentarios texto plano; allowlist y sanitización de rich text; CSP |
| Media | Cuotas agotadas por bots | CDN/caché, rate limits por identidad/IP hasheada, WAF y alertas |
| Media | Divergencia Hygraph–Supabase | Proyección mínima, `synced_at`, job de reconciliación |
| Media | Publicar idioma incorrecto | Ediciones separadas, preview visible y pruebas de workflow |
| Media | Newsletter sin evidencia legal | Consentimiento versionado, double opt-in, webhook de baja y outbox |
| Media | Mockups desktop interpretados como especificación responsive | Diseñar breakpoints y estados con revisión visual antes de cerrar componentes |
| Media | Gamificación/rankings incentivan volumen sobre calidad | Tratar miembros destacados y contribuciones como ilustrativos hasta definir reglas antiabuso |
| Media | Lectura offline expone contenido o crece sin límite | Opt-in explícito, cuota local, borrado y exclusión de contenido privado |
| Media | PDFs/anexos inaccesibles, inseguros o sin licencia | Allowlist de tipos, escaneo, tamaño máximo, metadatos de licencia y revisión de accesibilidad |
| Media | Anclas del índice se rompen al editar títulos | `anchorId` estable, unicidad por edición y aliases cuando cambien |
| Alta | Envío o publicación accidental desde Studio | Confirmación contextual, comandos separados, idempotencia y auditoría |
| Alta | Panel de lectores expone correo/progreso innecesario | Minimización, agregados por defecto, finalidad y acceso auditado |
| Alta | UI de integraciones filtra secretos | Estado derivado server-side, errores redactados, secretos solo en plataforma |
| Media | Autosave pisa cambios o consume cuota Hygraph | Debounce, versión optimista, resolución de conflictos y presupuesto de llamadas |
| Media | Programación falla por zona horaria o worker duplicado | UTC + zona IANA, lock, idempotency key, reconciliación y alerta |
| Media | Calendario/editor jerárquico diverge del CMS | IDs canónicos, operaciones transaccionales lógicas y reconciliación |
| Media | Dependencia de cinco proveedores | Adaptadores, timeouts, degradación y exportabilidad |
| Baja | Slugs rotos tras edición | Tabla de redirects y canonical por `edition_id` |

## Umbrales operativos propuestos

- Aviso de cuota al 70%; acción requerida al 85%; congelar funciones no esenciales al 95% cuando aplique.
- Outbox: alerta si el evento más antiguo supera 15 minutos; crítica a 2 horas.
- Webhook: máximo de reintentos con backoff y jitter; nunca loop infinito.
- Base: objetivo por debajo de 60% del límite gratuito para conservar margen de mantenimiento.

