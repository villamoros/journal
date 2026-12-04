# Operación de Journal Studio

El propietario entra desde el menú de cuenta o desde `/admin`. El [README](../README.md) documenta los ambientes y el recorrido de publicación. Usa datos ficticios y una base aislada al ensayar escrituras, errores de proveedor o recuperaciones.

## Alcance operativo

| Módulo | Operaciones disponibles | Dónde se completa el trabajo |
| --- | --- | --- |
| Editorial | Crear, importar o escribir, guardar, previsualizar, publicar, retirar y eliminar una edición. | Hygraph conserva el borrador y la edición pública. PostgreSQL registra la revisión y protege los reintentos de importación. El historial de publicación se confirma en el catálogo público. |
| Biblioteca | Consultar la jerarquía publicada, seleccionar un capítulo y abrir sus artículos. Recupera todas las páginas del catálogo. | Crea y reordena series, volúmenes, partes y capítulos en Hygraph. |
| Calendario | Consultar publicaciones, borradores guardados, artículos programados y recordatorios. | Las fechas se muestran en Bogotá. La programación se crea, cambia o cancela desde Editorial. |
| Newsletter | Guardar borradores ES/EN y previsualizar su versión guardada. Consultar hasta diez campañas recientes de Brevo. | La vista previa muestra el borrador interno. Las pruebas de correo, los destinatarios, la programación y el envío se gestionan en Brevo. |

### Historias para una futura automatización

Estas historias quedan en el backlog. Requieren una decisión de alcance antes de activar escrituras programadas o externas.

- **Programar un envío.** El propietario autoriza una audiencia de Brevo, revisión, idioma y hora de Bogotá después de verificar el mensaje de prueba. Registra destino, actor, confirmación del proveedor e intentos. Los reintentos consultan el estado del envío previo antes de repetir. Ensayar con una lista aislada, sin contactos reales, y simular respuestas tardías y errores recuperables.
- **Modificar la jerarquía.** Definir edición concurrente y permisos por nivel, validar el nuevo orden y comprobar la propagación al catálogo público con una serie de ensayo. Es una acción editorial manual.

### Publicación programada

Studio guarda la revisión confirmada, el propietario y la hora prevista. El trabajador usa UTC, bloquea operaciones concurrentes por edición y procesa sólo los trabajos vencidos. Los fallos transitorios se reintentan hasta cinco intentos. Cuando cambia la revisión o la ruta, el calendario indica que hay que revisar la programación. Para activar el trabajador, configura la migración y los secretos indicados en el README. Verifica un caso en Preview con un borrador ficticio.

## Métricas y fuentes

| Indicador | Fuente y definición |
| --- | --- |
| Cuentas registradas | Clerk. Total actual del directorio de ese ambiente, incluida la cuenta de propietario. El filtro de Lectores cambia la tabla de resultados. |
| Actividad reciente de cuentas | Clerk. Última actividad informada por el proveedor en 30 días. |
| Ediciones publicadas | Hygraph. Conteo de `ArticleEdition` en `PUBLISHED`. ES y EN se cuentan como ediciones individuales. El calendario agrupa por día de publicación en Bogotá. |
| Ediciones de trabajo | Hygraph. Conteo de `ArticleEdition` en `DRAFT`. Una edición publicada también puede tener representación en `DRAFT`, según el modelo de etapas. |
| Reportes abiertos | PostgreSQL. Reportes sin fecha de resolución sobre entradas disponibles para moderación. |
| Aportes visibles por día | PostgreSQL. Comentarios, respuestas y conversaciones por fecha de creación en Bogotá. Incluye sólo entradas visibles al consultar y respuestas cuyo hilo sigue visible. Intervalos de 7, 30 o 90 días, incluido el día actual. |
| Recordatorios | PostgreSQL. Planes internos con fecha dentro del mes seleccionado. |
| Entregas de una campaña | Brevo. `statistics.globalStats.delivered`, si el proveedor lo devuelve en la consulta de campañas. [API de campañas](https://developers.brevo.com/reference/get-email-campaigns) |

Una métrica en cero refleja una consulta válida. Ante credenciales ausentes o errores de proveedor, Studio indica que el dato no está disponible. Para ver el estado por servicio, usa **Configuración → Integraciones** y `/api/health/diagnostics` con la sesión de propietario.

### Medición de audiencia

Lecturas, tráfico, navegadores, dispositivos y ubicación siguen como medición pendiente. Antes de incorporarla, definir el propósito y quién lo necesita. Aprobar el mínimo de eventos y propiedades, la base de tratamiento y la elección aplicable. Revisar proveedor, destinos, acceso, plazo y supresión con el responsable. Probar el rechazo y la revocación en Preview. La autorización de cuenta y la elección actual de almacenamiento funcional cubren los usos comunicados en el Journal.

## Legado y retiro

- Los SQL de `supabase/migrations/` son el archivo histórico del primer diseño. El despliegue vigente aplica los SQL de `db/migrations/` en PostgreSQL y Neon. Conserva el archivo histórico mientras haya instalaciones que deban reconciliarse o una ventana de recuperación abierta.
- SQLite se archivó en `.journal-data/community.sqlite` y `.journal-data/studio.sqlite`, cuando esos archivos existen. `scripts/import-sqlite.mjs` y `npm run db:import-sqlite` permiten inventariar. `JOURNAL_COMMUNITY_DB_PATH` y `JOURNAL_STUDIO_DB_PATH` sólo sirven para ubicar esos archivos. Antes de migrar, detener escrituras en el origen y guardar una copia. Validar primero en una rama aislada. `--apply` persiste con registro por origen.
- Retirar el importador y las copias operativas sólo después de comparar conteos y muestras de ambos orígenes, verificar restauración, confirmar que los entornos apuntan a PostgreSQL y documentar el fin de la ventana de recuperación. El almacenamiento histórico sigue sujeto al [procedimiento de privacidad](privacidad-y-permisos.md).

## Rendimiento de lectura pública

El contenido público de Hygraph reutiliza la caché durante 60 segundos. Las publicaciones y los webhooks invalidan sus entradas. Los borradores y la comprobación de publicación consultan Hygraph directamente. El artículo carga la discusión al acercarse a ella. Los fondos pequeños usan miniaturas WebP.

En una compilación local de producción con Hygraph configurado, se midió la mediana del tiempo hasta el primer byte de tres solicitudes consecutivas después de la primera visita. Las rutas respondieron 200.

| Ruta | Antes | Después |
| --- | ---: | ---: |
| Portada ES | 98 ms | 39 ms |
| Archivo ES | 100 ms | 30 ms |
| Artículo ES | 148 ms | 36 ms |

Las tres ilustraciones editoriales principales pasaron de 9,71 MB en PNG a 0,76 MB en WebP de origen. La optimización responsiva de Next permanece activa. La muestra local mide respuesta del servidor. La experiencia de red y los Core Web Vitals quedan por medir tras desplegar.
