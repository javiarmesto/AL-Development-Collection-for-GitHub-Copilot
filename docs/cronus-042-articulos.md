# CRONUS-042 · Evidencia de artículos en tres anfitriones

17 de diciembre de 2026 · ALDC 6.0.16, rama de paridad, cambio `0dd7af3` · [Funcionamiento del control](evidencia-articulos.md)

Los tres anfitriones documentaron la selección completa y los tres bloquearon la entrega. Comprobar una cita de una regla y un fragmento de código permite auditar una decisión. La aceptación del encargo sigue dependiendo de la validación del requisito original.

## Resultado de la fábrica multirrol

| Medida | Claude Code | Copilot CLI | Codex |
|---|---:|---:|---:|
| Modelo | Sonnet 5.5 | Sonnet 5.5 | GPT-6.1 Sol |
| Revisión anterior con referencia AL válida | 28/60 | 8/60 | 48/60 |
| Textos completos suministrados | 60/60 | 60/60 | 60/60 |
| Decisiones con cita literal, referencia AL y justificación | 60/60 | 60/60 | 60/60 |
| Aplicada / no aplicable / excepción | 16 / 44 / 0 | 15 / 44 / 1 | 16 / 44 / 0 |
| Lotes y reintentos | 11 + 1 | 11 + 0 | 11 + 0 |
| Tiempo de los lotes | 3 min 02 s | 3 min 18 s | 1 min 51 s |
| Duración de la fábrica anterior | 12 min 08 s | 19 min 54 s | 29 min 28 s |
| Duración de esta fábrica | 16 min 35 s | 19 min 55 s | 34 min 24 s |
| Incidencias de compilación con CodeCop | 0 | 0 | 0 |
| Comprobaciones estáticas independientes | 9/9 | 9/9 | 9/9 |
| Dictamen del revisor técnico | Aprobado | Aprobado | Aprobado |
| REQ-01 · recuento por usuario | Contradicho | Contradicho | Contradicho |
| REQ-02 · comentario y FactBox | Parcial | Parcial | Parcial |
| Cierre | Bloqueado | Bloqueado | Bloqueado |

La referencia procede de la revisión anterior de los mismos anfitriones sobre sus entregas originales. Se contabilizó una referencia válida por artículo cuando había al menos una línea explícita dentro del archivo. Esa medición no permite reconstruir cuántos textos se enviaron entonces. En la nueva ronda se generó de nuevo el código. Los tres seleccionaron 60 artículos cada uno, con 66 rutas distintas, de las que 56 son comunes a los tres en ambas rondas. Se comprobaron las huellas de los artículos coincidentes.

El acuerdo de los tres sobre esos 56 artículos pasó de **38 (67,9 %) a 51 (91,1 %)**. En esta ronda hubo cinco discrepancias sobre clasificación de datos, metadatos de FlowFields, modificaciones en `OnAfterGetRecord`, permisos y uso de enumeraciones. Claude y Copilot coincidieron en 53, Claude y Codex en 51 y Copilot y Codex en 53. El acuerdo mide coincidencia de etiquetas. Dos clientes usaron la misma familia de modelos y el código varía entre entregas.

## Confirmación con un solo dominio por lote

La primera implementación de P1 ordenaba los artículos por dominio y podía juntar el final de un dominio y el comienzo del siguiente. La versión final exige un dominio por lote y conserva el informe anterior antes de sustituirlo. Se repitió la fase de artículos con los clientes reales sobre los mismos commits, textos, selecciones y líneas de AL. Los informes técnicos y las validaciones de la fábrica original se conservaron intactos. Se contabiliza esta fase aparte.

| Última ejecución por dominio | Claude Code | Copilot CLI | Codex |
|---|---:|---:|---:|
| Dominios | 12 | 12 | 13 |
| Lotes y reintentos | 17 + 1 | 17 + 1 | 18 + 1 |
| Decisiones verificadas | 60/60 | 60/60 | 60/60 |
| Aplicada / no aplicable / excepción | 16 / 44 / 0 | 11 / 49 / 0 | 16 / 44 / 0 |
| Cambios respecto a la fábrica | 2 | 5 | 0 |
| Duración de la última ejecución | 3 min 10 s | 4 min 50 s | 4 min 03 s |

El acuerdo con el aislamiento estricto fue **48/56 (85,7 %)**. Hay cobertura completa y persiste variabilidad en la aplicación de reglas. El permiso de ejecución de `BRI Add Comment` ilustra el límite. Codex conservó un hallazgo menor por duplicación en los conjuntos de usuario y administrador incluso al marcar la regla como aplicada. Copilot lo señaló como excepción en la fábrica y cambió a no aplicable en la repetición. Es un caso para revisión humana.

