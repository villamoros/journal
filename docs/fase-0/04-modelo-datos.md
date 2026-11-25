# 04 — Modelo lógico, IDs y locales

## Principios

1. Una sola autoridad por dato.
2. Identificadores de dominio propios, independientes de IDs internos de proveedores.
3. Referencias entre Hygraph y Supabase sin pretender claves foráneas distribuidas.
4. Ediciones ES/EN separadas para permitir borrador/publicación independiente.
5. Datos personales mínimos y borrables; auditoría sin copiar contenido sensible innecesario.

## Hygraph

### `ArticleGroup`

Representa la obra conceptual y enlaza sus ediciones, sin imponer que existan ambas.

- `contentId: String! @unique` — UUIDv7 canónico.
- `internalTitle: String!` — solo organización editorial.
- `editions: [ArticleEdition!]!`.
- `createdByLabel`, `createdAt`, `updatedAt`.

### `ArticleEdition`

Una entrada por idioma y ciclo editorial.

- `editionId: String! @unique` — UUIDv7.
- `routeKey: String! @unique` — por ejemplo `es/arquitectura-limpia`; resuelve la falta de unicidad compuesta.
- `language: Language!` — `ES | EN`.
- `slug: String!`.
- `title`, `dek`, `summary`, `body`, `excerpt`.
- `coverAsset`, `coverAlt`, `socialAsset`.
- `statusLabel` opcional para UI; el estado real sigue siendo el stage de Hygraph.
- `publishedAt`, `updatedAt`, `readingMinutes`.
- `seoTitle`, `seoDescription`, `noIndex`.
- `group: ArticleGroup!`, `author: Author!`.
- `disciplines: [Discipline!]!`, `series: Series`, `seriesPosition: Int`.
- `seriesVolume: Int`, `chapterNumber: Int` para el orden académico mostrado en los mockups.
- `relatedEditions: [ArticleEdition!]` para selección editorial opcional; si está vacío, la aplicación calcula recomendaciones por disciplina/serie.
- `resources: [ArticleResource!]` para anexos gratuitos.

Regla: máximo una edición por `(group, language)`, validada en la capa de aplicación y prueba de integración. Publicar ES no publica EN.

El cuerpo enriquecido admite únicamente bloques tipados: párrafo, encabezados H2/H3, listas, cita, código, figura con texto alternativo y pie, callout/resumen, tabla accesible y separador. La tabla de contenidos se deriva de los encabezados; sus `anchorId` se conservan estables.

### `ArticleResource`

- `resourceId: String! @unique` — UUIDv7.
- `language: Language!`, `label`, `description`, `resourceType`.
- `asset`, `fileSize`, `licenseLabel`, `isAccessible`.
- Relación obligatoria con al menos una `ArticleEdition`.

Solo representa material editorial gratuito —por ejemplo, diagrama, checklist o plantilla— y no introduce precio, SKU, licencia comercial, checkout ni control de acceso pagado.

### Taxonomías y configuración

- `Discipline`: `disciplineId`, nombre/slug por idioma, descripción, color/token permitido, orden.
- `Series`: `seriesId`, nombre/slug/descripción por idioma, portada y estado.
- `SeriesVolume`: `volumeId`, número romano/ordinal, título localizado, orden y relación a serie.
- `SeriesPart`: `partId`, título localizado, orden y relación a volumen.
- `SeriesChapter`: `chapterId`, título localizado, objetivos/resumen, orden y relación a parte; relaciona ediciones de artículos sin copiar su cuerpo.
- `Author`: `authorId`, nombre, bio por idioma, retrato y enlaces permitidos.
- `SiteSettings`: navegación, textos globales y SEO por idioma; una entrada controlada.
- `NewsletterEdition`: contenido editorial bilingüe, portada, selección de artículos y estado de borrador; la entrega sigue perteneciendo a Brevo.

Los textos cortos de taxonomías pueden usar los dos locales nativos de Hygraph porque no necesitan publicación independiente. El contenido editorial largo no usa un único registro localizado.

## Supabase/Postgres

### Identidad

`profiles`

- `id uuid primary key` — UUIDv7 interno.
- `clerk_user_id text unique not null`.
- `display_name text`, `avatar_url text`.
- `preferred_locale text check in ('es','en')`.
- `created_at`, `updated_at`, `deleted_at`.

No se replica contraseña ni token. El email solo se guarda si existe una necesidad explícita y consentimiento; Clerk sigue siendo la autoridad de identidad.

### Registro editorial mínimo

`article_registry`

- `edition_id uuid primary key` — coincide con `ArticleEdition.editionId`.
- `group_id uuid not null` — coincide con `ArticleGroup.contentId`.
- `locale text`, `slug text`, `title_snapshot text`.
- `published_at`, `is_published`, `synced_at`.
- unique `(locale, slug)` donde `is_published = true`.

Sirve para validar comentarios/guardados sin consultar Hygraph en cada escritura y para conservar referencias tras una despublicación. No es una copia completa del artículo.

### Biblioteca y progreso

`saved_articles(user_id, edition_id, created_at)` con PK compuesta.

`reading_progress(user_id, edition_id, progress_percent, last_position, completed_at, updated_at)` con PK compuesta y `progress_percent` entre 0 y 100.

`reading_sessions(id, user_id, edition_id, duration_seconds, session_date, created_at)` almacena resúmenes limitados para actividad semanal; no eventos de scroll.

`reading_goals(id, user_id, goal_type, target_value, period_start, period_end, status)` soporta objetivos de artículos, tiempo o capítulos si esta función queda confirmada.

`followed_series(user_id, series_id, created_at)` permite la métrica de series seguidas y avisos de nuevos capítulos.

### Comunidad

`community_posts`

