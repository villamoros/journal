# 02 — Arquitectura propuesta

## Decisión de alto nivel

Construir un monolito modular de Next.js con App Router. El servidor de Next.js será el único backend expuesto al navegador para operaciones privilegiadas. Hygraph conservará la autoridad editorial; Supabase conservará la autoridad de comunidad, progreso y operación; Clerk emitirá la identidad; Brevo gestionará contactos y envíos.

```text
Navegador
  ├─ páginas públicas y Mi espacio
  └─ editor /admin
          │ sesión Clerk
          ▼
Next.js (UI + BFF + validación + autorización + caché)
  ├─ GraphQL server-to-server ──> Hygraph (contenido editorial)
  ├─ SQL/API server-to-server ──> Supabase Postgres (comunidad/progreso)
  ├─ API server-to-server ──────> Brevo (newsletter)
  └─ webhooks verificados <───── Hygraph / Clerk / Brevo
```

No se propone microservicios ni un backend independiente en la primera versión. Los límites entre módulos se mantienen en código y datos para permitir una separación futura sin pagar su complejidad ahora.

## Capas del proyecto

```text
src/
  app/                  rutas, layouts, Route Handlers y composición
  modules/
    editorial/          lectura, búsqueda, navegación y caché de contenido
    authoring/          editor propio, borradores, preview y publicación
    identity/           adaptación de Clerk y autorización
    community/          publicaciones, respuestas, reacciones, reportes y moderación
    library/            guardados y progreso
    newsletter/         consentimiento, outbox e integración Brevo
    analytics/          eventos first-party y agregados editoriales
  shared/
    config/             variables validadas por entorno
    db/                 cliente server-only y repositorios Supabase
    graphql/             cliente y documentos tipados de Hygraph
    security/            rate limit, CSRF/origin, sanitización y auditoría
    ui/                  tokens y primitivas accesibles
```

Cada módulo expone una API interna pequeña. Los componentes de interfaz no consultan directamente proveedores ni contienen secretos.

## Responsabilidades por sistema

### Hygraph

- Artículos y ediciones lingüísticas.
- Disciplinas, series, autor y metadatos editoriales/SEO.
- Activos editoriales y relaciones de contenido.
- Estados de borrador/publicado y preview.
- Webhooks de publicación/despublicación hacia Next.js.

Hygraph no almacenará perfiles, comentarios, progreso, consentimientos ni analítica de usuarios.

### Supabase

- Perfil interno enlazado a Clerk.
- Registro mínimo de ediciones publicadas para integridad referencial local.
- Biblioteca, progreso, comentarios, reportes y acciones de moderación.
- Consentimiento de newsletter y outbox de integración.
- Eventos analíticos pseudónimos y agregados.
- Auditoría de acciones administrativas.

Supabase Auth no se utilizará. El JWT de Clerk se integrará con RLS o, como primera opción más simple, toda escritura pasará por el servidor con políticas que nieguen acceso directo anónimo. La decisión operativa final se prueba en Fase 1.

### Clerk

- Registro, inicio/cierre de sesión y sesión.
- Verificación de correo según configuración.
- Identificador externo estable de usuario.

La autorización de owner es una decisión de la aplicación y se valida en servidor. No se aceptan roles enviados por formularios o `localStorage`.

### Brevo

- Lista/contactos, campañas y entrega.
- Estados de alta/baja sincronizados mediante API/webhooks.

Supabase conserva la evidencia de consentimiento y el outbox; Brevo conserva la operación de envío. Una suscripción solo se confirma después de double opt-in cuando este esté habilitado.

## Flujos críticos

### Lectura pública

1. La URL determina idioma y slug.
2. Next.js consulta Hygraph mediante una operación persistente/tipada y caché por etiquetas.
3. Solo devuelve una `ArticleEdition` publicada en ese idioma.
4. La tabla de contenidos se deriva de encabezados estables del cuerpo; figuras, pies, callouts y recursos editoriales se renderizan mediante componentes permitidos.
5. Los contadores sociales se consultan como agregado en Supabase, sin bloquear el artículo si fallan.
6. La página emite canonical, `hreflang` solo para traducciones realmente publicadas y datos estructurados.

