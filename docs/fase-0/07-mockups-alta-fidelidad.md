# 07 — Anexo de mockups de alta fidelidad

Fecha de incorporación: 2026-11-15.

## Autoridad y uso

Los diez PNG son referencia compositiva de alta fidelidad: definen jerarquía, ritmo, densidad, patrones de navegación y relaciones entre módulos. Los textos, personas, cifras, fechas, obras y métricas mostrados se consideran ilustrativos. Para color y tipografía prevalecen `portfolio-site/app/globals.css` y `portfolio-site/app/layout.tsx`, como ordena el documento de arranque.

No se copiaron todavía al repositorio porque falta decidir la ubicación definitiva de assets y cuáles imágenes son licenciables para producción.

## Inventario verificado

| Pantalla | Archivo | Dimensiones | Evidencia principal |
| --- | --- | ---: | --- |
| Inicio | `Portada editorial de Villamoros Journal.png` | 1536×1024 | Hero editorial, destacado, recientes, disciplinas y newsletter |
| Archivo | `Archivo editorial de Villamoros Journal.png` | 1448×1086 | Facetas, búsqueda, destacado, grid y paginación |
| Artículo abierto | `Decisiones Arquitectónicas y Atributos de Calidad.png` | 1199×1312 | Hero, TOC, cuerpo, recursos, serie y relacionados |
| Disciplinas | `Disciplinas del Villamoros Journal.png` | 1536×1024 | Seis áreas en grid 3×2 |
| Series | `Series académicas de Villamoros Journal.png` | 1536×1024 | Filtros, serie destacada, volúmenes/capítulos/duración |
| Comunidad | `Comunidad del Journal_ Conversaciones y Conocimiento.png` | 1536×1024 | Feed autónomo por tipos, respuestas, reacciones y actividad |
| Biblioteca | `Mi espacio_ biblioteca y progreso.png` | 1536×1024 | Dashboard personal, guardados, progreso y preferencias rápidas |
| Progreso | `Progreso de Lectura en Villamoros Journal.png` | 1536×1024 | Lecturas en curso, actividad semanal y metas |
| Comentarios | `Mis comentarios en Villamoros Journal.png` | 1536×1024 | Aportes, respuestas, menciones, interacción y filtros |
| Preferencias | `Panel de Preferencias de Villamoros Journal.png` | 1536×1024 | Perfil, cuenta, lectura, apariencia, avisos y privacidad |

## Sistema compositivo común

- Header desktop persistente con marca, cinco destinos numerados, búsqueda, locale, tema y cuenta.
- Riel vertical izquierdo que identifica sección; en Mi espacio se combina con navegación lateral persistente.
- Fondo de papel texturizado, tarjetas marfil, divisores finos, sombras suaves y acento bermellón.
- Títulos serif de gran escala con palabra itálica de acento; etiquetas y metadatos mono en mayúsculas espaciadas; controles sans.
- Imágenes con tratamiento pictórico consistente, marcos delgados y proporciones editoriales controladas.
- Numeración visible como recurso de orientación: `01` a `05`, disciplinas y series.
- Botón primario oscuro en forma cápsula, secundarios delineados, toggles bermellón y controles compactos.
- Densidad alta pero ordenada mediante columnas, reglas y espacios verticales amplios.

El mockup de artículo presenta variaciones que deben normalizarse antes de implementar: navegación sin numeración, campana de notificaciones en lugar del control de tema y proporciones de header distintas. Se tratarán como una variante contextual propuesta, no como permiso para tener dos sistemas de navegación incoherentes.

## Especificación por pantalla

### Inicio

- Hero en dos mitades: manifiesto y CTAs a la izquierda; imagen enmarcada con ficha superpuesta a la derecha.
- Tres accesos editoriales bajo el hero.
- Sección de artículos recientes, listado de disciplinas y bloque de newsletter oscuro.
- El menú de cuenta abierto confirma accesos a biblioteca, progreso, comentarios y preferencias.

### Archivo editorial

- Sidebar de facetas (disciplinas, series y newsletter).
- Cabecera con introducción e imagen panorámica.
- Búsqueda y filtros por disciplina, idioma, tipo, tiempo y orden.
- Un resultado destacado seguido de resultados compactos y paginación numerada.
- La implementación debe conservar filtros en URL y soportar teclado/lectores de pantalla.

### Artículo abierto

- Header compacto seguido por hero pictórico a todo el ancho, con overlay oscuro para título, bajada, autoría, fecha y tiempo estimado.
- Acciones superpuestas de guardar, compartir y menú contextual; todas requieren nombre accesible, foco visible y alternativa a iconos.
- Layout de tres zonas: TOC/recursos a la izquierda, cuerpo principal al centro y contexto/relacionados a la derecha.
- TOC numerado con sección activa; los enlaces usan anclas estables y `scroll-margin` para el header.
- Callout de resumen antes del cuerpo y secciones numeradas con énfasis itálico bermellón.
- Figuras dentro del flujo con texto alternativo, pie y numeración editorial.
- Recursos descargables gratuitos asociados al artículo; el ejemplo PDF no implica comercio ni paywall.
- Columna contextual con avance de serie, disciplinas relacionadas y artículos recomendados.
- En tablet/móvil el cuerpo debe aparecer primero; TOC pasa a acordeón/drawer y las columnas laterales se recolocan sin interrumpir la lectura.

