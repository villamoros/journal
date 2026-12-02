# Sprint 1 · Identidad y disponibilidad

30 de noviembre de 2026 · [Plan Scrum](plan-scrum-deuda-tecnica.md).

## Inventario verificado

| Componente | Evidencia | Pendiente antes del ensayo remoto |
| --- | --- | --- |
| Vercel | El proyecto `journal` sirve el subdominio desde `main` en `2e270fa`. Vercel Authentication cubre los despliegues fuera de dominios personalizados. | Desplegar una rama de ensayo después de verificar el aislamiento de sus conexiones. |
| Clerk | Las mismas entradas de configuración de claves, propietario y firma están asignadas a Production y Preview. La instancia de desarrollo accesible con la configuración local contiene tres cuentas y el propietario configurado existe. | Verificar o asignar una instancia de ensayo y cuentas ficticias de propietario y lector. |
| Neon | Vercel vincula `journal-db` al proyecto `journal` y ambas URLs de PostgreSQL proceden de ese recurso. La conexión declara Preview y Production, sin acciones de despliegue en los metadatos consultados. | Verificar el endpoint efectivo. Para el ensayo usar una rama desechable con sólo el esquema y registros ficticios. |
| Hygraph y Brevo | Vercel muestra configuración para ambos ambientes. La prueba local del sitio puede consultar contenido publicado. | Para pruebas remotas de escritura usar un entorno editorial aislado. El monitor sólo necesita rutas públicas. |

