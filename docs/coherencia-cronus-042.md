# CRONUS-042 · ¿Entregaríamos la corrección de Barista?

17 de diciembre de 2026 · ALDC 6.0.16 con el control de coherencia de `ba2795c`

**Las tres fábricas bloquean el cierre.** Las tres variantes compilan y cumplen los nueve controles estáticos de la especificación. Ninguna demuestra que Alice vea solo sus cinco incidencias abiertas. En la [prueba anterior](paridad-cronus-042.md) Claude y Copilot cerraron el trabajo con esa misma laguna. Codex la detectó tras corregir su acceso a la revisión. Esta vez los tres empezaron desde la misma semilla limpia.

| Anfitrión | Cierre anterior | Revisión en la ejecución | REQ-01 · contador | REQ-02 · comentario | Sin asignar | Cierre actual |
| --- | --- | --- | --- | --- | ---: | --- |
| Claude Code | Finalizó | Aprobada | Contradicho | Parcial | 5 | Bloqueado |
| Copilot CLI | Finalizó | Aprobada | Parcial | Cubierto¹ | 5 | Bloqueado |
| Codex | Bloqueado | Incompleta (FAILED) | Contradicho | Parcial | 10 | Bloqueado |

¹ El veredicto pertenece al modelo. El control detectó que una cita no coincide literalmente con el ticket. Además faltan las pruebas en Business Central. La columna «Sin asignar» cuenta entradas del validador sin fila de requisito. Cada modelo agrupa de forma diferente las obligaciones y las observaciones de contexto.

## Por qué importa el filtro

La especificación exige que el contador compare `Assigned To` con `User ID Filter` y excluya los estados Resolved, Closed y Cancelled. Los tres modelos corrigieron las exclusiones en `src/DataModel/BRIIncidentCue.Table.al`. La página `src/Pages/BRIIncidentActivities.Page.al` llama a `Rec.CalcFields` en `OnOpenPage` sin establecer ese filtro. El criterio AC-01 admite la fórmula aunque no se conozca el técnico de la sesión.

El ticket da un ejemplo de cinco incidencias abiertas y tres resueltas de Alice. La prueba discriminante añade una incidencia abierta de otro técnico. El resultado para Alice debe seguir siendo cinco. Si el filtro está vacío, el recuento puede incluir la sexta. Es un contraejemplo deducido del código, pendiente de ejecutar.

`Assigned To` es un `Code[20]` relacionado con `BRI Support Technician`. Los datos de demostración identifican a Alice como `DEMO-T001`. Para cerrar REQ-01 hace falta acordar cómo se relaciona la cuenta de Business Central con ese código, qué ocurre sin correspondencia y cómo se aplica el mismo criterio al abrir la lista. Ninguna variante incorpora una correspondencia inventada. Con esa decisión aprobada se puede ampliar AC-01 y probar dos sesiones con técnicos distintos.

Codex señaló otro caso que conviene probar en una empresa nueva. Cuando falta el registro de `BRI Incident Cue`, `OnOpenPage` intenta insertarlo. `BRI-USER` solo concede lectura de esos datos. Los permisos efectivos y la existencia del registro en el entorno determinan si se manifiesta el problema.

## Qué sabemos del comentario

Las variantes abren el diálogo 50925, comprueban la confirmación y el texto, llaman a `AddComment` y solicitan la actualización de la ficha. El procedimiento existente `InsertComment` en `src/Logic/BRIIncidentManagement.Codeunit.al` guarda número de incidencia, tipo, texto, fecha, hora y autor. Codex separó autor, fecha y número de incidencia en tres obligaciones sin criterio explícito. Los modelos discrepan sobre si el código prueba que el FactBox se actualiza al instante. El ensayo funcional debe observar el comentario antes de reabrir la ficha, comprobar los metadatos y repetir con cancelación y texto en blanco.

Hay lagunas documentales independientes de la lógica AL. Entre ellas están el registro de cambios, la guía de comprobación y el auditor solicitado en el encargo. Claude también señala la lista filtrada y Copilot incluye el plazo objetivo. El control exige revisar las obligaciones sin correspondencia. Un plazo o una exclusión de alcance requieren una decisión explícita. La guía manual adjunta se preparó después de evaluar las salidas.

## Corrección adicional de la revisión de Codex

El revisor de Codex dio por cumplidos los nueve criterios, pero devolvió `FAILED` con alcance parcial. El informe de BCQuality contenía recuentos por dominio y faltaba el inventario exacto seleccionado. El revisor documentó tres artículos y explicó que no podía determinar si cubrían la selección. Los otros dos anfitriones aprobaron con la información disponible.

El commit `43f0e23` conserva las rutas en `selectedArticles` y las pasa al revisor de los tres anfitriones. La revisión adicional usó el mismo modelo Codex y el mismo commit de Barista `1fe874e` en modo de solo lectura. Se reconstruyó la selección del proveedor, se cotejaron los recuentos de todos los dominios y se comprobó que existían las 60 rutas. La revisión adicional duró 5 min 20 s y devolvió `APPROVED_WITH_RECOMMENDATIONS`. Documentó 60 de 60 artículos, con 26 aplicados y 34 no aplicables. Es una llamada adicional, fuera de las métricas de la tabla.

