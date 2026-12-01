# Auditoría de deuda técnica de Villamoros Journal

30 de noviembre de 2026 · Bogotá · Sitio público, Mi espacio y Journal Studio.

## Dictamen

**Villamoros Journal ya funciona como blog técnico básico en español.** Tiene lectura abierta, un artículo real con URL propia, archivo, disciplinas, autoría, navegación dentro del artículo y RSS. La interfaz tiene rutas ES/EN. El RSS inglés estaba vacío y Series mostraba una pantalla de preparación. El producto editorial bilingüe y la operación en producción siguen incompletos.

**Mantendría la arquitectura actual.** Next.js como aplicación modular, Hygraph como fuente editorial, PostgreSQL/Neon para datos operativos y Clerk para identidad son suficientes para la escala observada. La deuda principal está en los contratos entre servicios, la recuperación ante fallos, la preparación del despliegue y la cobertura de los recorridos reales.

**Primera prioridad.** Pasar Clerk a producción con un plan para las cuentas existentes, corregir la señal de disponibilidad y verificar el flujo de publicar y retirar una edición en un entorno de prueba. Después, cerrar SEO por idioma, accesibilidad y descubrimiento del contenido antes de ampliar Studio.

## Alcance y método

- Revisión de sólo lectura del repositorio local sobre `2e270fa`, incluidos los cambios locales de imágenes. Las conclusiones del dominio público proceden de respuestas desplegadas independientes. El SHA servido por Vercel quedó sin confirmar.
- Se probaron 16 rutas mediante GET, se inspeccionaron HTML, metadatos, encabezados y feeds, y se abrió Series en navegador. Con una ventana configurada a 390 × 844, su contenido tuvo 375 px de ancho útil y 375 px de ancho desplazable. El navegador tuvo un tiempo de espera al continuar hacia Disciplinas, cuyo GET independiente sí respondió. Esa comprobación móvil cubre Series y su primer estado.
- Pasaron ESLint, generación y comprobación de tipos, compilación de producción y **66 de 66 pruebas en 19 archivos**, con PostgreSQL 17 aislado. La base de producción quedó intacta. El análisis del lockfile informó cero hallazgos para dependencias de producción y cuatro de desarrollo. Son resultados puntuales de esas herramientas.
- Quedaron pendientes un recorrido actual con cuenta de lector y propietario, operaciones reales de publicación y recuperación, WCAG con teclado y lector de pantalla en toda la aplicación, Core Web Vitals de campo, Search Console y los paneles privados de los proveedores. Esta es una revisión técnica defensiva. La conformidad legal requiere una evaluación aparte.
- **P1** requiere atención antes de ampliar tráfico, cuentas o el volumen editorial. **P2** se planifica con el siguiente incremento. **P3** es mantenimiento. Los datos observados no justifican declarar un P0 de caída general, pérdida confirmada o exposición confirmada de datos privados.

## Evidencia en producción

| Comprobación | Resultado observado |
| --- | --- |
| `/`, `/es`, `/en` | HTTP 200. Raíz y español comparten contenido y canonical a `/es`. La portada inglesa tiene canonical a `/en` y declara `lang="es"`. Ambas portadas publican alternates ES, EN y `x-default`. La raíz del host de Vercel responde 200 y señala la portada del subdominio como canonical. |
| Archivo, artículo, Disciplinas, Series, Comunidad | HTTP 200 en las muestras. El artículo español tuvo canonical propio. Series mostraba «Las primeras series están en preparación». |
| `/es/mi-espacio/biblioteca` sin sesión | Redirigió a entrada con el destino original. La respuesta final fue 200. |
| Studio sin sesión | `/admin` devuelve HTTP 200 en el documento inicial con metadatos `noindex`. `/api/studio` devuelve 401. El control de propietario también se evaluó mediante código y pruebas de API. |
| Descubrimiento | `/robots.txt` respondió 404. `/sitemap.xml` devolvió 15 URLs. RSS ES devolvió 1 entrada y RSS EN devolvió 0. |
| `/api/health` | HTTP 200 con `ready: false`, `databaseReady: true` y estado degradado asociado a configuración incompleta de Brevo. |
| Encabezados y autenticación | HSTS presente. En la muestra de portada y Studio no se emitieron CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy ni Permissions-Policy. El HTML carga Clerk de desarrollo. |
| Auditoría anterior | Frente al informe del 28 de noviembre, ya hay una edición española pública y consumible por RSS. Siguen abiertas Series, Clerk de producción y la verificación completa del recorrido con sesión. |