### Disciplinas

- Grid desktop 3×2 de tarjetas equivalentes.
- Cada disciplina muestra número, nombre ES, nombre EN, descripción, conteo y acción.
- Los conteos son derivados; no se editan manualmente.

### Series

- Filtros por disciplina y orden.
- Serie destacada horizontal, seguida de grid de series.
- Metadatos de volumen, capítulos y duración total implican orden jerárquico de artículos.

### Comunidad

- Tabs: conversaciones, preguntas, ideas y recursos.
- Feed de publicaciones autónomas con disciplina, tags, respuestas, reacciones y tiempo.
- Columna derecha con CTA, miembros destacados y actividad reciente.
- Rankings, contribuciones y reacciones requieren reglas funcionales/antiabuso antes de confirmarse.

### Mi espacio

- Sidebar personal común con perfil, roles, navegación y cierre de sesión.
- Biblioteca funciona como dashboard: métricas, continuar leyendo, guardados, comentarios recientes y preferencias rápidas.
- Progreso agrega filtros de estado, sesiones semanales, metas y recomendación siguiente.
- Comentarios agrega tabs para aportes/respuestas/menciones, métricas y filtros.
- Preferencias agrupa perfil, cuenta, lectura, intereses, apariencia, notificaciones, privacidad y beta.

## Clasificación de alcance

### Confirmado por el encargo y reforzado por los mockups

- Inicio, artículos, disciplinas, series, comunidad y Mi espacio.
- Biblioteca, progreso, comentarios y preferencias.
- ES/EN, tema, newsletter y cuenta autenticada.
- Editor owner separado de la experiencia pública.

### Implicado por los mockups; requiere confirmación funcional

- Publicaciones comunitarias autónomas y sus cuatro tipos.
- Reacciones, menciones y perfiles comunitarios públicos.
- Miembros destacados, conteo de contribuciones y actividad global.
- Metas de lectura, sesiones semanales y recomendaciones personalizadas.
- Seguimiento de series y notificaciones por nuevos capítulos.
- Lectura offline, tamaño de texto y funciones beta.

### Ilustrativo, no dato de producción

- Nombre/avatar de usuarios, roles mostrados, cantidades, porcentajes, fechas y tiempos.
- Títulos y cuerpos de artículos/discusiones.
- Obras pictóricas y retratos hasta comprobar licencia/procedencia.
- Estados activados de toggles y preferencias particulares.

## Requisitos responsive aún no mostrados

- El header debe colapsar a menú accesible sin perder búsqueda, idioma, tema y cuenta.
- El riel vertical debe desaparecer o transformarse en breadcrumb/eyebrow.
- Sidebars de archivo y Mi espacio deben convertirse en drawer o navegación superior.
- Grids 3×2 pasan a dos y una columna según ancho; la lectura mantiene 45–75 caracteres por línea.
- Filtros deben conservar resumen visible y acción para limpiar.
- Tablas visuales, métricas y gráficos requieren alternativas textuales.
- Ningún contenido esencial puede depender de hover.

## Criterios de fidelidad para implementación

1. Capturas en el viewport nativo de cada referencia —incluido 1199×1312 para el artículo— comparadas por regresión visual con tolerancia acordada.
2. Jerarquía, grid, proporciones y espacios se validan antes de microdetalles decorativos.
3. Tipografía y colores se toman de los tokens normativos, documentando desviaciones deliberadas.
4. Estados focus, hover, active, disabled, loading, empty y error se diseñan aunque no aparezcan en PNG.
5. Verificación a 320, 375, 768, 1024, 1280 y 1536 px; zoom 200%; teclado y reduced motion.
6. Textos reales más largos en ES/EN no deben romper tarjetas o navegación.
7. Las imágenes finales deben tener licencia, alt útil, dimensiones reservadas y variantes optimizadas.

## Decisiones que los mockups cambian respecto a la primera lectura

- Comunidad no es solo comentarios de artículos: incluye publicaciones independientes y respuestas.
- Series necesitan volumen/capítulo y duración agregada, no solo una posición lineal.
- Progreso requiere sesiones resumidas y, si se confirma, metas; un porcentaje único es insuficiente.
- Preferencias abarcan notificaciones, privacidad, intereses y lectura, además de locale/tema.
- El sistema necesita una biblioteca de componentes densa y consistente: shell, riel, sidebar personal, tarjetas editoriales, facetas, tabs, métricas, progress, toggles y paneles oscuros.
- El detalle de artículo necesita bloques editoriales tipados, anclas estables, recursos descargables y una variante de lectura de tres columnas.