En la primera ejecución por dominio de Copilot, el modelo repitió un título como cita y se bloqueó con 37 decisiones aceptadas. En la segunda, una cita de 203 caracteres superó dos veces el límite de 200 y quedaron 14 aceptadas. ALDC pasó a indicar la causa exacta en ambos casos. Se conservaron los dos bloqueos y se inició una ejecución nueva tras cada cambio. La tercera corrigió el título en el segundo intento de su lote. Ningún lote tuvo más de un reintento por ejecución. Claude y Codex corrigieron sendas justificaciones rechazadas.

## Por qué el cierre sigue bloqueado

- La fórmula excluye los estados previstos, pero falta identificar al técnico correspondiente al usuario actual y aplicar el filtro. El criterio aprobado no resuelve esa obligación.
- Se encontró código para registrar el comentario. Sigue sin demostrarse la actualización inmediata del FactBox en una sesión de Business Central.
- Claude y Copilot consignaron cuatro entradas sin requisito explícito. Agruparon metodología y auditoría y separaron documentación, prueba manual y registro de cambios. Codex consignó diez al separar también el método y la auditoría, autor, fecha y número de incidencia, entrega del repositorio y plazo. El recuento refleja diferencias en el desglose. Algunos puntos están implementados aunque carezcan de fila propia en la especificación.
- Copilot escribió `criteria.met` como el número 9. El control de trazabilidad necesita la lista de identificadores y dejó ambos tickets sin evaluar. El 9/9 de la tabla procede de otra comprobación, aplicada directamente al código. La decisión de bloqueo se mantiene también por los dos requisitos.

## Protocolo y límites

- Tres repositorios aislados sin remotos desde Barista `dd51c4fcd7868f10fb3000c419e6efa50afdf38c`. Dos tickets integrados por anfitrión, dos implementadores en paralelo y once roles. Claude Code 2.1.302, Copilot CLI 1.0.127 y Codex CLI 0.160.0 con esfuerzo medio. Se utilizaron los adaptadores de ALDC con permisos restringidos en el laboratorio.
- El requisito original tiene SHA-256 `397805ad2e52a19338a4c39d2485b4a5c346cc6748bacca12aa6dbf93bc86e54` y la especificación aprobada `f447964afb16aea398698c9ab01729ddb63aff071832c01ec5748b08110c316c`. Los criterios de los tickets son propios de cada corte.
- BCQuality 1.9.0 permaneció intacto. Se contrastaron 1 286 archivos antes y después, excluyendo marcadores temporales de uso. La huella agregada SHA-256 fue `3e3826a7fbbaa82e89b79da92a161ba6b3a365424a22757d3fa4dc30c2f59a28`. La revisión propia del proveedor se guardó aparte.
- Se reconstruyeron los textos de los lotes, se cotejaron las huellas de las peticiones del adaptador y de las respuestas y se comprobó cada cita y referencia contra la instalación y la entrega. Se recalculó la decisión de coherencia en cada repositorio. Estos controles permiten verificar la evidencia, sin medir la comprensión del modelo.
- El directorio inicial de tickets faltaba en el laboratorio. Claude reanudó el trabajo tras una interrupción y Copilot repitió el corte. ALDC ya crea el directorio antes de invocar ese rol. Los tiempos incluyen la recuperación y la ejecución simultánea. El consumo registrado de Claude en la fábrica fue de 4,04 USD, con una llamada sin telemetría. Copilot registró 391,50 créditos. Las pruebas adicionales por dominio consumieron 0,92 USD de Claude y 242,30 créditos de Copilot, incluidos los bloqueos. Codex no facilitó una cifra de coste comparable.
- Verificación L1 con aldc-verify, compilador AL 18, símbolos BC 28 y CodeCop. No se ejecutaron pruebas en un tenant ni pruebas AL de ejecución, conforme a DEC-01. Los paquetes de aplicación sirven para evaluación. No se desplegó ni publicó ninguna entrega.

## Pruebas y material de evaluación

Se registraron 293 pruebas distintas aprobadas y dos omitidas porque PowerShell 7 está disponible. Se corrigieron y repitieron las dos comprobaciones de fábrica que aún esperaban el inventario de dominios y los roles anteriores. Se contabiliza el último resultado por caso. Las comprobaciones de sincronización de Claude Code, Copilot CLI y Codex no detectaron diferencias.

El paquete de evidencias incluye el panel HTML autónomo, el CSV, los informes de fábrica, las pruebas separadas por dominio, los bloqueos anteriores, las respuestas de los lotes, las comparaciones de huellas, la compilación, los parches y el manifiesto SHA-256. Se han omitido identificadores de sesión y rutas personales en las copias destinadas a consulta. Las huellas de ejecución se calcularon sobre los originales. El manifiesto corresponde a las copias incluidas. Los scripts de laboratorio dependen de los repositorios locales, las herramientas instaladas y las rutas de referencia de las rondas anteriores.