La revisión de Vercel usó exclusivamente metadatos de alcance y de despliegue. [Proyecto Journal en Vercel](https://vercel.com/arkanium/journal)

## Señales y diagnóstico

| Ruta | Respuesta | Uso |
| --- | --- | --- |
| `GET /api/health/live` | HTTP 200 con `status: "ok"` si el proceso atiende la petición | Comprobar el proceso de aplicación. |
| `GET /api/health` | HTTP 200 con `ready: true`. Puede informar `degraded` si falta la credencial de Newsletter. HTTP 503 con `ready: false` ante un fallo crítico. | Comprobar tablas operativas en PostgreSQL, una lectura de ediciones publicadas en Hygraph y presencia del par de claves de Clerk. |
| `GET /api/health/diagnostics` | HTTP 401 sin sesión, 403 para lector y resultado detallado para el propietario | Consultar el resultado de las pruebas y los nombres de variables faltantes. |

Readiness comprueba configuración de Clerk y Brevo. Liveness y readiness se atienden sin pasar por el proxy de Clerk. El diagnóstico conserva el control de propietario. El acceso real de Clerk se valida con una sesión. La disponibilidad efectiva de Brevo se comprueba en su módulo de Studio. La ausencia de un secreto de webhook de Brevo se puede ver en diagnóstico y es independiente de la consulta de campañas.

## Ensayo de recuperación Neon

1. Confirmar proyecto, rama, endpoint y rol en el panel. Crear o elegir una rama de prueba con datos ficticios. Mantener una conexión directa de esa rama para la migración.
2. Aplicar `npm run db:migrate` con la URL directa de esa rama. Generar un respaldo de prueba. Restaurarlo en un destino diferente y repetir las migraciones para comprobar que se reconocen los checksums ya aplicados.
3. Comparar esquema, registros ficticios y lectura de la aplicación. Simular que el destino de ensayo queda inaccesible y comprobar cómo se recupera. Registrar los resultados y el tiempo de recuperación observado.

[Gestión de ramas en Neon](https://neon.com/docs/manage/branches)

## Ensayo de identidad y corte

1. Configurar en Preview una instancia Clerk de ensayo, su par de claves, su secreto de webhook y el ID de su propietario de prueba. Validar usuario anónimo, propietario y lector con cuentas distintas.
2. Probar retorno desde Mi espacio en ES/EN, cierre de sesión, lectura y escritura sobre la rama de ensayo, y acceso a Studio y diagnóstico. Confirmar 401 para visitante, 403 para lector y acceso para propietario en diagnóstico. Verificar que el webhook escribe el perfil en el destino previsto.
3. Inventariar antes del corte dónde vive cada asociación. Clerk conserva las identidades. PostgreSQL utiliza el ID de Clerk en `profiles`, `reader_state`, comprobantes de cuenta, autoría, reportes y moderación. `OWNER_CLERK_USER_ID` selecciona al propietario y los eventos de webhook conservan su historia. Preparar un mapa verificado de ID anterior → ID nuevo por identidad, con una comprobación de pares únicos y un procedimiento para los casos sin correspondencia.
4. En el ensayo, contar y comparar asociaciones antes y después. Documentar cómo se recrean integraciones, OAuth y webhooks, los cambios de DNS que hagan falta y la reversión de despliegue, claves y datos. La instancia de producción de Clerk comienza sin usuarios y necesita un plan de migración separado. [Despliegue de Clerk](https://clerk.com/docs/guides/development/deployment/production)

## Monitor y respuesta

- Cuando se desplieguen estos endpoints, configurar las variables de repositorio `JOURNAL_MONITOR_ORIGIN` y `JOURNAL_MONITOR_ARTICLE_PATH` con el dominio público y una ruta conocida. El flujo **Monitor del Journal** queda habilitado cuando ambas existen, y puede ejecutarse manualmente y cada 30 minutos desde la rama por defecto.
- El monitor comprueba portada, artículo, sitemap y readiness. Tras dos fallos consecutivos de una comprobación, el job falla con una anotación que enlaza a este procedimiento por nombre. La entrega de notificaciones fuera de Actions depende de la configuración del destinatario.
- Durante un fallo, comparar readiness y liveness. Revisar el request ID, el diagnóstico con sesión del propietario y los logs del mismo intervalo. Comprobar el último despliegue y las señales de Neon y Hygraph. Si sólo falla la portada, el artículo o el sitemap con readiness positivo, revisar la ruta y el contenido concreto.
- Para volver a verde, comprobar la ruta afectada y ejecutar otra vez el monitor. Registrar causa, duración, recuperación y decisión de rollback cuando aplique.

## Evidencia del ensayo local

- PostgreSQL 17 desechable. Se aplicaron las tres migraciones, se hizo un respaldo y se restauró en otra base. Se verificaron el registro de migraciones, la revisión de lectura, el perfil y el comprobante de privacidad ficticios. Reejecutar la migración sobre la restauración conservó los registros.
- La suite pasó 72 de 72 pruebas con PostgreSQL. Cubre liveness, degradación opcional, fallos críticos y denegación del diagnóstico a visitante y lector.
- Con el build de producción ejecutado localmente, datos restaurados y una lectura real de Hygraph, readiness devolvió 200 degradado con Newsletter sin configurar. Al parar PostgreSQL pasó a 503 mientras liveness siguió en 200. Tras reiniciarlo, readiness regresó a 200. El diagnóstico con Clerk real agotó el tiempo de espera en localhost y su matriz de acceso sigue pendiente en Preview.
- Se ejecutó el monitor contra un servidor de ensayo en la secuencia normal → 503 → recuperado. El intento con fallo generó la anotación esperada y código de salida 1. El envío mediante GitHub Actions queda pendiente de activar y comprobar contra el despliegue.
- El sprint sigue abierto para la restauración en Neon y el ensayo de sesión con dueño y lector en Vercel Preview. La migración de Clerk en producción requiere acordar el mapeo de las cuentas antes del corte.

## Ensayo remoto del 1 de diciembre de 2026

- Neon confirmó que `main` es la rama de producción y que `journal-sprint-1-qa` se creó copiando únicamente el esquema. La rama de prueba vence el 2 de diciembre a las 02:00, hora de Bogotá.
- Vercel guardó `DATABASE_URL` y `DATABASE_URL_UNPOOLED` exclusivamente para Preview en la rama Git `codex/sprint-1-operaciones`. El primer despliegue protegido devolvió 200 en liveness y readiness y 401 en diagnóstico sin sesión.
- El primer sitemap de Preview se servía vacío con HTTP 200. Se configuró el origen canónico de esa rama y el monitor ahora exige al menos una URL en el XML.
- El despliegue protegido `c2d303e` usa la aplicación de desarrollo independiente **Villamoros Journal Sprint 1 QA**. Las claves de esa aplicación y el propietario ficticio se configuraron sólo para la rama de ensayo. Se sustituyeron los tokens de escritura y previsualización editorial por valores inertes en ese entorno.
- El lector ficticio inició sesión con el código oficial de desarrollo, volvió a Biblioteca y guardó un artículo. El guardado volvió a aparecer tras navegar de nuevo a Biblioteca. El diagnóstico rechazó su sesión con `owner_required`.
- El propietario ficticio inició sesión, abrió el panel de Journal Studio y consultó el diagnóstico completo. `/api/account` indicó `studio: true` y el diagnóstico indicó que PostgreSQL y la lectura de Hygraph estaban listos.
- Neon deshabilitó la selección de `journal-sprint-1-qa` como origen de una nueva rama desde el formulario de restauración. Quedan pendientes el ensayo remoto de restauración lógica, la comprobación del webhook con Clerk QA y la activación del monitor programado en GitHub Actions.