- `id uuid primary key`, `author_id`, `discipline_id` opcional.
- `type`: `conversation | question | idea | resource`.
- `title`, `body`, `status`, `created_at`, `edited_at`, `deleted_at`.

`community_tags` y `community_post_tags` normalizan las etiquetas visibles del feed.

`community_replies`

- `id`, `post_id`, `author_id`, `parent_id` nullable, `body`, `status`, timestamps.
- Profundidad máxima inicial definida y aplicada en servidor.

`content_reactions(actor_id, subject_type, subject_id, reaction_type, created_at)` con unicidad por actor/sujeto/tipo. Solo se habilita si las reacciones del mockup son alcance confirmado.

`comments`

- `id uuid primary key`.
- `edition_id uuid references article_registry`.
- `author_id uuid references profiles`.
- `parent_id uuid null references comments` — profundidad máxima inicial: 1.
- `body text`, `status comment_status`.
- `created_at`, `edited_at`, `deleted_at`.

Estados: `published`, `under_review`, `hidden`, `deleted`. Una edición conserva historial; no se sobrescribe silenciosamente.

`content_reports`

- `id`, `subject_type`, `subject_id`, `reporter_id`, `reason`, `details`, `status`, timestamps.
- unique parcial para impedir reportes abiertos duplicados del mismo usuario/contenido.

`moderation_actions`

- `id`, `subject_type`, `subject_id`, `actor_profile_id`, `action`, `reason_code`, `metadata jsonb`, `created_at`.
- Solo inserción; no se edita ni borra mediante la aplicación.

### Newsletter e integración

`newsletter_consents`

- `id`, `profile_id null`, `email_normalized`, `locale`.
- `status`: `pending | subscribed | unsubscribed`.
- `consent_version`, `consented_at`, `confirmed_at`, `unsubscribed_at`.
- Datos de procedencia mínimos; IP cruda no se retiene indefinidamente.

`integration_outbox`

- `id`, `provider`, `event_type`, `aggregate_id`, `payload_encrypted_or_minimized`, `attempts`, `available_at`, `processed_at`, `last_error_code`.
- unique `idempotency_key`.

`editorial_schedule`

- `id`, `edition_id`, `action`, `scheduled_at_utc`, `source_timezone`, `status`, `claimed_at`, `attempts`, `last_error_code`.
- unique parcial para impedir dos publicaciones activas de la misma edición/acción.

`newsletter_campaign_registry`

- `id`, `newsletter_edition_id`, `brevo_campaign_id`, `locale`, `status`, `scheduled_at`, métricas agregadas sincronizadas.
- Nunca almacena credenciales de Brevo.

`admin_audit_log`

- `id`, `actor_profile_id`, `action`, `subject_type`, `subject_id`, `request_id`, `reason_code`, `metadata_minimized`, `created_at`.
- Solo inserción desde servidor; no guarda cuerpos completos, tokens ni secretos.

### Analítica

`analytics_events` con TTL/retención corta y sin texto libre: `event_name`, `edition_id`, `anonymous_session_id` rotatorio o `profile_id` cuando sea necesario, `locale`, `occurred_at`, dimensiones permitidas.

`article_daily_metrics` contiene agregados por fecha/edición. No se construye un perfil de navegación detallado por defecto.

### Preferencias y notificaciones

`user_preferences(user_id primary key, theme, text_scale, continue_reading, show_reading_time, activity_visibility, community_profile_visibility, beta_opt_in, updated_at)`.

`user_interests(user_id, discipline_id, created_at)` con PK compuesta.

`notification_preferences(user_id, event_type, channel, enabled)` y `notifications(id, user_id, event_type, payload_minimized, read_at, created_at)`.

Contraseña, correo verificado y segundo factor pertenecen a Clerk; la pantalla de preferencias solo enlaza o invoca los flujos seguros del proveedor. La lectura offline, si se aprueba, se implementa como caché cifrada/limitada en el dispositivo y manifiesto local de descargas, no como duplicación del artículo en Supabase.

## Estrategia de IDs

- UUIDv7 generado en servidor para todas las entidades de dominio nuevas.
- IDs de Hygraph se guardan solo como metadato técnico si una operación lo requiere; nunca son la identidad pública principal.
- `clerk_user_id` es texto externo y se mapea a `profiles.id`; no se usa como UUID ni se propaga a URLs.
- `brevo_contact_id` puede guardarse como identificador externo nullable, nunca como PK.
- Los slugs no son IDs: pueden cambiar mediante redirect registrado, mientras `edition_id` permanece.
- Todo webhook tiene `provider_event_id` único para procesamiento idempotente.

## Estrategia de locales

| Caso | Estrategia |
| --- | --- |
| Artículo | Entrada `ArticleEdition` separada por idioma |
| Estado editorial | Independiente por edición |
| Relación entre traducciones | `ArticleGroup` |
| Slug | Propio del idioma; `routeKey` único |
| Taxonomía | Campos localizados en dos locales nativos |
| UI estática | Catálogos versionados en código |
| Preferencia de usuario | `profiles.preferred_locale` + cookie segura |
| Fallback | Nunca mostrar EN dentro de URL ES como si fuera traducción; ofrecer enlace explícito |

## RLS y permisos conceptuales

- Lectura pública: solo comentarios `published` y registro editorial publicado.
- Usuario: puede leer/escribir su perfil permitido, guardados, progreso, comentarios y reportes propios.
- Usuario no puede cambiar `status`, actor o timestamps protegidos.
- Owner: operaciones de moderación pasan por comandos server-side auditados.
- Service role: exclusivamente servidor y jobs; nunca bundle cliente.
- Tablas de auditoría/outbox: sin acceso directo del cliente.

Las políticas se prueban con usuarios A/B, anónimo, owner y service role para detectar acceso horizontal.

