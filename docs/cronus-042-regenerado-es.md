# CRONUS-042 · Tres especificaciones nuevas desde el ticket

[English](cronus-042-regenerado.md) · **Español**

17 de diciembre de 2026 · ALDC 6.0.16 · [Prueba con la especificación histórica](cronus-042-p2.md) · [Ronda anterior de artículos](cronus-042-articulos.md)

Los tres anfitriones superaron P2 antes de empezar a desarrollar, integraron dos tickets y compilaron. Ninguna entrega obtuvo la aprobación final. En la ronda anterior las tres implementaciones dejaban sin resolver la identidad del usuario. Esta vez las tres conectan la sesión con el filtro del indicador y excluyen Resolved, Closed y Cancelled. Queda por probar su comportamiento en el cliente.

| Control | Claude Code | Copilot CLI | Codex |
| --- | --- | --- | --- |
| Modelo | Sonnet 5.5 | Sonnet 5.5 | GPT-6.1 Sol |
| Observaciones P2 con el documento histórico | 12 | 14 | 16 |
| Observaciones del primer borrador revisable | 0 | 2 | 3 |
| Pases de P2 hasta aprobar | 1 | 7 | 2 |
| Respuestas del revisor P2 | 1 | 13 | 2 |
| Líneas clasificadas al aprobar | 62/62 | 62/62 | 62/62 |
| Criterios de aceptación | 10 | 10 | 9 |
| Tiempo de fábrica tras P2 | 39 min 36 s | 20 min 15 s | 41 min 23 s |
| Errores / avisos con CodeCop | 0 / 1 | 0 / 0 | 0 / 2 |
| Artículos verificados sobre el commit final | 60/60 | 60/60 | 60/60 |
| Aplicados / no aplicables / descartados con motivo | 24 / 35 / 1 | 18 / 40 / 2 | 23 / 37 / 0 |
| Revisión del código | Con recomendaciones | Con recomendaciones y cobertura parcial | Requiere revisión |
| Control que detuvo la fábrica | Coherencia final | Coherencia final | Segunda revisión |
| Commit de Barista en el laboratorio | 404316f | a0e749d | db60b8b |

## Condiciones del ensayo

Se recrearon tres repositorios aislados desde Barista con la misma base `a1bbe1885ab30982786529810f38646d98d418b9` y sin especificaciones previas. El SHA-256 de `Requerimientos/TICKET-CRONUS-2026-042.md` es `397805ad2e52a19338a4c39d2485b4a5c346cc6748bacca12aa6dbf93bc86e54`. Se usaron los adaptadores reales de fábrica. La aprobación previa solo habilitó el laboratorio después de verificar P2. El cierre siguió activado y no hubo despliegue.

Cada anfitrión hizo dos consultas de diseño con `al-knowledge` de BCQuality 1.9.0. Las seis respuestas fueron parciales. La auditoría inicial revisó los mismos diez objetos, también con cobertura parcial. El revisor de P2 consultó BCQuality por separado. El recuento de artículos de la tabla pertenece a la revisión del código integrado y valida las referencias y respuestas sobre el commit final. No hubo revisión certificada. La base compilaba con un aviso AA0137.

Los tiempos suman las ejecuciones posteriores a P2, incluidas las reanudaciones. No incluyen el diseño, los reintentos de P2 ni el diagnóstico separado. Son ejecuciones concurrentes con distintos modelos y una muestra por anfitrión. Las observaciones de P2 corresponden a fragmentos del ticket y pueden compartir causa.

## Diferencias que afectaron al resultado

- **Claude Code.** La especificación y el texto de T-02 contemplaban el permiso del administrador, pero el corte omitió el archivo de la lista compartida. Tras el bloqueo se examinó e integró una línea propuesta por el modelo para BRI-ADMIN y se repitió la revisión. El contador emplea el literal `<NO USER>` si la identidad está vacía. Falta descartar colisiones. El validador calificó el contador y la entrega documental como cubiertos y dejó el refresco del FactBox pendiente de ejecución. El control determinista encontró criterios sin vincular y obligaciones documentales sin referencia AL.
- **Copilot CLI.** Los siete pases incluyen errores de formato, reclasificaciones y la recuperación de un criterio de auditoría que había desaparecido en una revisión. En el último pase se aislaron las instrucciones locales y se elevó el razonamiento a alto sin cambiar el modelo ni el borrador anterior. No se puede atribuir el éxito a un ajuste concreto. El validador calificó los tres requisitos como parciales. Quedaron pendientes los identificadores largos, las pruebas en sesión y la inspección del ZIP, que después se verificó fuera del validador.
- **Codex.** Se condensaron las secciones técnicas del borrador para que cupiera en P2 y se revisaron las pruebas de identidad y el contenido del changelog. La implementación comprueba la longitud del usuario antes de filtrar y actualiza directamente el FactBox. El commit `214ff72` agrupa rutas repetidas en la revisión de artículos cuando el formato previo supera el límite. Las 108 referencias ocuparon 5.156 caracteres en vez de 9.494 y se reanudó sobre el mismo commit de Barista. La segunda revisión dejó pendientes la identificación de la auditoría inicial y los resultados observados de las pruebas manuales. La fábrica no lanzó su validador.

**Riesgo común en el primer acceso.** El diagnóstico independiente de Codex calificó REQ-01 como contradictorio, REQ-02 como pendiente de prueba manual y REQ-03 como parcial. Se comprobó en la base original y en las tres entregas que OnOpenPage intenta insertar el registro de BRI Incident Cue si no existe, mientras BRI-USER solo concede lectura de esos datos. Un agente sin otros permisos y sin inicialización previa podría fallar antes del cálculo. Es una observación estática pendiente de prueba, distinta del defecto de filtrado. Este diagnóstico posterior no modifica el bloqueo oficial de Codex.

## Próxima verificación

El PRD de Barista v1 permite equiparar el código del técnico con el usuario únicamente si coinciden. Verificar en Business Central dos sesiones distintas, un código sin coincidencia y otro que exceda 20 caracteres. Comprobar que cinco activas y tres resueltas muestran cinco y que los números de incidencia de la lista coinciden. Probar el diálogo con BRI-USER y BRI-ADMIN, cancelación, blancos y persistencia de texto, autor, hora e incidencia. Comprobar la aparición inmediata de la nota sin recargar la ficha.

Se compararon los 1.286 archivos de BCQuality con su estado anterior y se comprobaron los tres ZIP de laboratorio contra los archivos de entrega. La vinculación con la auditoría inicial se reconstruyó por separado sin alterar los dictámenes.

El control final debe poder exigir evidencia según la obligación. Las referencias AL sirven para comprobar código. La auditoría, los documentos y el ZIP necesitan revisión de origen, rutas y huellas. Los resultados observados requieren pruebas ejecutadas. Mantener el bloqueo cuando falte la evidencia correspondiente.