Fuentes de la muestra. [Portada ES](https://journal.villamoros.tech/es) · [Portada EN](https://journal.villamoros.tech/en) · [Artículo publicado](https://journal.villamoros.tech/es/articulos/saber-programar-no-te-convierte-necesariamente-en-un-ingeniero-de-software) · [Series](https://journal.villamoros.tech/es/series) · [Sitemap](https://journal.villamoros.tech/sitemap.xml) · [RSS español](https://journal.villamoros.tech/es/rss.xml) · [RSS inglés](https://journal.villamoros.tech/en/rss.xml) · [Informe anterior](auditoria-journal-publico.md).

## 1. Arquitectura de software

**Capacidades comprobadas.** Hay límites entre módulos de identidad, editorial, Studio, privacidad, comunidad y lector. Los proveedores se invocan desde servidor. Las migraciones numeradas y las transacciones protegen cambios locales y la publicación distingue borrador de edición pública.

| ID | Prioridad | Evidencia y riesgo | Criterio de cierre |
| --- | --- | --- | --- |
| AR-01 | P1 | Importar Markdown puede ejecutar varias mutaciones de Hygraph y tiene compensación. Un agotamiento de tiempo deja incertidumbre sobre qué confirmó el proveedor. Studio puede mantener un bloqueo transaccional en PostgreSQL durante llamadas externas. `src/modules/studio/repository.ts:91`, `src/app/api/studio/route.ts:49`. | Registrar operaciones largas con ID y revisión. Verificar reintento, corte entre lotes, respuesta perdida tras mutación y reconciliación sin duplicados ni sustituciones silenciosas. |
| AR-02 | P1 | El listado de artículos usa descubrimiento de esquema. El catálogo consulta Disciplinas y Series juntas, con locales fijos `es_CO` y `en`. Un error de cualquiera devuelve `null` para ambas. `article-service.ts`, `editorial-catalog.ts:14`. | Validar contrato Hygraph en Preview con ambos idiomas. Probar fallos independientes y diferenciar vacío, esquema incompatible y proveedor degradado. |
| AR-03 | P2 | El cliente Hygraph usa `no-store` por defecto. El webhook de Hygraph registra eventos y Studio invalida rutas con su propio mecanismo. Falta un contrato comprobado de frescura entre ediciones publicadas externamente, portada, archivo, artículo, sitemap y RSS. `src/shared/graphql/hygraph.ts:42`, `src/app/api/webhooks/hygraph/route.ts`, `operations-actions.ts:51`. | Presupuestar latencia y frescura. Medir caché con sesión y sin sesión. Publicar y retirar desde Studio y desde Hygraph, y comprobar convergencia de superficies y comportamiento durante una caída. |
| AR-04 | P2 | `requireOwner` valida un solo ID de Clerk. Cubre al propietario individual, mientras los diseños prevén editor y colaborador. La protección por página y acción requiere revisar cada nueva ruta. `src/modules/identity/auth/owner.ts:16`, `src/app/admin`. | Si se incorpora equipo, documentar permisos y comprobar denegaciones por defecto en UI, API y acciones de servidor. Probar visitante, lector, editor y propietario, incluido acceso directo. |
| AR-05 | P2 | El catálogo pide hasta 50 disciplinas y 50 series. El calendario usa un límite de 100 ediciones publicadas en el rango. Varias consultas usan paginación por desplazamiento. `editorial-catalog.ts`, `repository.ts:152`. | Documentar los límites y revisar índices y planes con volumen representativo. Probar rangos densos y que ninguna colección se trunque silenciosamente. |
| AR-06 | P2 | Las URLs públicas y referencias de comentarios incluyen slugs. No encontré un registro de slugs históricos o redirecciones editoriales. Renombrar una edición puede romper enlaces, referencias y marcadores dependientes de URL. `article-contract.ts`, `db/migrations/001_operational.sql`. | Definir permanencia de IDs y política de redirecciones. Cambiar un slug en Preview con guardados, comentarios y traducción existentes y verificar el recorrido completo. |

## 2. Ingeniería de software

**Capacidades comprobadas.** Tipos y validación de entradas, migraciones SQL, pruebas unitarias y de integración, CI sobre PostgreSQL y pruebas de autorización de Studio. El editor tiene guardado, recuperación local y operaciones por sección en el código.

| ID | Prioridad | Evidencia y riesgo | Criterio de cierre |
| --- | --- | --- | --- |
| IN-01 | P1 | CI cubre lint, tipos, Vitest, build y secretos. No encontré una suite de navegador en CI que recorra publicación o lectura con proveedores. `.github/workflows/ci.yml`. | En Preview, crear borrador, importar Markdown con dos bloques de código, crear y eliminar secciones, guardar, recargar, publicar, retirar y comprobar el resultado público. Probar dos sesiones y persistir trazas de los fallos. |
| IN-02 | P1 | La ruta de escritura maneja revisión y el editor guarda una copia en `sessionStorage`. La recuperación depende de la sesión de esa pestaña. Queda por comprobar la experiencia con pérdida de red y un cambio desde Hygraph. `studio-editor.tsx:273–409`. | Probar doble pestaña, edición simultánea, pérdida de red y recarga con cambios. El usuario distingue «guardado», «guardando», «sin persistir» y «conflicto», y dispone de una copia exportable o recuperable. |
| IN-03 | P2 | `studio-editor.tsx` concentra edición, reconciliación, acciones de publicación y UI. `globals.css` concentra estilos públicos y de cuenta. El radio de una regresión supera el de un solo componente. | Extraer lógica de persistencia y estado sólo al tocar el flujo correspondiente. Acompañarla de pruebas centradas en transición, error y recuperación. |
| IN-04 | P2 | Markdown, bloques Hygraph y Tiptap se convierten entre sí. La compatibilidad depende de los bloques y campos que admite el esquema desplegado. `markdown-import.ts`, `rich-text.ts`, `repository.ts`. | Definir contrato de formatos y mantener muestras para tablas, enlaces, imágenes, listas, citas y varios bloques de código, con comparación de importación y render final. Mostrar advertencias de pérdidas o formatos desconocidos. |
| IN-05 | P2 | La biblioteca editorial consulta datos. Calendario guarda planes internos y Newsletter guarda borradores por idioma. La programación de publicación, el envío de newsletters y la edición del orden de la serie quedan pendientes según README y rutas de Studio. | Mostrar alcance y estados reales en cada pantalla. Para incorporar automatización, exigir zona horaria, actor, reintentos, vista previa, historial y pruebas aisladas. |
| IN-06 | P2 | La sincronización del lector tiene revisiones y migración de datos locales. El flujo público actual con sesión y reinicio aún requiere verificación. `src/modules/reader/use-reader-state.ts`, `src/modules/reader/postgres.ts`. | Guardar y abrir un artículo desde otra sesión. Probar actualización simultánea, reautorización, error de conexión, reintento y aislamiento entre dos cuentas. |
| IN-07 | P3 | El README conserva lenguaje de incrementos iniciales y el repositorio documenta migración desde SQLite y Supabase histórico. | Mantener instrucciones por ambiente, flujo editorial vigente y un archivo de legado con criterios de retiro. |

## 3. SEO

| ID | Prioridad | Evidencia y riesgo | Criterio de cierre |
| --- | --- | --- | --- |
| SE-01 | P1 | Las rutas inglesas inspeccionadas entregan `<html lang="es">`. El layout raíz lo fija. Las portadas sí publican alternates recíprocas. La única edición pública muestreada carece de una contraparte verificada. | HTML inicial por idioma y enlaces alternos recíprocos entre equivalentes publicados. Probar con cliente normal y extractor SEO. Validar una edición sin traducción y otra con traducción. [Versiones localizadas de Google](https://developers.google.com/search/docs/specialty/international/localized-versions) |
| SE-02 | P1 | Archivo, Disciplinas y Series no mostraron canonical en la muestra. La raíz y la raíz del host Vercel responden 200 con canonical a la portada española del subdominio. Falta comprobar la política de filtros, paginación y coherencia de ambos hosts en rutas internas. | Definir canonical por plantilla, comportamiento de filtros y paginación, ruta raíz preferida y dominio único. Validar coherencia entre canonical, enlaces internos y sitemap. |
| SE-03 | P2 | No se detectó JSON-LD ni `og:image` en el artículo publicado inspeccionado. La plantilla tiene metadatos básicos y el árbol local incorpora nuevas reglas para imágenes. | Emitir `BlogPosting` con titular, autor, fechas reales e imagen de la edición. Verificar Open Graph y tarjetas sociales desde la URL pública. [Datos estructurados de artículos](https://developers.google.com/search/docs/appearance/structured-data/article) |
| SE-04 | P2 | `robots.txt` responde 404. El sitemap está accesible y pagina artículos. Ante un fallo de Hygraph, `articleUrls` puede devolver un inventario vacío o parcial con respuesta normal. `src/app/sitemap.ts`. | Declarar el sitemap y la política de rastreo. Mantener el último inventario correcto o señalar la degradación. Confirmar que se excluyan las ediciones `noIndex` y vistas privadas. [Guía de robots.txt](https://developers.google.com/search/docs/crawling-indexing/robots/intro) |
| SE-05 | P2 | Los RSS son accesibles por URL. En las portadas muestreadas no apareció autodetección RSS por `link rel="alternate"`. EN entrega un canal vacío. | Enlazar el feed en la interfaz y en el HTML, validar el XML y su actualización. Cuando exista una edición EN, comprobar fecha, URL, GUID y contenido del ítem. [RSS 2.0](https://www.rssboard.org/rss-specification) |
| SE-06 | P2 | La muestra acredita HTML, sitemap y respuestas HTTP. La indexación efectiva, cobertura, tráfico orgánico y rendimiento de campo siguen sin medición en esta auditoría. | Verificar el subdominio en Search Console y revisar exclusiones e inspecciones de las rutas principales. Medir LCP, INP y CLS en móvil con volumen suficiente, y usar laboratorio como diagnóstico inicial. [Core Web Vitals](https://web.dev/articles/vitals) |
| SE-07 | P2 | El catálogo de Series no ofrece URL pública individual por colección en el inventario de rutas. RSS, sitemap y enlaces del artículo pierden un destino natural para agrupar capítulos. | Publicar una URL estable por serie con metadatos propios, capítulos enlazados en orden y actualización de sitemap. |

## 4. Diseño UX/UI

**Capacidades comprobadas.** Identidad editorial consistente en las plantillas, lectura abierta, navegación por disciplinas y estados vacíos. El código del carrusel contempla pausa y reducción de movimiento. Studio tiene un enlace para saltar al contenido. La UI pública de Series mostró su estado vacío y atajos al archivo y Disciplinas.

| ID | Prioridad | Evidencia y riesgo | Criterio de cierre |
| --- | --- | --- | --- |
| UX-01 | P1 | Series muestra un estado vacío sin desborde en la muestra móvil, y no tiene un recorrido real por capítulos. EN tiene interfaz navegable y RSS vacío. Cambiar de idioma puede llevar de una edición a otro contexto si no existe traducción. | Publicar una serie de prueba en Preview y recorrer entrada, capítulo, siguiente lectura y regreso. Si falta traducción, explicarlo en el punto de decisión y conservar la orientación del lector. |
| UX-02 | P1 | Studio permite distintos pasos de edición y recuperación. La usabilidad real del flujo desde archivo MD hasta publicación queda sin verificación reciente con propietario. `studio-editor.tsx`, `src/app/admin/editorial`. | Prueba moderada de cinco tareas editoriales. Importar, localizar sección, borrar y deshacer o recuperar, comprobar vista previa y publicar. Registrar errores recuperados y bloqueos. |
| UX-03 | P2 | El aviso de cookies aparece como región flotante con dos decisiones. No se midieron obstrucción de foco, contraste, reflujo ni densidad de controles en el conjunto de páginas. | Probar a 320, 390, 768 y 1280 px, zoom 200 % y 400 %, teclado y lector de pantalla. Cubrir menú móvil, aviso, tema, búsqueda, editor y tocado de objetivos. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) |
| UX-04 | P2 | El idioma del documento EN afecta pronunciación. La navegación móvil usa menús plegables y la muestra ES expone un nombre accesible de marca en inglés. No aparece un enlace público común de salto en las superficies revisadas. | Alinear idioma y nombres accesibles, incorporar salto al contenido, probar foco de apertura, cierre, retorno y orden. Revisar WCAG 2.4.1, 2.4.3, 2.4.11 y 3.1.1. [Entender WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/) |
| UX-05 | P2 | El tema inicial se calcula desde preferencia del sistema y la preferencia del lector se aplica después según consentimiento y estado. La muestra no midió un posible cambio visible en la primera pintura. `src/app/layout.tsx`, `theme-provider.tsx`. | Verificar persistencia entre portada, artículo, Mi espacio y Studio con tema del sistema opuesto. Medir el primer render y comprobar contraste de estados y enlaces en ambos temas. |
| UX-06 | P2 | El problema de reutilizar ilustraciones ya tiene cambios locales de portada por disciplina y preferencia por asset de la edición. Varias imágenes de CMS se sirven como `unoptimized`. El estado local no acredita el despliegue ni la carga visual de cada plantilla. | Publicar varias portadas diferenciadas en Preview, revisar coherencia en portada, archivo, detalle, biblioteca y Studio, y verificar contraste del texto sobre imágenes, alt de imágenes informativas y tamaños servidos. |
| UX-07 | P2 | Mi espacio distingue sesión y autorización y ofrece biblioteca, progreso, comentarios y preferencias. El recorrido registrado de este corte quedó pendiente. | Probar primer ingreso, volver al destino, guardar, reanudar, actividad vacía, datos indisponibles, rechazo de almacenamiento funcional y acceso de una cuenta sin permisos de Studio. |

## 5. Seguridad y DevOps

**Capacidades comprobadas.** HSTS, controles de propietario en servidor, validación de origen en mutaciones revisadas, límites de cuerpo en APIs compartidas, límite de escritura por cuenta en Comunidad, firma de webhook, deduplicación de eventos, consultas parametrizadas y secret scanning previsto en CI.

| ID | Prioridad | Evidencia y riesgo | Criterio de cierre |
| --- | --- | --- | --- |
| SD-01 | P1 | El dominio público usa una instancia de desarrollo de Clerk. Cambiar de instancia puede cambiar IDs de cuentas y el acceso del propietario, además de afectar sincronización y consentimientos ligados a esos IDs. | Configurar instancia de producción, retornos y webhooks, y acordar migración o mapeo antes del corte. Probar que lector y propietario conservan acceso y asociación de estado esperada. [Despliegue de Clerk](https://clerk.com/docs/guides/development/deployment/production) |
| SD-02 | P1 | La muestra no tiene CSP ni defensas explícitas de framing y MIME en los encabezados. La raíz tiene script inicial en línea y la aplicación integra Clerk, Hygraph y vídeos. `next.config.ts`, `src/app/layout.tsx`. | Medir primero CSP en modo de informe con rutas reales y definir política por origen. Confirmar después directivas de framing, nosniff, referrer y permisos, manteniendo funcionales autenticación, tema y vídeo autorizado. [Encabezados OWASP](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html) |
| SD-03 | P1 | Las migraciones se ejecutan explícitamente. El README describe ramas por entorno. La configuración real de ramas, protección de despliegues, backups, recuperación y rollback quedó sin verificar. | Probar migración y restauración en una rama desechable, con versiones vieja y nueva cuando aplique. Registrar responsables, objetivos de recuperación y evidencia de separación Production/Preview/Development. |
| SD-04 | P2 | Comunidad tiene limitación por cuenta. No identifiqué control equivalente en el repositorio para el tráfico anónimo a privacidad o lectura pública costosa. WAF y límites de proveedores quedan sin verificar. `community/repository.ts:114–120`, `src/app/api/privacy/route.ts`. | Inventariar controles efectivos por ruta y validar límites y capacidad en Preview. Preservar el acceso legítimo y observar tasas de rechazo. |
| SD-05 | P2 | El webhook de eliminación de Clerk borra el estado del lector y actualiza el perfil. Los registros de comunidad, auditoría y consentimiento requieren reglas operativas distintas. No encontré ejecución automatizada de retención para todas esas clases. `profile-repository.ts:24`, `db/migrations`. | Documentar retención, minimización, respuesta a solicitudes y trazabilidad por tipo de dato. Probar el proceso y sus excepciones con datos ficticios. |
| SD-06 | P2 | El reporte de npm mostró un hallazgo moderado, uno alto y dos críticos en el árbol de desarrollo, asociados con `@vitest/mocker`, `vite`, `tinypool` y `vitest`. El árbol de producción reportó cero en el mismo corte. | Actualizar dependencias compatibles, repetir pruebas y añadir actualizaciones periódicas y revisión del lockfile en CI. |
| SD-07 | P2 | Los permisos de Hygraph, secretos de webhooks y configuración de red de los proveedores son externos. La separación propuesta por variables de entorno es visible en código, con credencial de Studio disponible para previsualización si falta la específica. `src/shared/graphql/hygraph.ts`, `article-service.ts`. | Verificar ámbitos mínimos y rotación, independencia de Preview y producción, y permisos publicados/draft/escritura con cuentas de prueba. Documentar quién puede revocar cada credencial. |

## 6. Monitoreo

| ID | Prioridad | Evidencia y riesgo | Criterio de cierre |
| --- | --- | --- | --- |
| MO-01 | P1 | Health siempre devuelve 200. En producción informó degradación por Brevo con PostgreSQL listo. La prueba de base comprueba tres tablas y el resto de proveedores se evalúa por presencia de configuración. `src/app/api/health/route.ts:8–42`. | Separar liveness, readiness crítico y diagnóstico protegido. Los fallos críticos reciben señal interpretable por el monitor. Un fallo de Newsletter debe mostrarse como degradación de esa capacidad. |
| MO-02 | P1 | Hay logs JSON e IDs de solicitud en rutas revisadas. No encontré en el repositorio trazas de extremo a extremo, alertas ni sintéticos versionados. Los tableros privados quedaron fuera de la muestra. | Sintéticos para portada, artículo conocido, sitemap y readiness. Alertar por fallos sostenidos y comprobar que el aviso llega con enlace a la guía operativa y contexto de diagnóstico. |
| MO-03 | P2 | La analítica de Studio agrega cuentas, ediciones y actividad comunitaria. La pantalla indica que tráfico, lecturas, países y dispositivos requieren una fuente adicional. `src/app/admin/analitica/page.tsx`. | Separar indicadores operativos de métricas de audiencia. Si se incorpora analítica de audiencia, definir consentimiento y minimizar datos antes de habilitarla. |
| MO-04 | P2 | Errores del catálogo pueden acabar en un valor nulo y un proveedor lento puede afectar varias superficies. Los logs de rutas tienen correlación limitada entre UI, Hygraph y Neon. `editorial-catalog.ts`, `src/shared/observability/logger.ts`. | Medir duración, tasa de error, timeouts, conflictos de guardado, fallos de webhook y tiempo hasta publicación visible. Propagar identificador sin registrar tokens, cuerpos de borradores ni datos de lectores. |
| MO-05 | P2 | Sin historial de latencia, volumen y disponibilidad en la muestra. | Definir una línea base de 30 días por ruta crítica. Revisar disponibilidad, p95, fallos de dependencias y antigüedad del contenido. Ejecutar un simulacro de dependencia caída y medir detección y recuperación. |

## 7. Estándar de un blog técnico

La evaluación usa capacidades editoriales, criterios de accesibilidad, descubrimiento y operación. WCAG, RSS y los criterios de búsqueda cubren partes distintas de la experiencia.

| Criterio | Estado en este corte | Qué falta |
| --- | --- | --- |
| Lectura pública con dirección propia | Cumple en la muestra ES | Verificar continuidad al cambiar slugs y al retirar artículos. |
| Autoría, fecha, archivo y clasificación | Cumple en lo básico | Completar perfil editorial del autor y actualizar fechas editoriales cuando proceda. |
| Lectura técnica | Parcial | Verificar publicación real de un artículo con múltiples bloques de código, tabla, pie de imagen, referencias y navegación por teclado. |
| Canales de seguimiento | Parcial | RSS ES operativo, EN vacío y autodetección ausente en la muestra. Newsletter aún sin envío integral comprobado. |
| Idiomas | Parcial | Interfaz ES/EN y alternates de portada. Faltan muestra editorial en inglés, `lang` correcto y alternates verificadas para un par de artículos. |
| Series y aprendizaje secuencial | Pendiente | Publicar una colección y disponer de portada, capítulos y continuación real. |
| Compartir y encontrar contenido | Parcial | Canonical de portada y artículo observado, sitemap activo. Faltan metadatos sociales visuales y comprobación en Search Console. |
| Identidad y confianza | Parcial | Footer con origen del portafolio, contacto y páginas legales. Quedan verificación privada del registro y procedimiento operativo de privacidad. |
| Accesibilidad y rendimiento | Pendiente de verificación amplia | Hay medidas puntuales. El nivel WCAG AA y los Core Web Vitals siguen sin medición integral. |
| Continuidad editorial | Parcial | Existe Studio y pasan pruebas automatizadas. Faltan aceptación con proveedor, restauración ensayada y rutina editorial de publicación. |

**Veredicto.** Cumple la base de un blog técnico de portafolio en español. Para considerarlo una plataforma editorial madura faltan publicación bilingüe, series navegables, descubrimiento y distribución completos, accesibilidad medida y operación recuperable.

## Orden de trabajo

| Tramo | Trabajo | Puerta de salida |
| --- | --- | --- |
| 1 · Producción e identidad | SD-01, SD-03, MO-01 y MO-02. Gestionar el cambio de identidad con un mapa de cuentas y responsables. | Acceso de lector y propietario validado, migración y restauración ensayadas, y alerta disparada en Preview ante un fallo simulado. |
| 2 · Fiabilidad editorial | AR-01, AR-02, IN-01 e IN-02. Usar un artículo representativo con dos bloques de código y una traducción. | CREAR → importar → editar → recargar → publicar → comprobar archivo, RSS, sitemap y detalle → retirar. La prueba también cubre pérdida de conexión y concurrencia. |
| 3 · Encontrar y leer | SE-01 a SE-05, UX-03 a UX-06 y SD-02. Trabajar por plantilla compartida para evitar duplicación ES/EN. | Metadatos comprobados contra HTML servido, navegación con teclado en rutas críticas y resultados de laboratorio con línea base. |
| 4 · Ampliar catálogo y operación | AR-03 a AR-06, UX-01 y UX-07, SE-06 y SE-07, controles restantes y observabilidad. Capítulos y contenido recurrente antes de ampliar automatizaciones. | Primera serie completa, primera edición inglesa, par de traducciones cruzadas y pruebas con lectores independientes. |

La auditoría incorpora evidencia del sitio y documentación de referencia. El cambio de este corte es este informe. Las comprobaciones con sesión y las mediciones privadas siguen como condiciones de cierre de los hallazgos correspondientes.
