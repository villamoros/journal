# 03 — Árbol de rutas

## Convenciones

- Todos los documentos públicos canónicos viven bajo `/es` o `/en`.
- `/` redirige a una preferencia válida y, en ausencia de ella, a `/es`.
- Los slugs pueden diferir entre idiomas.
- Una ruta traducida solo se enlaza cuando esa edición está publicada.
- El admin no se localiza en la primera versión; su interfaz operativa será en español.

```text
/
├─ es/
│  ├─ page                         Inicio
│  ├─ articulos/
│  │  ├─ page                     Índice, filtros y paginación
│  │  └─ [slug]/page              Artículo, TOC, figuras, recursos y relacionados
│  ├─ disciplinas/
│  │  ├─ page                     Índice
│  │  └─ [slug]/page              Detalle + artículos
│  ├─ series/
│  │  ├─ page                     Índice
│  │  └─ [slug]/page              Serie ordenada
│  ├─ comunidad/
│  │  ├─ page                     Feed y filtros por tipo
│  │  ├─ nueva/page               Crear publicación autenticada
│  │  └─ [postId]/page            Conversación y respuestas
│  ├─ mi-espacio/
│  │  ├─ page                     Resumen
│  │  ├─ biblioteca/page          Guardados
│  │  ├─ progreso/page            Lecturas
│  │  ├─ comentarios/page         Comentarios propios
│  │  └─ preferencias/page        Idioma, newsletter y privacidad
│  ├─ buscar/page                 Búsqueda editorial
│  ├─ privacidad/page
│  ├─ terminos/page
│  └─ accesibilidad/page
├─ en/                             Espejo semántico de /es con slugs de navegación en inglés
│  ├─ articles/[slug]
│  ├─ disciplines/[slug]
│  ├─ series/[slug]
│  ├─ community
│  ├─ my-space/{library,progress,comments,preferences}
│  ├─ search
│  ├─ privacy
│  ├─ terms
│  └─ accessibility
├─ admin/
│  ├─ page                         Visión general y agenda
│  ├─ editorial/
│  │  ├─ page                     Listado, estados y traducciones
│  │  ├─ nuevo/page
│  │  └─ [editionId]/page         Editor estructurado y propiedades
│  ├─ biblioteca/
│  │  ├─ page                     Árbol serie/volumen/parte/capítulo
│  │  └─ [...nodePath]/page       Detalle y orden editorial
│  ├─ calendario/page             Mes, lista y cronograma
│  ├─ comunidad/page              Conversaciones y comentarios
│  ├─ comunidad/reportes/page
│  ├─ comunidad/oculto/page
│  ├─ comunidad/restringidos/page
│  ├─ lectores/page               Segmentos y estado agregado
│  ├─ lectores/[profileId]/page   Solo datos necesarios y autorizados
│  ├─ newsletter/
│  │  ├─ page                     Campañas, audiencia y plantillas
│  │  └─ [campaignId]/page        Edición, preview y resultados
│  ├─ analitica/page              Resumen y secciones agregadas
│  ├─ configuracion/page          Ajustes seguros de aplicación
│  └─ actividad/page              Auditoría owner
├─ sign-in/[[...sign-in]]/page     Clerk
├─ sign-up/[[...sign-up]]/page     Clerk
├─ api/
│  ├─ newsletter/subscribe
│  ├─ newsletter/unsubscribe
│  ├─ comments
│  ├─ comments/[id]/report
│  ├─ community/posts
│  ├─ community/posts/[id]/replies
│  ├─ community/content/[id]/react
│  ├─ progress
│  ├─ reading-sessions
│  ├─ reading-goals
│  ├─ library
│  ├─ preferences
│  ├─ notifications
│  ├─ privacy/export
│  ├─ privacy/delete
│  └─ webhooks/
│     ├─ hygraph
│     ├─ clerk
│     └─ brevo
├─ preview/enable                  Solo owner, token y redirección validada
├─ preview/disable
├─ robots.txt
├─ sitemap.xml
├─ rss.xml                         ES o índice general, por decidir
└─ not-found
```

## Protección

| Grupo | Acceso | Respuesta esperada |
| --- | --- | --- |
| Contenido público | Anónimo | `200`, `404` si edición no publicada |
| Mi espacio | Sesión Clerk | Redirección a sign-in conservando `return_url` seguro |
| `/admin/**` | Sesión Clerk + owner server-side | `404` o `403` sin filtrar detalles; decisión consistente |
| Webhooks | Firma/secreto + idempotencia | Rechazo antes de parsear trabajo costoso |
| Preview | Owner + nonce/token | Nunca indexable; cookie segura y temporal |

Las acciones anteriores son nombres conceptuales. En implementación se preferirán Server Actions o handlers por recurso sin duplicar superficies HTTP innecesarias.

## SEO e idioma

- Canonical autoreferente por edición.
- `hreflang="es"`/`"en"` y `x-default` solo cuando corresponda; no apuntar a borradores.
- Sitemap incluye exclusivamente publicaciones vigentes.
- La selección automática de idioma solo ocurre en `/`; una URL explícita nunca cambia silenciosamente de idioma.
- Un cambio de idioma usa la relación de traducción, no una sustitución mecánica del slug.
- Los encabezados del cuerpo generan fragmentos estables (`#introduccion`, etc.); cambiar un título no debe romper enlaces existentes sin una estrategia de alias.

## Rutas fuera de alcance

No deben existir rutas de precios, checkout, pagos, membresías, tienda, productos, descargas comerciales, suscripciones pagas, facturación ni paywall. Cualquier aparición futura requiere una decisión de producto nueva y no forma parte de esta arquitectura.

