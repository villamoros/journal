# Plan Scrum para mejorar Villamoros Journal

30 de noviembre de 2026 · Product Backlog inicial a partir de la [auditoría de deuda técnica](auditoria-deuda-tecnica-2026-11-30.md).

## Objetivo de producto

Operar un blog técnico que permita publicar y actualizar artículos en español e inglés con confianza, que los lectores puedan encontrar y recorrer por series, y cuyos fallos se detecten y se puedan recuperar. Al final del plan debe existir evidencia en Preview del ciclo editorial completo y comprobaciones públicas de las rutas críticas.

## Cómo vamos a trabajar

- **Cadencia inicial de dos semanas por sprint.** Se selecciona un objetivo demostrable y se ajusta el alcance a la disponibilidad real. El orden de las épicas es el pronóstico inicial. Una épica puede ocupar más de un sprint. El plan evita fijar velocidad o fecha de entrega antes de conocer la capacidad.
- **Responsabilidades propuestas.** Juan prioriza como Product Owner, acepta los resultados y toma decisiones editoriales y de acceso. Quien implemente estima y mantiene el Sprint Backlog, con revisión de QA y de diseño según el cambio. Una persona facilita los eventos y sigue los impedimentos cuando haya equipo.
- **Eventos.** En Planning elegimos objetivo y trabajo. En la revisión diaria miramos avance e impedimentos. En Sprint Review demostramos el incremento con evidencia. En retrospectiva acordamos una mejora concreta. El refinamiento prepara la siguiente épica y sus dependencias. [Guía oficial de Scrum](https://scrumguides.org/scrum-guide.html)
- **Estados.** Pendiente → Lista → En curso → En revisión → Hecha. Un bloqueo se registra junto al elemento con causa, responsable y siguiente acción. Se trabaja una épica principal a la vez. Si algo depende de un proveedor, se avanza en las historias independientes del mismo objetivo.
- **Seguimiento.** Cada tarjeta conserva sus IDs de auditoría, responsable, criterios, evidencia del cierre y estado. Las P1 tienen preferencia en su dependencia. Una decisión de aplazar un alcance opcional queda en el backlog con motivo y condición de reactivación.

## Orden de las épicas

| Orden | Épica | Depende de | Incremento para demostrar |
| --- | --- | --- | --- |
| E1 | Identidad y disponibilidad | Acceso a Clerk, Vercel y Neon | Sesiones separadas por ambiente, prueba de restauración y alerta ante fallo crítico. |
| E2 | Publicación editorial confiable | Preview disponible de E1 y esquema de Hygraph | Un artículo Markdown con dos bloques de código completa el ciclo editorial y se recupera ante fallos. |
| E3 | Seguridad y recuperación operativa | Línea base de E1 y recorridos de E2 | Protección por encabezados, límites probados en Preview y simulacro operativo. La preparación de CSP empieza en E1. |
| E4 | SEO técnico y distribución bilingüe | Contrato editorial y publicación verificables de E2 | Cada plantilla tiene señales de indexación coherentes y la publicación converge entre web, sitemap y RSS. |
| E5 | Accesibilidad, experiencia visual y rendimiento | Plantillas de E4 y activos editoriales de prueba | Lectura y navegación verificadas en móvil, escritorio, teclado y ambos temas. |
| E6 | Series y catálogo navegable | E2 y E4. Aplicar criterios de E5 | Una serie real con capítulos, paginación sin recortes y navegación secuencial. |
| E7 | Mi espacio, privacidad y roles | Identidad de E1 y lectura estable de E5 | Dos cuentas completan los recorridos de lector con separación de datos. Studio aplica una matriz de permisos explícita. |
| E8 | Operación de Studio y mantenimiento | Flujos editoriales y señales operativas de E2, E3 y E7 | Studio presenta estados reales, documentación actualizada y métricas con una fuente definida. |

## Product Backlog por épica

### E1 · Identidad y disponibilidad

**Objetivo.** Poder autenticar y operar el Journal con un entorno de ensayo y un diagnóstico que distinga servicios esenciales de opcionales.

| Historia | Auditoría | Aceptación |
| --- | --- | --- |
| E1.1 · Migrar identidad de Clerk | SD-01 | Probar en Preview ingreso, retorno a destino, cierre de sesión, propietario y lector. Comparar IDs y asociaciones de perfil, estado y consentimientos. Documentar el corte y el plan de reversión antes de cambiar producción. |
| E1.2 · Verificar ambientes, permisos y restauración | SD-03, SD-07 | Inventario de ramas Neon, instancias, credenciales y permisos por ambiente sin valores secretos. Ensayo de migración, restauración y rollback en un entorno desechable con responsables. |
| E1.3 · Corregir la señal de disponibilidad | MO-01 | Liveness, readiness y diagnóstico distinguen caída de un componente crítico de degradación opcional. Una caída de Brevo se identifica como impacto de Newsletter. |
| E1.4 · Instalar una comprobación automática | MO-02 | Sintéticos de portada, artículo, sitemap y readiness. Un fallo simulado llega al canal elegido con contexto y enlace al procedimiento de respuesta. |

### E2 · Publicación editorial confiable

**Objetivo.** Permitir que el propietario abra Studio, escriba o importe y publique una edición sin perder cambios.

| Historia | Auditoría | Aceptación |
| --- | --- | --- |
| E2.1 · Asegurar el contrato Hygraph | AR-02 | Validar ES/EN, cuerpos, relaciones y assets contra Preview. Distinguir catálogo vacío de esquema incompatible y fallo de proveedor. |
| E2.2 · Hacer recuperable la importación | AR-01 | Verificar corte entre lotes y confirmación perdida. Reintentar con ID de operación y revisión sin duplicar ni reemplazar contenido en silencio. |
| E2.3 · Verificar guardado y edición de secciones | IN-02, UX-02 | Importar, crear, editar y eliminar secciones. Probar doble pestaña, desconexión y recarga. El estado del lienzo distingue cambios pendientes, guardado y conflicto, y permite recuperar o exportar trabajo. |
| E2.4 · Probar formatos y ciclo completo | IN-01, IN-04 | CI o Preview ejecuta un recorrido E2E con dos bloques de código, tabla, cita, imagen y enlace. Demostrar crear, guardar, previsualizar, publicar y retirar. Comparar borrador con render público. |
| E2.5 · Registrar fallos del flujo editorial | MO-04 | Correlacionar guardado, importación, publicación y visibilidad pública. Medir duración y resultado sin almacenar borradores, credenciales ni datos de lectores en logs. |

### E3 · Seguridad y recuperación operativa

**Objetivo.** Reducir exposición y ensayar la respuesta ante un fallo.

| Historia | Auditoría | Aceptación |
| --- | --- | --- |
| E3.1 · Implantar encabezados de seguridad | SD-02 | Validar CSP en modo informe y después aplicar la política comprobada. Probar autenticación, tema, imágenes y vídeo permitido, además de framing, MIME, referrer y permisos. |
| E3.2 · Aplicar y comprobar límites | SD-04 | Inventariar límites por ruta y proteger las de tráfico anónimo según coste y riesgo. Comprobar en Preview que se limita el exceso y se preserva el recorrido legítimo. |
| E3.3 · Actualizar el árbol de desarrollo | SD-06 | Repetir el análisis, actualizar versiones compatibles y publicar el reporte de CI. Documentar fecha de revisión de cualquier excepción pendiente. |
| E3.4 · Establecer una línea base y simular un fallo | MO-05 | Comenzar a recopilar datos en E1. Demostrar detección y recuperación en Preview. Revisar availability, p95 y frescura con una ventana de 30 días cuando se complete. La espera de datos puede continuar mientras avanzan otras historias. |

### E4 · SEO técnico y distribución bilingüe

**Objetivo.** Que buscadores, lectores RSS y enlaces compartidos encuentren la edición y el idioma correctos.

| Historia | Auditoría | Aceptación |
| --- | --- | --- |
| E4.1 · Declarar idioma e identidad de cada página | SE-01, SE-02 | `lang` correcto en HTML inicial. Canonical coherente por plantilla, host y filtros. Alternates recíprocas para un par publicado y tratamiento explícito de la edición sin traducción. |
| E4.2 · Enriquecer el artículo para buscadores y redes | SE-03 | `BlogPosting`, autor, fechas y portada válida. Verificar Open Graph y la vista previa de un enlace público. |
| E4.3 · Alinear sitemap, robots y RSS | SE-04, SE-05 | Robots anuncia sitemap. El RSS es descubrible y sus entradas son válidas. El sitemap conserva inventario fiable ante degradación y excluye contenido privado y `noIndex`. |
| E4.4 · Comprobar frescura del contenido | AR-03 | Medir publicación y retirada desde Studio y desde Hygraph. Portada, archivo, detalle, sitemap y RSS convergen dentro del presupuesto acordado. |
| E4.5 · Preservar enlaces existentes | AR-06 | Simular un cambio de slug con traducción, comentario y artículo guardado. Validar redirección y continuidad de las referencias. |

### E5 · Accesibilidad, experiencia visual y rendimiento

**Objetivo.** Poder leer, buscar y navegar desde tamaños distintos y con tecnologías de asistencia.

| Historia | Auditoría | Aceptación |
| --- | --- | --- |
| E5.1 · Cubrir los recorridos accesibles | UX-03, UX-04 | Revisar menú, búsqueda, cookies, tema y editor con teclado y lector de pantalla. Comprobar orden y retorno del foco, salto al contenido, idioma, contraste y reflujo. |
| E5.2 · Estabilizar tema e imágenes | UX-05, UX-06 | Probar tema persistente sin cambio abrupto al iniciar, con y sin permiso para guardar preferencia. Verificar portadas diferenciadas, imágenes optimizadas cuando corresponda y texto alternativo útil para imágenes informativas. |
| E5.3 · Medir rendimiento y cobertura de búsqueda | SE-06 | Registrar línea base de laboratorio de portada, archivo y artículo. Revisar Search Console cuando esté disponible. Evaluar métricas de campo cuando exista muestra suficiente. |

### E6 · Series y catálogo navegable

**Objetivo.** Dar un recorrido real por una colección, desde descubrirla hasta continuar el siguiente capítulo.

| Historia | Auditoría | Aceptación |
| --- | --- | --- |
| E6.1 · Publicar una serie de referencia | UX-01, SE-07 | La serie tiene URL estable, metadatos, capítulos en orden, continuación y regreso al catálogo. La edición sin traducción muestra una salida clara. Probar un artículo inglés representativo. |
| E6.2 · Eliminar cortes silenciosos del catálogo | AR-05 | Cargar un catálogo y un calendario con volumen representativo, superar límites actuales en Preview y comprobar paginación, orden determinista y ausencia de registros omitidos. |

### E7 · Mi espacio, privacidad y roles

**Objetivo.** Validar continuidad de lectura y separación de acceso con datos controlados.

| Historia | Auditoría | Aceptación |
| --- | --- | --- |
| E7.1 · Verificar lectura entre sesiones | IN-06, UX-07 | Dos cuentas de prueba guardan y retoman contenido sin cruzar datos. Validar reautorización, rechazo de almacenamiento funcional, estado vacío y reintento tras error. |
| E7.2 · Ejecutar el flujo de retención y solicitudes | SD-05 | Inventario de datos, plazos, excepciones y responsable. Ensayar supresión o anonimización con una cuenta ficticia y verificar trazabilidad y acceso al registro. |
| E7.3 · Cerrar la matriz de permisos | AR-04 | Probar visitante, lector y propietario en rutas, API y acciones de servidor. Si se va a trabajar en equipo, acordar y habilitar editor y colaborador con permisos mínimos. La decisión y el alcance de roles adicionales quedan documentados en Review. |

### E8 · Operación de Studio y mantenimiento

**Objetivo.** Facilitar el trabajo editorial recurrente y mostrar con claridad qué puede hacer cada módulo.

| Historia | Auditoría | Aceptación |
| --- | --- | --- |
| E8.1 · Reducir complejidad del editor y estilos | IN-03 | Separar persistencia y transiciones en las partes que cambien. Conservar el recorrido E2E y evitar duplicación de lógica entre plantillas. |
| E8.2 · Definir el alcance de Biblioteca, Calendario y Newsletter | IN-05 | Interfaz y documentación coinciden con las capacidades reales. Cada automatización aprobada tiene historia propia con zona horaria, reintentos, historial y prueba aislada. |
| E8.3 · Actualizar el handoff | IN-07 | README refleja configuración por ambiente y flujo editorial vigente. El legado tiene ubicación y criterios de retiro. |
| E8.4 · Aclarar las métricas de Studio | MO-03 | Cada métrica visible identifica su fuente. La analítica de audiencia que se apruebe documenta finalidad, minimización y consentimiento aplicable antes de activarse. |

## Sprint 1 propuesto

**Objetivo del sprint.** Demostrar en Preview que lector y propietario acceden correctamente y que una indisponibilidad crítica se detecta.

| Orden | Elemento candidato | Resultado de la revisión |
| --- | --- | --- |
| 1 | E1.2 · Inventario y ensayo de recuperación | Ambientes identificados y restauración reproducible en una rama de prueba. |
| 2 | E1.3 · Señal de disponibilidad | Dos escenarios demostrados, caída crítica y degradación opcional. |
| 3 | E1.1 · Ensayo de identidad | Casos de acceso comprobados y mapa de cuentas e impactos listo para decidir el corte. |
| 4 | E1.4 · Primer sintético y alerta | Alerta de prueba recibida y procedimiento enlazado. |

La selección se confirma con la capacidad disponible. Si el mapeo de cuentas requiere más tiempo, la revisión puede entregar el ensayo de identidad y dejar el corte productivo en el sprint siguiente. El cambio de instancia en producción depende de una decisión explícita sobre cuentas, datos asociados y reversión.

## Evidencia del Sprint 2

| Historia | Evidencia | Validación pendiente |
| --- | --- | --- |
| E2.1 | La consulta de solo lectura de Hygraph confirmó los dos idiomas, las relaciones `discipline` y `serie`, los campos del cuerpo y cinco assets publicados. El esquema devolvió un borrador de muestra y contenido publicado en español. Series devolvió un catálogo vacío válido. | Validar el render de una edición real en inglés cuando exista contenido. |
| E2.2 | PostgreSQL registra cada operación con la revisión y la huella del archivo. Las pruebas cubren confirmación perdida, intento simultáneo, rechazo entre lotes y resultado incierto. | Confirmar con escrituras en un ambiente Hygraph aislado. |
| E2.3 | La API rechaza escrituras con revisiones antiguas y las pruebas del repositorio cubren creación, edición y eliminación de secciones. El lienzo conserva la copia por pestaña y permite exportarla como JSON. | Repetir doble pestaña, desconexión y recarga en un navegador autenticado. |
| E2.4 | La suite de CI prueba el ciclo con un servicio GraphQL simulado y verifica que la vista previa y la versión publicada rendericen los mismos bloques. | Repetir el ciclo de escritura con Hygraph aislado. |
| E2.5 | Los logs correlacionan la publicación y la comprobación de visibilidad por solicitud y edición. Registran resultado, duración y categoría de fallo cuando se conoce. | Comprobar los eventos en el despliegue de Preview. |

En cada ambiente, aplica `004_studio_import_operations.sql` con `npm run db:migrate` antes de activar esta versión de Studio. Una importación con confirmación incierta queda bloqueada para la revisión original. Conserva el Markdown, recarga la edición y revisa qué llegó a Hygraph antes de retomar la escritura sobre una nueva revisión. Si Hygraph conserva la misma revisión, revisa el estado con el responsable del CMS antes de intervenir el registro.

Para repetir la consulta de solo lectura en PowerShell, ejecuta `$env:VITEST_LIVE_HYGRAPH='1'` y luego `npx vitest run src/modules/editorial/articles/hygraph-contract.test.ts`. La prueba usa las credenciales del entorno local y consulta Hygraph sin publicar ni guardar artículos.

## Evidencia del Sprint 3

### Encabezados y CSP

- La configuración de Next aplica `nosniff`, bloqueo de framing, política de referrer y restricciones de cámara, micrófono, geolocalización y pagos. CSP empieza en modo informe. Mantiene scripts en línea para el arranque del tema y la hidratación de Next, y limita scripts externos, iframes y conexiones a los orígenes declarados.
- En un Preview con Clerk de ensayo, comprobar acceso y salida en ES/EN, recarga con tema claro y oscuro, imágenes de Hygraph y vídeo autorizado mediante consentimiento. Revisar las violaciones CSP en la consola del navegador. Activar `JOURNAL_CSP_MODE=enforce` en esa rama, volver a desplegar y repetir los casos antes de promover la política. Para revertir la aplicación de CSP, volver a modo informe y desplegar. [Directivas para Clerk](https://clerk.com/docs/guides/secure/best-practices/csp-headers)

### Límites por ruta

| Superficie | Control |
| --- | --- |
| GET de archivo y detalle JSON de artículos | 90 solicitudes por minuto e IP en un contador editorial compartido. |
| GET de comunidad, feed, hilo y comentarios de artículo | 90 solicitudes por minuto e IP cuando el visitante carece de sesión. |
| POST de privacidad | 20 solicitudes por minuto e IP, con verificación del origen y del tamaño del cuerpo. |
| GET de privacidad | Lectura asociada a una cookie válida. Sin cookie se devuelve una respuesta vacía sin acceder a PostgreSQL. |
| POST de comunidad | Sesión obligatoria y cuota existente de 12 escrituras por minuto por cuenta. |
| Mi espacio, cuenta y Studio | Autenticación, permisos de propietario según la ruta y límites de cuerpo existentes. |
| Webhooks | Verificación de firma y controles de idempotencia de cada proveedor. |
| Salud, portada, páginas editoriales, RSS y sitemap | Sin cuota adicional de aplicación. La comprobación de monitoreo conserva su acceso público. |

- Aplicar la migración `005_anonymous_request_limits.sql` al entorno PostgreSQL que use el despliegue. La aplicación recibe la IP del encabezado de Vercel y guarda una huella rotatoria por minuto, con limpieza de ventanas antiguas al recibir tráfico. Un fallo del contador deja seguir la solicitud y se registra como degradación. [Encabezados de Vercel](https://vercel.com/docs/headers/request-headers)
- Probar la cuota en Preview con PostgreSQL aislado. Confirmar `429`, `Retry-After` y respuesta normal tras cambiar de ventana. Usar lecturas en Preview para probar el límite editorial y datos ficticios para el límite de privacidad.

### Dependencias y monitoreo

- Vitest pasó a 4.1.12. Se actualizaron sus dependencias transitivas y `cross-spawn`. La auditoría local registró cero hallazgos en producción y desarrollo. CI conserva ambos reportes como artefactos y marca los hallazgos altos o críticos.
- El monitor conserva sus muestras durante 35 días, incluida la latencia por intento, frescura del artículo más reciente y el identificador opaco de respuesta cuando existe. Con los artefactos descargados, `node scripts/summarize-journal-monitor.mjs carpeta-de-artefactos` resume la disponibilidad del primer intento, p95 de éxitos, recuperaciones por reintento y última frescura de los últimos 30 días.
- El simulacro del monitor produjo una secuencia local de salida `0 → 1 → 0`. La caída a `503` se detectó tras dos intentos y generó una anotación de Actions. Al detener PostgreSQL en el build local, liveness se mantuvo en `200` y readiness bajó a `503` y recuperó `200` después de reiniciar la base. Repetir en Preview aislado, confirmar la entrega de la alerta y seguir el procedimiento de recuperación del Sprint 1.

## Evidencia del Sprint 4

- **Idioma y URL.** El HTML inicial de las rutas inglesas declara `lang="en"`. La raíz redirige de forma permanente a `/es`. Los canonicals usan `JOURNAL_SITE_URL`, con el dominio público del Journal como valor por defecto. Las páginas de archivo sin filtros conservan su paginación canónica. Las búsquedas, facetas y orden alternativo conservan su URL normalizada y emiten `noindex, follow`. Las páginas privadas y los despliegues de Preview emiten `X-Robots-Tag`.
- **Artículos.** Los metadatos se incluyen en el HTML inicial. Las ediciones públicas emiten Open Graph y `BlogPosting` con los datos disponibles de la edición. Una traducción sólo emite `hreflang` si ambas ediciones están publicadas, son indexables y se enlazan entre sí. El esquema actual de Hygraph carece del vínculo `ArticleEdition.group → ArticleGroup.editions`. La reciprocidad se verificó con un par de ensayo. [Versiones localizadas](https://developers.google.com/search/docs/specialty/international/localized-versions)
- **Distribución.** `robots.txt` anuncia el sitemap y las páginas enlazan su RSS por idioma. Los XML excluyen las ediciones `noIndex`. Una página incompleta del inventario produce `503` con `Retry-After`. Se comprobó en HTTP local que robots, sitemap, RSS en ambos idiomas y una edición publicada en español devuelven `200`.
- **Frescura.** Studio y el webhook firmado de Hygraph solicitan la misma revalidación pública. El presupuesto inicial es de 60 segundos después de que Hygraph exponga el cambio. En Preview, publicar y retirar una edición de ensayo desde cada origen. Medir hasta que portada, archivo, detalle, sitemap y RSS coincidan, registrando por separado la propagación del proveedor y la de la aplicación. [Eventos de Hygraph](https://hygraph.com/docs/api-reference/basics/webhooks)
- **Enlaces históricos.** Aplicar `006_editorial_article_paths.sql` antes de renombrar. Consultar el sitemap para registrar las rutas publicadas existentes y comprobar que se almacenaron. Al renombrar en Hygraph, actualizar juntos `slug` y `routeKey`, mantener `editionId` y reservar el slug anterior. Una ruta registrada redirige a la edición publicada actual. La prueba de PostgreSQL conserva el marcador y el comentario al renombrar, y verifica que una edición retirada deja de ser destino de la redirección.

Queda pendiente repetir el ciclo de publicación y retirada con un par real de ediciones en un ambiente aislado de Hygraph y comprobar la tarjeta social desde la URL pública tras el despliegue.

## Evidencia del Sprint 5

- **Teclado.** El enlace de salto lleva el foco al contenido principal. El menú móvil enfoca el primer enlace y devuelve el foco a su botón con Escape. La búsqueda entra directamente al campo. El aviso de cookies vuelve al control que lo abrió y se integra al flujo en vistas estrechas o bajas. Studio conserva las herramientas de formato accesibles por teclado y devuelve el foco al lienzo al eliminar un bloque.
- **Reflujo.** Se recorrió el archivo en el navegador a 320, 390, 768 y 1280 px. A 320 px la cabecera desbordaba en la primera prueba y se redujeron los espacios y la marca. Queda pendiente repetir la medición de 320 px tras ese ajuste, así como la prueba a zoom del 200 % y 400 % y con un lector de pantalla real.
- **Tema e imágenes.** El arranque aplica la elección guardada antes de pintar si el navegador tiene consentimiento funcional. Sin ese permiso usa el tema del sistema y evita leer el almacenamiento opcional. La preferencia de cuenta se aplica cuando termina de cargar la sesión, lo que aún puede cambiar el tema después de la primera pintura. Próxima prueba en Preview con lectores de ensayo en Mi espacio y Studio. Las ilustraciones locales y las URL canónicas del CDN de Hygraph pasan por el optimizador de Next con tamaños responsive.
- **Laboratorio.** Lighthouse 13.7.0 con simulación móvil, una ejecución por ruta de producción. Estas cifras corresponden al sitio publicado antes de desplegar el Sprint 5. No hay muestra de métricas de campo vinculada a este corte. [Core Web Vitals](https://web.dev/articles/vitals)

| Ruta | Rendimiento | Accesibilidad automática | LCP | CLS | TBT |
| --- | ---: | ---: | ---: | ---: | ---: |
| Portada | 35 | 96 | 11,02 s | 0 | 4,06 s |
| Archivo | 48 | 95 | 3,89 s | 0 | 3,92 s |
| Artículo | 37 | 93 | 10,56 s | 0,001 | 5,65 s |

Pasaron 91 pruebas, lint y la compilación. El servidor de desarrollo sirvió una portada optimizada como WebP con HTTP 200. El servidor compilado local no produjo una primera pintura bajo Lighthouse y agotó el tiempo de espera al conectar con Hygraph. Repetir la medición en Preview con el mismo perfil. La cobertura de indexación y las exclusiones quedan pendientes de revisión en Search Console.

## Evidencia del Sprint 6

- **Importación Markdown.** Neon tenía aplicadas las migraciones `001` a `003`. Se aplicó `004_studio_import_operations.sql` con `npm run db:migrate -- --through 004` y se verificó la presencia de las dos tablas. Studio abre el editor cuando puede leer la revisión confirmada de Hygraph. Las pruebas cubren la conversión a bloques, dos bloques de código en una sección, reintentos y reversión de fallos. Queda pendiente una carga desde Studio con sesión iniciada y un borrador de ensayo en Hygraph.
- **E6.1.** Cada serie publicada tiene una URL por idioma y enlaza sus lecturas por volumen, parte, capítulo y posición. Los artículos permiten continuar al siguiente y volver a la serie. El catálogo ofrece una salida en el otro idioma si no hay traducción disponible. La prueba usa una serie en inglés con dos volúmenes y cuatro lecturas. La consulta real a Hygraph encontró cero series publicadas en ambos idiomas y cero ediciones publicadas en inglés. Falta publicar contenido editorial de referencia para verificar este recorrido en Preview.
- **E6.2.** El catálogo público muestra 12 resultados por página y recorre todos los cursores de Hygraph. El calendario recupera las publicaciones del mes elegido. Se verificaron el orden y la cobertura con 61 registros de catálogo y 125 ediciones de calendario en pruebas. Falta repetir la comprobación con ese volumen en Preview.
- **Validación.** Pasaron 95 pruebas con PostgreSQL, la prueba de contrato de Hygraph en modo de solo lectura, TypeScript, lint y la compilación de producción. En el servidor compilado local, ambos catálogos de Series mostraron el estado de preparación con HTTP 200. Una serie inexistente devolvió 404. Disciplinas y el sitemap devolvieron 200.

## Evidencia del Sprint 7

- **E7.1.** Mi espacio conserva la sección solicitada al renovar la autorización y permite reintentar tras errores. El historial previo del navegador sólo se importa con permiso funcional vigente. El ensayo local comprueba dos cuentas, marcadores, progreso, estado vacío, rechazo de acceso cruzado y recuperación después de 503.
- **E7.2.** Un evento de eliminación de Clerk retira el estado privado y los aportes del titular, desvincula comprobantes y deja trazabilidad para el propietario. El ensayo envió un webhook firmado al manejador real con PostgreSQL aislado. Verificó el rechazo de una firma inválida, el aislamiento, la idempotencia y el bloqueo de escrituras posteriores. El [procedimiento de privacidad y permisos](privacidad-y-permisos.md) incluye responsable, inventario, plazos, excepciones y revisión de proveedores.
- **E7.3.** Se comprobó la matriz de visitante, lector y propietario en las protecciones de páginas, la API y las acciones de servidor. Se mantiene un único rol de Studio hasta acordar el trabajo en equipo.

Pasaron 100 pruebas, lint, TypeScript y la compilación. En HTTP local, Mi espacio redirigió al ingreso conservando la sección original en ambos idiomas. Las páginas privadas de Studio devolvieron 404 y las API 401 sin sesión. El rechazo de cookies funcionales quedó registrado en PostgreSQL y se recuperó al repetir la consulta con la cookie esencial.

Pendiente para la revisión del Sprint en Preview: completar el flujo en navegador con dos sesiones de Clerk, procesar un webhook de una cuenta ficticia del entorno y comprobar su trazabilidad en Studio. El responsable debe aprobar los criterios de conservación y verificar el canal y los plazos de los proveedores.

## Evidencia del Sprint 8

- **E8.1.** El guardado, el autoguardado, la recuperación local y el control de concurrencia del editor quedaron en `use-studio-draft.ts`. El cliente de Studio valida las respuestas de la API y conserva los errores de revisión. Los estilos del lienzo se cargan desde el editor. La prueba integral con Hygraph simulado ejercita crear, importar, editar, previsualizar, publicar y retirar un artículo con dos bloques de código y otros formatos.
- **E8.2.** Biblioteca recorre las páginas del catálogo. Se verificó el orden con un capítulo de 62 ediciones y el contrato de consulta con Hygraph real. Calendario identifica los recordatorios internos. Newsletter diferencia borradores, campañas, credenciales ausentes y acceso denegado. Brevo devolvió HTTP 401 desde el ambiente local. La programación y los envíos siguen como historias de backlog.
- **E8.3.** El README explica las credenciales por ambiente y el flujo vigente. El [handoff de Studio](operacion-studio.md) detalla responsables operativos, ubicación del legado y criterios de retiro. El handoff de fase 0 se identifica como referencia histórica.
- **E8.4.** El panel, Lectores y Analítica muestran la fuente de los indicadores. Los períodos comunitarios usan límites en hora de Bogotá. Un fallo de proveedor se distingue de un conteo válido en cero. La medición de audiencia queda pendiente de la aprobación de finalidad, datos y consentimiento aplicable.

Pasaron 104 pruebas, la consulta de contrato en vivo con Hygraph, lint, TypeScript y compilación. El servidor compilado devolvió 404 para las páginas privadas de Studio y 401 para su API sin sesión. Queda pendiente recorrer el editor con una sesión de propietario y datos aislados en Preview, y verificar la lectura de campañas desde un ambiente autorizado por Brevo.

## Definición de terminado

- Los criterios de la historia se demostraron y la evidencia quedó enlazada desde su tarjeta.
- Pasaron lint, tipos, pruebas relevantes y compilación. Se comprobó en Preview cualquier cambio que dependa de Clerk, Hygraph, Neon o Brevo.
- Se revisaron permisos y datos personales cuando se tocaron. Se probaron móvil, teclado e idiomas cuando cambió una interfaz pública.
- Las migraciones, cambios de configuración y efectos sobre usuarios tienen procedimiento de verificación y recuperación cuando corresponda.
- El incremento es utilizable y se inspeccionó en Sprint Review. El backlog refleja el trabajo pendiente o devuelto.

**Seguimiento de avance.** Contar historias verificadas y hallazgos cerrados, registrar días bloqueados y revisar fallos del flujo editorial, disponibilidad y latencia. La primera revisión de capacidad ajusta la duración prevista de las próximas épicas.
