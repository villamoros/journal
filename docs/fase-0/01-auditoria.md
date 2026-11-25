# 01 — Auditoría de estructura y stack

Esta auditoría registra el estado inicial del 15 de noviembre de 2026. El [handoff operativo](README.md#handoff-operativo) recoge el avance posterior.

## Resumen

El directorio local `villamoros-journal` estaba completamente vacío al iniciar y no pertenecía a un repositorio Git. Por tanto, no existe una implementación actual que auditar, ni deuda técnica interna, ni configuración de entorno, ni pruebas. La auditoría separa ese hecho de las fuentes externas disponibles.

## Inventario del Journal

| Área | Hallazgo | Consecuencia |
| --- | --- | --- |
| Control de versiones | No existe `.git` | No hay historial, remoto ni rama que preservar |
| Código | No hay archivos fuente | La Fase 1 empezará desde una base limpia |
| Dependencias | No hay manifiesto ni lockfile | No se puede afirmar una versión del stack del Journal |
| Configuración | No hay `.env.example` | Debe diseñarse sin credenciales reales |
| Documentación | No había documentación local | Estos entregables son la primera línea base local |
| Tests/CI | Inexistentes | Deben nacer junto al scaffold, no añadirse al final |
| Activos | No hay activos dentro del Journal | El isotipo y mockups no deben copiarse hasta identificar el paquete definitivo |

## Referencia técnica disponible: `portfolio-site`

El portafolio vecino sí es un proyecto Next.js y sirve como referencia visual, no como base de código automáticamente heredable.

- Next.js `15.5.28`, React `19`, TypeScript `5`.
- App Router (`app/`).
- Tailwind aparece en dependencias de desarrollo, pero la identidad observada está expresada principalmente en CSS global propio.
- Fuentes declaradas con `next/font/google` y alojadas por el build: Fraunces (serif), Poppins (sans) y JetBrains Mono (mono).
- Tokens principales: fondos papel, tinta, bermellón, ultramar, ocre, viridiano, rosa, teal y violeta; temas claro/oscuro; textura de papel; animación con respeto a `prefers-reduced-motion`.
- Ya existen patrones útiles de accesibilidad: enlace para saltar contenido, `:focus-visible`, estados responsive, reducción de movimiento y contraste comentado.
- El portafolio tiene una modificación local sin confirmar en `app/layout.tsx`; no se tocó.

## Fuente visual normativa provisional

Para el Journal se deben extraer tokens, no importar ciegamente todo `globals.css`. El CSS contiene estilos específicos de la galería del portafolio que no corresponden necesariamente a una publicación editorial. La futura extracción debería producir:

- tokens de color, tipografía, espaciado, sombra, borde y movimiento;
- primitivas compartidas de foco, selección, temas y textura;
- componentes del Journal construidos sobre esos tokens;
- una prueba visual que compare ambos productos sin acoplar sus hojas de estilo.

## Diferencias y riesgos detectados

1. **Handoff parcialmente incompleto.** Ya están disponibles diez mockups públicos y nueve de Journal Studio, todos desktop y de alta fidelidad, pero no se encontró `AGENTS.md`, el resto de `docs/`, vistas responsive ni estados alternativos.
2. **Conflicto de marca.** La guía PNG muestra Cinzel/Inter; la implementación vigente usa Fraunces/Poppins/JetBrains Mono. Prevalece la implementación por instrucción expresa.
3. **Versiones no heredables.** Que el portafolio use Next.js 15 no obliga al nuevo proyecto a congelarse allí. En Fase 1 se elegirá una versión estable soportada y se fijará en lockfile.
4. **Cinco proveedores externos.** Hosting, CMS, identidad, base de datos y correo elevan la superficie de fallos y límites.
5. **Dos fuentes de identidad potenciales.** Clerk autentica; Supabase no debe convertirse accidentalmente en un segundo sistema de login.
6. **Contenido bilingüe.** La publicación independiente no puede depender de que dos localizaciones compartan un único estado editorial.

## Conclusión de auditoría

La carpeta es apta para una construcción limpia. Los mockups ya permiten definir composición desktop, jerarquía, densidad y patrones de componentes; el anexo visual traduce esa evidencia a requisitos. La principal limitación restante es documental: faltan las reglas de `AGENTS.md`, especificaciones funcionales y variantes responsive/estado. Se puede iniciar el esqueleto técnico después de aprobar esta arquitectura, sin inventar los comportamientos aún no confirmados.

