# Villamoros Journal — Fase 0

Línea base del 15 de noviembre de 2026 (America/Bogota). El [handoff operativo](#handoff-operativo) recoge el estado posterior a la auditoría del 25 de noviembre.

## Resultado

Esta carpeta conserva la línea base documental de Villamoros Journal. La [auditoría inicial](01-auditoria.md) describe el estado previo a la implementación. El handoff de abajo indica qué retomar en el repositorio actual.

Entregables:

1. [Auditoría de estructura y stack](01-auditoria.md)
2. [Arquitectura propuesta](02-arquitectura.md)
3. [Árbol de rutas](03-rutas.md)
4. [Modelo lógico, IDs y locales](04-modelo-datos.md)
5. [ADRs, límites y riesgos](05-adrs-riesgos.md)
6. [Plan incremental, pruebas, seguridad y aceptación](06-plan-implementacion.md)
7. [Anexo de mockups de alta fidelidad](07-mockups-alta-fidelidad.md)
8. [Anexo de Journal Studio](08-journal-studio.md)

## Decisiones rectoras confirmadas

- Next.js + TypeScript.
- Hygraph/GraphQL para contenido editorial.
- Editor propio bajo `/admin`.
- Clerk para identidad.
- Base de datos operativa para comunidad, biblioteca y progreso. Supabase fue el diseño inicial. Su continuidad quedó pendiente tras la solicitud de descartarlo.
- Brevo para newsletter.
- Español e inglés con publicación independiente.
- Un único owner ejerce inicialmente todos los roles editoriales y de moderación.
- Comercio, pagos, membresías, tienda, recursos comerciales y paywall están expresamente fuera de alcance.

## Estado de las fuentes

| Fuente | Estado | Uso en esta fase |
| --- | --- | --- |
| `villamoros-journal/` | Vacío al iniciar; no era repositorio Git | Hecho auditado |
| `CODEX_START_PROMPT.md` | Disponible | Alcance y decisiones del Journal |
| [`AGENTS.md` del Journal](../../AGENTS.md) | Disponible en el repositorio | Reglas locales para trabajar con Next.js |
| `docs/` del paquete original del Journal | No localizado | Las fuentes disponibles se consolidan en el handoff operativo |
| Diez mockups finales del Journal | Disponibles en `Downloads/` y verificados el 2026-11-15 | Referencia compositiva de alta fidelidad; inventario en el anexo |
| Nueve mockups de Journal Studio | Disponibles en `Downloads/` y verificados el 2026-11-15 | Referencia compositiva del admin; inventario en el anexo de Studio |
| `portfolio-site/app/globals.css` | Disponible | Fuente visual normativa provisional |
| `portfolio-site/app/layout.tsx` | Disponible | Declaración tipográfica normativa provisional |
| `Downloads/isotipo.png` | Disponible | Evidencia de identidad; no copiada aún |
| Guía de marca en PNG | Disponible | Referencia secundaria |
| `Downloads/HANDOFF.md` | Pertenece a Job Agent/portafolio, no al Journal | Deliberadamente excluido como instrucción |

La guía PNG muestra Cinzel/Inter y negro–marfil. El encargo da prioridad al CSS y a las fuentes declaradas en el portafolio. Los [mockups públicos](07-mockups-alta-fidelidad.md) y los [de Studio](08-journal-studio.md) fijan la composición y contienen datos ilustrativos.

## Supuestos explícitos

- El Journal se desplegará en un subdominio separado del portafolio. `blog.villamoros.tech` figura en el encargo inicial y `journal.villamoros.tech` se usó después como URL propuesta. El nombre y la configuración del subdominio están pendientes antes del despliegue y los webhooks.
- Las rutas públicas llevarán prefijo explícito `/es` o `/en`; `/` resolverá una redirección y nunca será la URL canónica de contenido.
- El contenido editorial y los datos de comunidad no se duplicarán indiscriminadamente entre Hygraph y Supabase.
- El owner se autorizará con un identificador de Clerk guardado solo en configuración de servidor; no con un rol aceptado desde el cliente.
- Los límites de planes gratuitos se deben reconfirmar antes de aprovisionar, porque pueden cambiar.

## Handoff operativo

Esta sección conserva la fotografía inicial del proyecto. Para operar la implementación actual, consulta el [README del repositorio](../../README.md) y el [handoff vigente de Studio](../operacion-studio.md).

**Estado verificado el 25 de noviembre de 2026.** La compilación, TypeScript, ESLint y 20 pruebas pasaron. Existe el sitio público en ES/EN, el tema global y el acceso de Clerk. El archivo intenta consultar Hygraph. Inicio, detalle, disciplinas y series todavía incluyen datos de muestra. Mi espacio tiene cuatro pantallas en español con persistencia pendiente. Journal Studio está especificado en mockups y sigue pendiente de implementación. Git está inicializado y aún carece de un primer commit.

### Contrato editorial observado

| Aspecto | Hygraph en la auditoría | Trabajo pendiente |
| --- | --- | --- |
| Obra y ediciones | `ArticleGroup` y `ArticleEdition` existen. Falta `ArticleEdition.group`. | Vincular cada edición a su grupo y resolver la traducción por grupo publicado. |
| Idioma | `Language` tiene `es`. Los locales del proyecto son `es_CO` y `en`. | Añadir `en` al enum y adaptar el mapeo de idioma editorial y locale. |
| Campos de listado | Hay `readIngMinutes`, `discipline` singular y `serie`. Faltan `coverAsset` y `coverAlt` en `ArticleEdition`. | Acordar el esquema final y probar las consultas reales. La auditoría reprodujo un rechazo por `coverAlt`. |
| Cuerpo | `bodyBlocks` acepta seis tipos. `TextSection` solo expone campos de sistema. | Añadir `anchorId`, `heading`, `headingLevel` y `content`. Renderizar bloques y generar la tabla de contenidos. |
| Contenido publicado | 7 disciplinas, 0 ediciones y 0 series visibles desde la API consultada. | Preparar una obra en ES/EN y otra solo en ES para las primeras pruebas. |

### Próxima entrega

Publicar «Decisiones arquitectónicas y atributos de calidad» en ES y EN con slugs propios y una segunda obra solo en ES. Conectar Inicio, Archivo y Detalle a Hygraph. Documentar el esquema que termine usando la aplicación y comprobar el flujo con el contenido publicado.

- Cada edición muestra su título, portada y cuerpo reales. El enlace de idioma resuelve la edición publicada del grupo.
- Un slug inexistente o una edición solo en borrador responde con `404`. Una traducción ausente se anuncia explícitamente. El catálogo vacío y el fallo del CMS tienen estados distintos.
- La navegación por teclado, móvil y ambos temas se verifica junto con la consulta de contrato, lint, tipos, pruebas y build.

La decisión de almacenamiento operativo se necesita para conectar Mi espacio y comunidad. Las migraciones existentes y los receptores de Clerk e Hygraph todavía dependen de Supabase. La lectura editorial puede avanzar en paralelo. El [plan incremental](06-plan-implementacion.md) conserva las fases posteriores y sus criterios.

### Decisiones abiertas

1. ¿Qué excepciones a la publicación inmediata deben aplicar al reportar contenido y quién resuelve cada caso?
2. ¿Cuáles funciones mostradas en los mockups son alcance confirmado y cuáles son ilustrativas: reacciones, menciones, rankings, metas, recomendaciones, lectura offline y funciones beta?
3. ¿Qué layouts móviles/tablet y estados vacíos/error/carga complementan las composiciones desktop entregadas?
4. ¿Qué eventos editoriales y de participación cuentan como métricas de éxito?
5. ¿Qué política de retención y exportación de datos personales se desea?

