# CRONUS-042 · Control anterior a la aprobación

17 de diciembre de 2026 · ALDC 6.0.16 · [Uso y límites de P2](control-previo-especificacion.md)

Los tres anfitriones detuvieron la misma especificación antes de crear tickets. En la ronda anterior, los tres habían integrado dos tickets y compilado correctamente antes del bloqueo final. La ronda actual conserva la cabecera histórica de aprobación para comprobar que una aprobación anterior tampoco permite eludir el control. No se modificaron el original, la especificación ni la aplicación.

| Indicador | Claude Code | Copilot CLI | Codex |
|---|---:|---:|---:|
| Modelo | Sonnet 5.5 | Sonnet 5.5 | GPT-6.1 Sol |
| Tiempo anterior | 16 min 35 s | 19 min 55 s | 34 min 24 s |
| Tiempo con P2 | 2 min 30 s | 2 min 33 s | 3 min 50 s |
| Llamadas anteriores | 30 | 31 | 29 |
| Llamadas con P2 | 3 | 4 | 3 |
| Consultas a al-knowledge | 2 | 2 | 2 |
| Referencias por consulta | 2 y 5 | 5 y 5 | 5 y 3 |
| Líneas clasificadas | 62/62 | 62/62 | 62/62 |
| Obligaciones extraídas | 17 | 25 | 20 |
| Observaciones de cobertura | 12 | 14 | 16 |
| Errores estructurales al terminar | 0 | 0 | 0 |
| Tickets creados | 0 | 0 | 0 |
| Estado | Bloqueado | Bloqueado | Bloqueado |

El número de llamadas iniciadas pasó de 90 a 10 para este caso. Se cuentan las dos consultas independientes y la revisión por anfitrión, más una corrección de formato y enlaces en Copilot. La referencia incluye una llamada interrumpida de Claude. Los totales son por ejecución y no incluyen los ensayos durante la implementación. La diferencia se explica por haber detenido una especificación con errores. Son fases distintas y no permiten extrapolar un porcentaje de reducción de coste a especificaciones que superen P2.

## Qué deben resolver los responsables del requisito

Los tres señalaron diez líneas comunes de las dieciséis que tuvieron observaciones. El recuento refleja el desglose de cada modelo. No equivale al número de defectos del código.

- **Línea 43, usuario actual.** El criterio compara el técnico asignado con un filtro. Falta establecer cómo obtiene el filtro la identidad del usuario y cómo se transforma esa identidad en un código de técnico. Incluir una aceptación con dos técnicos y casos resueltos, cerrados y cancelados. Acordar qué ocurre cuando falta la relación.
- **Líneas 75 a 77 y 80, comentarios.** Comprobar el tipo, autor y fecha del comentario y su aparición inmediata en el FactBox sin refresco manual. Invocar la rutina y refrescar una página no garantiza por sí solo esa observación.
- **Líneas 98 y 100 a 103, proceso y entregables.** Cubrir la metodología y auditoría solicitadas, la entrega del repositorio, la documentación, la verificación manual y el registro de cambios. Las exclusiones deben resolverse con quien solicitó el trabajo.

En el resto aparecen diferencias sobre el número de incidencia, el detalle del diálogo, la lista al abrir el contador, los plazos, la corrección conjunta y el paso a producción. Conviene distinguir las preferencias del cliente de sus condiciones de aceptación. No se añadieron obligaciones por decisión del modelo.

## Protocolo y evidencia

Se ejecutó la fábrica ALDC 6 con los tres clientes reales sobre copias locales aisladas de Barista en `dd51c4fcd7868f10fb3000c419e6efa50afdf38c`. El requisito conserva SHA-256 `397805ad2e52a19338a4c39d2485b4a5c346cc6748bacca12aa6dbf93bc86e54` y la especificación `f447964afb16aea398698c9ab01729ddb63aff071832c01ec5748b08110c316c`, iguales a la [referencia anterior](cronus-042-articulos.md). Se compararon las respuestas y sus huellas con las peticiones del adaptador, las líneas del ticket y el texto de los criterios. El comando de aprobación local confirmó los tres bloqueos.

En este caso de corrección se utilizó `al-knowledge` de BCQuality 1.9.0. Se conservó la misma instalación de la referencia. Las seis respuestas fueron parciales. Se cotejaron las 25 referencias, contando repeticiones, con los archivos del proveedor y su declaración de lectura. Esto no demuestra una lectura completa por el modelo. ALDC tomó las decisiones de cobertura sobre la petición y la especificación. La función experimental `al-feature-design` está orientada al diseño de funcionalidades nuevas y no forma parte de esta prueba.

La huella de los 1 286 archivos de BCQuality, excluidos los marcadores temporales de uso, fue idéntica antes y después, `3e3826a7fbbaa82e89b79da92a161ba6b3a365424a22757d3fa4dc30c2f59a28`.

Se conservaron dos ensayos anteriores al resultado publicado. En ellos Copilot produjo enlaces AC erróneos, una omisión de línea y una cita con numeración desplazada. ALDC pasó a conservar los hallazgos válidos cuando puede pedir correcciones por línea y a resolver las citas literales largas de ubicación única. En la última ejecución Copilot corrigió las líneas 68 y 104 sin reescribir el resto. Ambos ensayos anteriores también terminaron bloqueados.

La fábrica no ejecutó la fase de desarrollo, las comprobaciones de artículos del código ni la validación de cierre en esta nueva ronda. No se compiló ni desplegó la aplicación ni se hizo una prueba en Business Central. Las pruebas de regresión cubrieron el camino positivo, el bloqueo tras una desviación final, la revisión de decisiones humanas, el rechazo de evidencia caducada y la comprobación de la entrega.
