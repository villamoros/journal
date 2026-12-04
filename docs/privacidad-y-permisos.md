# Privacidad y permisos del Journal

Juan Carlos Villamoros González es el responsable del tratamiento. El canal de consultas, reclamos y solicitudes de supresión es `legal@villamoros.tech`. El propietario de Studio consulta los comprobantes y verifica la ejecución. Las solicitudes y la correspondencia se registran en el buzón restringido.

## Solicitudes de titulares

1. Acusar recibo con una referencia. Registrar la fecha, categoría y respuesta. Verificar al titular o a su representante antes de compartir datos o instruir una supresión. Empezar por el correo asociado a la cuenta y pedir únicamente la información adicional necesaria si hay dudas.
2. Resolver las consultas dentro de 10 días hábiles desde el recibo. Si hace falta una prórroga, avisar antes del vencimiento con el motivo y la fecha de respuesta, hasta 5 días hábiles adicionales. Si un reclamo está incompleto, solicitar subsanación dentro de 5 días. Al quedar completo, marcar «reclamo en trámite» y su motivo en el registro restringido dentro de 2 días hábiles. Resolver en 15 días hábiles contados desde el día siguiente al recibo del reclamo completo. Si hace falta una prórroga, avisar antes del vencimiento y fijar una fecha dentro de los 8 días hábiles adicionales. [Ley 1581 de 2012, artículos 14 y 15](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981)
3. Para una supresión de cuenta procedente, revisar antes los datos de terceros en hilos, las obligaciones de conservación y los sistemas externos que correspondan. Si existe un deber de preservar información, aislar únicamente la evidencia necesaria, con motivo, acceso restringido y fecha de revisión. Después de verificar la identidad y el alcance, la eliminación de la cuenta en Clerk inicia la supresión en el Journal.
4. Verificar el evento `user.deleted` en Clerk y su referencia en **Studio → Registro de privacidad → Supresiones recientes**. El webhook confirma la operación después de que PostgreSQL aplica todos los cambios. Si falla, revisar el identificador de solicitud y reintentar la entrega. Vincular la referencia del evento al expediente restringido y responder al titular con el alcance y las excepciones aplicadas. Si la persona también se suscribió a la newsletter o usó el buzón legal, comprobar esos sistemas según el alcance de la solicitud.

## Inventario y revisión de la conservación

Los plazos siguientes son criterios operativos propuestos para aprobación del responsable. Los plazos de respuesta del apartado anterior provienen de la ley. La revisión de vencimientos y excepciones es manual.

| Datos y sistema | Plazo o criterio | Acción y excepción |
| --- | --- | --- |
| Identidad, sesiones y cuenta en Clerk | Mientras la cuenta esté activa o hasta una supresión procedente | Gestionar la baja en Clerk. Verificar con el proveedor la vigencia de los datos residuales y respaldos. |
| Perfil, marcadores, progreso y preferencias en PostgreSQL | Mientras la cuenta esté activa | El evento borra el estado de lectura y elimina nombre y avatar del perfil. Conserva el identificador técnico y la marca de baja para impedir que reintentos o eventos antiguos reactiven la cuenta. Revisar anualmente la necesidad de esa marca. |
| Publicaciones, comentarios, reportes y auditoría de comunidad | Por la finalidad comunitaria o mientras requiera medida de moderación. Revisar reportes cerrados y auditoría al año. | Retirar el texto, nombre y etiquetas de los aportes de la cuenta eliminada. Conservar la referencia técnica para la integridad de hilos. Borrar sus reportes y desvincular sus acciones de moderación. Revisar por separado las menciones, denuncias y contenido de terceros. |
| Decisiones de cookies y autorizaciones de cuenta | Preferencia de cookies por 180 días. Una autorización pendiente puede reclamarse durante 45 minutos. Revisar al año los comprobantes históricos y los desvinculados. | Retirar el vínculo con la cuenta al suprimirla. Mantener la elección activa del navegador y los metadatos mínimos del comprobante según su finalidad. Conservar más tiempo sólo con fundamento registrado. |
| Eventos de Clerk y registro de supresión | Revisar al año | Conservar referencia, fecha y cantidades procesadas para verificar la operación. Desvincular identificadores de usuario de los metadatos del webhook. |
| Newsletter, correo legal, registros operativos y respaldos | Según suscripción, expediente, finalidad de seguridad y ventanas configuradas por proveedor | Tramitar estos sistemas según la solicitud. Verificar los períodos efectivos de Brevo, Vercel y Neon. Tras una restauración, reconciliar supresiones antes de devolver acceso público. |

Las cuentas eliminadas antes de este cambio requieren revisión individual. El flujo se ensayó con dos cuentas ficticias en PostgreSQL aislado.

## Matriz de permisos

| Superficie | Visitante | Lector | Propietario |
| --- | --- | --- | --- |
| Contenido público y preferencias de cookies | Sí | Sí | Sí |
| Mi espacio y API del lector | Inicio de sesión requerido | Sólo su cuenta con autorización vigente | Sólo su propia cuenta con autorización vigente |
| Comunidad privada y participación | Inicio de sesión requerido | Sólo posts y acciones permitidos para su cuenta. Requiere autorización. | Participación y moderación autorizadas por el servidor |
| Páginas de Studio, borradores y registro de privacidad | 404 | 404 | Sí |
| API de Studio | 401 | 403 | Sí. Las escrituras exigen origen válido. |
| Acciones de servidor de Studio | Rechazadas | Rechazadas | Sí |

Studio identifica al propietario con `OWNER_CLERK_USER_ID` en el servidor. Los roles de editor y colaborador quedan fuera de este incremento. Su incorporación requiere definir permisos por operación y por recurso frente a un flujo real de trabajo en equipo.