Los recursos descargables mostrados en el detalle son anexos editoriales gratuitos. No habilitan tienda, pago, membresía ni paywall, y deben pasar validación de tipo, tamaño, licencia y accesibilidad antes de publicarse.

### Publicación desde `/admin`

1. Clerk autentica; el servidor comprueba owner.
2. El formulario se valida y se transforma a comandos del dominio.
3. El servidor ejecuta mutaciones Hygraph con token secreto server-only.
4. La publicación genera webhook firmado/secretizado.
5. El receptor idempotente actualiza `article_registry` y revalida etiquetas/rutas.

No se expone el Management API token al navegador.

Journal Studio es una interfaz propia sobre estos adaptadores, no un reemplazo de la autoridad de cada proveedor. El editor trabaja con bloques tipados, autosave con debounce y control de versión optimista. La biblioteca editorial compone la jerarquía serie → volumen → parte → capítulo → artículo sin duplicar el cuerpo del artículo. Publicar, despublicar, programar, importar y enviar campañas son comandos server-side separados, auditados e idempotentes.

Los estados “conectado” del panel deben proceder de health checks seguros y no revelar tokens, endpoints privados ni mensajes internos. Configuración de dominios, secretos, backups de plataforma y roles de proveedores no se simula desde Studio si la API real no permite gestionarlos con garantías.

### Operaciones sensibles de Studio

- Publicar/despublicar exige confirmación contextual con idioma, slug y destino.
- Programar guarda fecha en UTC y zona IANA original; un worker reclama el trabajo con bloqueo e idempotencia.
- Enviar campaña exige audiencia, asunto por idioma, preview y confirmación final; “enviar prueba” y “enviar campaña” nunca comparten el mismo comando.
- Importar valida archivo, esquema, duplicados y activos antes de mutar; ofrece dry-run.
- Moderar o restringir usuario exige motivo y deja auditoría inmutable.
- Exportar analítica aplica límites, minimización y registro de quién exportó qué periodo.

### Publicación, comentario y reporte

1. Usuario autenticado; validación de longitud, formato, estado de cuenta y rate limit.
2. La comunidad admite publicaciones autónomas clasificadas como conversación, pregunta, idea o recurso, además de respuestas asociadas y comentarios de artículos.
3. El texto se almacena como texto plano o rich text sanitizado mediante una allowlist única; nunca se renderiza HTML arbitrario.
4. El contenido válido se publica de inmediato salvo que la política final del handoff exija premoderación.
5. Un reporte crea caso de moderación y señal de auditoría. No se oculta automáticamente por simple conteo para evitar ataques coordinados; categorías críticas pueden ponerlo en cuarentena bajo una regla explícita y testeada.
6. Toda acción del owner deja rastro inmutable.

### Progreso

El cliente envía checkpoints limitados (por ejemplo, porcentaje y timestamp) a una Server Action/Route Handler. Se usa `upsert` por `(user_id, article_edition_id)`. No se registra cada evento de scroll. Las gráficas semanales se derivan de sesiones resumidas, no de telemetría cruda de alta frecuencia. Metas y recomendaciones son módulos separados para poder omitirlos si se confirma que solo eran datos ilustrativos del mockup.

## Disponibilidad y degradación

- Si Supabase falla, los artículos siguen siendo legibles; comunidad/biblioteca muestran un estado degradado.
- Si Brevo falla, el consentimiento queda en outbox para reintento idempotente.
- Si Hygraph falla y existe una página cacheada, se sirve la copia permitida por la estrategia de caché; el admin muestra error y no simula éxito.
- Los webhooks responden rápido, registran evento único y delegan reintentos seguros.
- Ninguna operación de terceros se considera exitosa antes de validar su respuesta.

## Observabilidad mínima

- Logs estructurados con `request_id`, módulo, operación y resultado; nunca cuerpo de comentarios, correo completo ni tokens.
- Métricas de error/latencia por proveedor, tamaño de outbox y edad del evento más antiguo.
- Alertas por webhook fallido, reintentos agotados, crecimiento de base y proximidad a cuotas.
- Auditoría separada para publicar/despublicar, moderar y exportar/eliminar datos.

