# 08 — Anexo de Journal Studio

Fecha de incorporación: 2026-11-15.

## Autoridad y alcance

Los nueve PNG describen la composición desktop del editor propio bajo `/admin`, denominado Journal Studio. Son referencia visual y de flujo, no prueba de que proveedores, credenciales, métricas o funciones estén configurados. Las cifras, personas, correos, fechas, estados de conexión y contenido son ilustrativos.

El alcance confirmado mantiene un único owner. Cualquier editor, colaborador, invitación o equipo mostrado pertenece a una evolución futura hasta que exista una matriz de permisos aprobada.

## Inventario verificado

Todos los archivos miden 1672×941 px.

| Pantalla | Archivo | Evidencia principal |
| --- | --- | --- |
| Visión general | `Panel de control editorial Villamoros.png` | KPIs, agenda, calendario, actividad, rendimiento e integraciones |
| Editor | `Editor de arquitectura modular en Journal Studio.png` | Estructura, bloques, propiedades, locales, preview, autosave y publicación |
| Biblioteca | `Biblioteca editorial de Journal Studio.png` | Serie/volumen/parte/capítulo/artículo, orden y estados ES/EN |
| Comunidad | `Comunidad del Journal Studio.png` | Conversaciones, comentarios, reportes, ocultos, restricciones e historial |
| Lectores | `Panel de Lectores del Journal Studio.png` | Segmentos, participación, intereses y actividad |
| Newsletter | `Panel editorial de Newsletter Villamoros.png` | Campañas, audiencia, plantillas, preview, programación y resultados |
| Analítica | `Panel analítico de Villamoros Journal.png` | Contenido, audiencia, adquisición, interacción y newsletter |
| Configuración | `Configuración de Journal Studio.png` | Marca, locale, apariencia, integraciones, SEO, equipo y mantenimiento |
| Calendario | `Calendario editorial de noviembre 2026.png` | Mes/lista/cronograma, estados, agenda y filtros |

## Shell común

- Sidebar oscuro persistente con marca, etiqueta de administración, ocho módulos, accesos rápidos y versión.
- Barra superior con búsqueda/command palette, notificaciones, tema y perfil owner.
- Área de trabajo clara y texturizada con títulos serif, etiquetas mono y controles sans.
- Botones oscuros para creación, bermellón para acciones críticas y verde solo para estado exitoso.
- Paneles densos, divisores finos, tarjetas marfil y visualizaciones sobrias.
- El shell comparte tokens con el sitio público, pero su densidad y jerarquía son operativas.

## Especificación por pantalla

### Visión general

- KPIs editoriales, gráfico de lecturas, progreso agregado y mini calendario.
- Agenda accionable, actividad reciente, artículos destacados e integraciones.
- “Continuar tu trabajo” enlaza al borrador reciente; no guarda una segunda copia del contenido.
- Los estados de integración son health checks redactados, no acceso a secretos.

### Editor estructurado

- Tres paneles: estructura/anclas, lienzo de bloques y propiedades.
- Toolbar limitada a bloques permitidos; código, imagen, tabla, cita y comentario editorial.
- Autosave con hora visible, preview, borrador y publicación como acciones distintas.
- ES/EN muestra estado por edición; no acopla publicación entre idiomas.
- Propiedades incluyen disciplina, serie, etiquetas, slug, SEO, portada y tiempo estimado.
- Conflictos de edición deben detener autosave y ofrecer comparar/recargar, nunca “último write gana” silencioso.

### Biblioteca editorial

- Árbol navegable: serie → volumen → parte → capítulo → artículos.
- El detalle de capítulo incluye objetivos, resumen, cobertura lingüística, orden y estadísticas derivadas.
- Drag-and-drop requiere alternativa completa por teclado y confirmación del nuevo orden.
- Importar artículo trabaja en dry-run, informa conflictos y no publica automáticamente.

### Comunidad y moderación

- Vistas separadas de conversaciones, comentarios, reportes, ocultos, restringidos e historial.
- Moderar contenido y restringir personas exige motivo, duración cuando aplique y auditoría.
- Crear conversación desde Studio actúa como owner/autor identificado; no suplanta lectores.
- Contadores y destacados son derivados, con reglas antiabuso si se activan reacciones.

### Lectores