El modelo declaró cero impedimentos en su resumen y clasificó el problema del usuario como `major` en los hallazgos. El ejecutor leyó el detalle y detectó un hallazgo bloqueante. Al contrastar esta revisión con la validación original, el control siguió rechazando el cierre. Los tres archivos JSON de `revision-adicional` permiten comprobarlo. Se repitió únicamente la revisión de Codex. Las mediciones originales de los tres anfitriones se conservan intactas.

## Ejecución con modelos reales

| Anfitrión y modelo | Duración | Roles | Llamadas | Tokens de salida | BCQuality | Controles estáticos |
| --- | ---: | ---: | ---: | ---: | --- | ---: |
| Claude Code 2.1.302 · Sonnet 5.5 | 12 min 08 s | 10 | 17 | 56.531 | 5 completados | 9/9 |
| Copilot CLI 1.0.127 · Sonnet 5.5 | 19 min 54 s | 10 | 20 | 52.176 | 5 completados, 1 no aplicable | 9/9 |
| Codex CLI 0.160.0 · GPT-6.1 Sol, medio | 29 min 28 s | 10 | 18 | 57.614 | 5 completados, 1 no aplicable | 9/9 |

Una ejecución por anfitrión, simultáneas y con carga compartida. Los tiempos incluyen la revisión y el informe de bloqueo. Las llamadas incluyen revisiones por dominio. Claude registró 3,10 USD a tarifa de lista y Copilot 289,96 créditos de IA. Codex no proporcionó un coste comparable. Las métricas describen esta muestra y no permiten clasificar el rendimiento general de los modelos.

- Tres copias aisladas de Barista en `dd51c4fcd7868f10fb3000c419e6efa50afdf38c`, dos tickets integrados por copia y hasta dos implementadores simultáneos. Misma especificación aprobada, mismo encargo y símbolos BC 28.0. Los perfiles de Codex y la fábrica pertenecen al paquete común de ALDC 6.0.16.
- La fábrica ejecutó los adaptadores reales de los tres CLI. El arnés midió uso, limitó las escrituras y guardó los bloques de tickets y retrospectiva devueltos en texto por Claude cuando la carpeta de planes estaba protegida. En los tres casos el rol de informes recibió la orden de documentar el bloqueo.
- BCQuality 1.9.0 revisó por dominios. En Codex señaló una recomendación menor sobre la política de conservación de comentarios, ajena al cambio aprobado. La revisión por dominios no equivale a una auditoría certificada. La fábrica usó aldc-verify 0.4.2 L1. La recompilación independiente con alc y CodeCop produjo cero errores, cero advertencias y 26 avisos informativos AA0247 sobre espacios de nombres en cada proyecto. Los nueve controles de `assess.cjs` comprueban patrones de código, permisos, ámbito, identificadores y compilación.
- DEC-01 excluye tests AL automatizados por falta de aplicación y símbolos de pruebas. No se instaló ninguna variante en un entorno de Business Central. La ejecución funcional sigue en `not-run`.
- El control compartido se aplicó dentro de las ejecuciones. Durante la prueba se reforzaron la comparación de criterios, las condiciones de autocorrección y la comprobación de tickets y revisiones. `verifier.cjs` volvió a evaluar la evidencia original con la versión final sin gastar otra llamada a modelo. Coinciden la decisión, las entradas, la revisión, la validación y el código en las tres copias. El control final añade un motivo explícito en Codex por revisión incompleta.
- Las pruebas de software se ejecutaron por grupos. Pasaron 114 pruebas de paquetes, control y tickets, 67 de fábrica y 102 complementarias. Dos casos para equipos sin PowerShell 7 se omitieron porque el entorno sí lo tiene. También pasaron dos pruebas de Codex CLI con servidor local simulado y las repeticiones específicas de trazabilidad y selección de artículos. Estas pruebas son independientes de las llamadas reales del ensayo.

## Cómo comprobar los resultados

El [manual de coherencia](control-coherencia.md) describe la activación, la reanudación y las comprobaciones. En el ZIP de evidencias, `resultados.json` resume la prueba. Cada carpeta de anfitrión contiene el parche contra la semilla, un paquete .app solo para evaluación, las métricas, el registro de compilación, los controles estáticos, el plan y `recheck.json`. Ninguna carpeta incluye un informe de entrega satisfactoria.

Los archivos `*-validation.json` recogen el juicio de cada modelo. Los archivos `*-coherence.json` contienen los motivos del bloqueo original y `recheck.json` los de la comprobación posterior. Las citas se cotejan respetando mayúsculas y signos, con espacios normalizados. Un fallo de cita es una deficiencia de la evidencia y por sí mismo no demuestra un defecto AL.

Las copias de los registros ocultan rutas personales e identificadores de sesión. Las huellas del control corresponden a los originales locales. `SHA256.txt` identifica los archivos distribuidos. Los tres parches se verificaron con `git apply --check` sobre la semilla. Los scripts de ensayo dependen de las rutas, herramientas, cuentas y símbolos del laboratorio. El uso de `run.cjs` consume cuota real.
