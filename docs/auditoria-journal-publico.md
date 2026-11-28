# Auditoría del sitio público de Villamoros Journal

28 de noviembre de 2026 · Alcance: visitante, lector registrado y obligaciones de privacidad del blog.

## Verificación en journal.villamoros.tech

- Se revisó la portada en escritorio y Series a 390 px en móvil. Se recorrieron el archivo, el buscador del encabezado, Disciplinas, Comunidad y las seis páginas legales. El subdominio respondió por HTTPS, el sitemap apuntó al dominio nuevo y Neon reportó el esquema operativo.
- Se aceptó el almacenamiento funcional, se cambió el tema y se comprobó que volver a «Sólo esenciales» eliminó la copia del navegador. La decisión se conservó al recargar.
- Se completó el registro con una cuenta de prueba de Clerk. Se comprobó el retorno al destino en inglés, la API del lector, Biblioteca, Progreso, Comentarios y Preferencias. Visitante y lector recibieron la pantalla de página no encontrada al intentar ver el registro de privacidad. La vista con sesión de propietario queda por verificar.
- El despliegue público confirmó el modo de desarrollo de Clerk. En Hygraph se verificaron cero ediciones y cero series publicadas para ambos idiomas. La introspección de `TextSection` confirmó que faltan `anchorId`, `heading`, `headingLevel` y `content`.

## Experiencia y deuda técnica

| Prioridad | Recorrido | Hallazgo y criterio de cierre |
| --- | --- | --- |
| P0 | Visitante · Archivo, artículo y Series | Completar los cuatro campos de `TextSection` en Hygraph, publicar un artículo con cuerpo completo y una serie con capítulos reales. Verificar publicación, navegación, búsqueda, fecha, recursos y actualización del sitemap. Para verificar la rotación real de portada hacen falta dos ediciones publicadas en el mismo idioma. |
| P0 | Lector · Acceso y privacidad | Pasar Clerk a una instancia de producción en el subdominio y comprobar registro, retorno tras autenticación, migración de usuarios y acceso del propietario al registro. El comprobante, permisos y aislamiento de datos tienen pruebas automatizadas. [Guía de producción de Clerk](https://clerk.com/docs/guides/development/deployment/production) |
| P1 | Visitante · Series | Se añadió una vista propia con portada, destacado, tarjetas y un estado estable mientras se publica contenido. Cada serie enlaza al archivo filtrado. Falta una ruta pública por serie con sus volúmenes, partes y capítulos en orden, navegación al siguiente capítulo y continuación de lectura. |
| P1 | Lector · Lectura y comunidad | La biblioteca, el avance, las preferencias y el historial usan PostgreSQL. La comunidad tiene lectura pública y escritura con sesión y autorización. Ejecutar un recorrido con artículos reales desde guardar hasta retomar en otro dispositivo, y desde publicar hasta recibir y moderar una respuesta. Verificar en la interfaz la recuperación tras un fallo de sincronización. |
| P1 | Visitante · Descubrimiento e idiomas | El buscador del encabezado conduce al filtro del archivo. La interfaz pública y las páginas legales tienen versiones ES y EN. Para cerrar la internacionalización, comprobar el registro de Clerk y todos los estados de error en ambos idiomas. Completar las traducciones de las ediciones en Hygraph y verificar enlaces entre ediciones equivalentes y metadatos de los listados. |
| P1 | Visitante y lector · Accesibilidad | La portada usa botones de pausa y navegación sólo cuando hay varias ediciones. Detiene el avance automático con foco, puntero o reducción de movimiento. Faltan pruebas con lector de pantalla, contraste en modo oscuro y tabulación completa en archivo, lector, comunidad y formularios. |
| P2 | Operación editorial · Rendimiento | Medir con contenido publicado el peso de las portadas, los tiempos de respuesta de Hygraph y Core Web Vitals en móvil. Cubrir en CI el catálogo vacío, el catálogo con contenido y el fallo del CMS con datos de prueba. Comprobar tanto la ruta pública como la autenticada. |

## Privacidad y alcance colombiano

| Tema | Implementación y seguimiento |
| --- | --- |
| Términos del blog | Lectura pública gratuita, atribución, condiciones de participación y moderación, contacto y enlace al portafolio. El alcance revisado corresponde a un blog sin compra ni checkout. Revisar obligaciones de comercio electrónico si se introducen ventas. [Ley 23 de 1982](https://www1.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=3431) · [Ley 1480 de 2011](https://www1.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306) |
| Datos personales | Las políticas identifican al responsable y su canal. Explican finalidades, derechos, vigencia y plazos. Hay dos casillas expresas para términos y autorización al acceder a la cuenta. Confirmar recepción en el buzón legal y documentar un procedimiento de verificación de identidad, respuestas, revocación, supresión y escalamiento de reclamos. [Ley 1581 de 2012](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981) · [Disposiciones reglamentarias sobre autorización y políticas](https://www1.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=53646) |
| Cookies y almacenamiento funcional | El consentimiento se solicita en un aviso con dos opciones. El tema local queda deshabilitado por defecto. Se puede retirar desde el pie. El registro guarda fecha, alcance, idioma, versión, medio y un identificador seudónimo, con cuenta cuando corresponde. El registro es de acceso exclusivo del propietario. Revisar el inventario de terceros cada vez que se añadan scripts, analítica o publicidad. [Documentación de cookies de la SIC](https://sedeelectronica.sic.gov.co/transparencia/normativa/politicas-lineamientos-y-manuales/documentacion-de-cookies) |
| Proveedores y seguridad | Verificar contratos, roles y destinos de tratamiento con Clerk, Vercel y Neon. Establecer un plazo operativo para cada categoría y ejecutar una revisión real de supresión, incluidos aportes comunitarios y comprobantes que deban conservarse. Documentar seguridad, incidentes y el manejo de datos de terceros o menores publicados accidentalmente. [Circular 002 de 2025, alcance según la SIC](https://sedeelectronica.sic.gov.co/publicaciones/boletin-juridico/concepto/alcance-de-la-circular-002-de-2025-sobre-transferencias-internacionales-de-datos) |
| Registro Nacional de Bases de Datos | El alcance general del RNBD definido por el Decreto 90 no incluye a la persona natural en esa calidad. Confirmar el supuesto si cambia el responsable del blog. Siguen aplicando las obligaciones de tratamiento. [Decreto 90 de 2018](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=85039) |

La auditoría cubre controles técnicos y textos visibles del blog. La verificación del cumplimiento completo depende también de los procesos, contratos y plazos de conservación que gestione el responsable.