- Segmentos por actividad/participación/reportes y métricas agregadas.
- La búsqueda por nombre o correo y el detalle individual son datos personales: acceso owner, finalidad explícita y auditoría.
- El porcentaje individual de lectura mostrado en el mockup no queda aprobado por defecto. Se priorizan cohortes y agregados.
- Restricción de cuenta no modifica identidad en Clerk sin un flujo explícito; puede bloquear participación localmente.

### Newsletter

- Lista de campañas, editor/preview/resultados y propiedades bilingües.
- Audiencias ES y EN se seleccionan explícitamente; bajas y consentimientos prevalecen siempre.
- Guardar borrador, enviar prueba, programar y enviar campaña son cuatro comandos distintos.
- Envío final exige confirmación con asunto, listas, destinatarios estimados y ausencia de errores.
- Las métricas se sincronizan agregadas desde Brevo; no se inventan cuando la API no responde.

### Analítica

- Periodos y pestañas: resumen, contenido, audiencia, adquisición, interacción y newsletter.
- KPIs, series temporales, fuentes, país y dispositivo deben documentar definición y zona horaria.
- País se mantiene agregado; no se conserva IP cruda para construir el panel.
- Exportar exige periodo, campos, formato, límite y entrada de auditoría.
- Los gráficos incluyen tabla/descripcion equivalente para accesibilidad.

### Configuración

- Ajustes seguros de nombre, descripción, locale, apariencia y SEO pueden vivir en Studio.
- Dominio, secretos y credenciales se gestionan en la plataforma/proveedor; Studio solo enlaza o muestra estado seguro.
- Fuentes y colores deben respetar tokens aprobados; evitar personalización que rompa contraste.
- “Equipo y roles” permanece oculto en el MVP de owner único.
- “Crear copia ahora”, mantenimiento y limpiar caché solo aparecen si existe una operación real, autorizada y verificable.

### Calendario editorial

- Mes, lista y cronograma comparten la misma agenda, no copias independientes.
- Estados: borrador, en edición, en revisión, programado, publicado, fallido/cancelado.
- Fechas se almacenan en UTC con `America/Bogota` como zona original visible.
- Publicación programada usa claim/lock e idempotencia; el calendario refleja resultado real, no intención.
- Filtros por estado, sección y autor; autor permanece owner en el MVP.

## Conflictos y decisiones pendientes

1. **Owner único vs equipo.** Los roles Editor/Colaborador son futuros; no se implementan por apariencia del mockup.
2. **Progreso individual.** Requiere decisión de privacidad antes de mostrarse en Lectores.
3. **Backups.** Supabase Free no ofrece backups automáticos; Studio no debe prometer “cada 24 h” sin infraestructura real.
4. **Programación.** Debe elegirse worker/cron fiable y documentar comportamiento ante cuota o caída.
5. **Newsletter.** El límite diario de Brevo puede impedir un envío completo; la UI debe predecirlo y no simular entrega.
6. **Versiones del editor.** Hygraph Hobby no ofrece retención de versiones según la tabla revisada; hay que definir recuperación de borradores sin duplicar el CMS indiscriminadamente.
7. **Analítica.** Falta aprobar proveedor/eventos, consentimiento, retención y definiciones de métricas.
8. **Command palette.** La búsqueda global solo debe mostrar objetos que el owner puede consultar.

## Responsive y accesibilidad

- Studio se optimiza primero para escritorio, pero debe ser usable en tablet para moderación y agenda.
- Sidebar colapsable con labels accesibles; no depender solo de iconos.
- Paneles del editor se convierten en tabs/drawers sin perder cambios.
- Tablas admiten scroll, encabezados, orden anunciado y alternativa a vista grid.
- Calendario tiene vista lista equivalente; drag-and-drop nunca es el único mecanismo.
- Gráficos ofrecen tabla de datos y resumen textual.
- Estados no dependen solo de color; acciones críticas explican consecuencia.

## Criterios de fidelidad

1. Regresión visual a 1672×941 para las nueve pantallas.
2. Tokens normativos compartidos con el Journal; sidebar y paneles oscuros son variantes, no un segundo sistema.
3. Estados loading, vacío, error, sin conexión, conflicto y permiso denegado se diseñan además de los PNG.
4. Todos los flujos críticos se completan con teclado y zoom 200%.
5. Datos largos ES/EN, campañas sin métricas y proveedores desconectados no rompen layout.
6. Ningún valor ilustrativo se convierte en seed o dato real sin revisión.
7. No aparece ninguna función de Commerce, pago, membresía, tienda o paywall.
