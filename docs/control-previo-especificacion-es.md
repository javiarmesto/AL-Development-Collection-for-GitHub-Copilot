# P2 · Coherencia antes de aprobar la especificación

[English](control-previo-especificacion.md) · **Español**

ALDC contrasta el encargo original con el borrador antes de presentarlo para aprobación. Si la fábrica recibe una especificación con requisitos trazables sin informe previo, ejecuta el mismo control antes de compilar, investigar o cortar tickets. Si encuentra un informe fallido, alterado o desactualizado, exige repetir el control explícitamente. Un resultado favorable permite pedir aprobación. La aprobación sigue correspondiendo al flujo humano o a su autorización previa.

## Ejecutar desde la raíz del proyecto

Conserva el original en `request.md` junto a `<req>.spec.md` o indica la ruta independiente del ticket en ambos comandos. El ejemplo utiliza la distribución multianfitrión de ALDC 6. Sustituye `$aldc` por su directorio raíz y selecciona `claude`, `copilot` o `codex`. Las llamadas al modelo generan consumo y envían el requisito y la especificación al anfitrión elegido.

```powershell
$aldc = 'C:\ruta\ALDC\claude-plugin'
$cliente = 'codex'
$plan = 'cronus-042'
$original = 'Requerimientos/TICKET-CRONUS-2026-042.md'
$opciones = @()
if ($cliente -eq 'codex') { $opciones = @('--budget', 'unmetered') }
node "$aldc/tools/factory/factory.js" $plan --step preflight --host $cliente --project . --request $original @opciones
if ($LASTEXITCODE -ne 0) { throw 'Revisar el bloqueo antes de aprobar' }
node "$aldc/tools/tickets/trace.js" gate $plan --project . --request $original --json
if ($LASTEXITCODE -ne 0) { throw 'La especificación no está lista' }
```

La distribución multianfitrión usa `.claude/plans` de forma predeterminada. El paquete nativo de Codex utiliza `.agents/plans` salvo que `plans.root` indique otra ubicación.

El segundo comando comprueba la evidencia local sin consumir otra llamada. Los resultados del primer comando son `ready-for-approval` o `blocked`. Una ejecución completa se sigue lanzando sin `--step` tras la aprobación. La versión nativa de Copilot CLI utiliza `tools/` y el paquete nativo de Codex guarda las herramientas bajo `skills/aldc/scripts/`. Para la fábrica completa de Codex utiliza la distribución multianfitrión con `.claude/plans`.

## Qué exige el control

1. El encargo y la especificación deben ser independientes. Cada fila `REQ-NN` debe identificar petición, fuente y criterios de aceptación. Los criterios se escriben en líneas `- AC-NN: texto observable`. Un identificador sin texto impide evaluar la revisión.
2. Una decisión humana pendiente sin valor predeterminado bloquea el proceso. Con BCQuality disponible, ALDC consulta `al-knowledge` sobre los primeros requisitos, hasta el límite `bcquality.questions` de `crew.json`. El valor predeterminado es tres. Las consultas se guardan en una carpeta `preflight-knowledge-*`, separadas de la investigación posterior. Las respuestas son orientación y su evidencia de lectura es declarada. Desactivar el proveedor con `--bcquality off` mantiene la comprobación de cobertura.
3. Un rol independiente de solo lectura clasifica todas las líneas con letras o números del ticket. Puede separar varias obligaciones en la misma línea. Debe distinguir las observaciones de las peticiones y contrastar las condiciones, los valores implícitos, los efectos observables, las exclusiones y la entrega documental.
4. ALDC valida las citas literales, el enlace entre REQ y AC y el texto del criterio. Comprueba que cada línea tenga clasificación y que cada requisito tenga origen. Si el número de línea es erróneo, solo se permite localizar una cita de al menos 20 caracteres con una única coincidencia literal al normalizar espacios. `reportedLine` conserva el número original. Un error estructural admite un reintento limitado a las líneas afectadas cuando pueden identificarse. Una carencia funcional válida bloquea sin reintentar para buscar una aprobación.
5. `<req>-preflight.json` contiene las observaciones, las lagunas, los errores de estructura, las huellas SHA-256 y los intentos. El control local recalcula las referencias y la decisión. Una modificación sustantiva exige una nueva revisión. Solo se ignoran los campos de cabecera `**Status:**` y `**Approval:**` en las diez primeras líneas y las diferencias CRLF/LF de la especificación al pasar de borrador a aprobado. Una vez iniciado el desarrollo, la comprobación final conserva las huellas completas.
6. Si hay observaciones `missing`, `partial` o `conflict`, devuelve el borrador a especificación. Resuelve con el responsable las exclusiones, decisiones o ambigüedades. No cambies la petición para eludir un bloqueo. Vuelve a ejecutar el control tras revisar el borrador. El informe anterior se conserva.

## Límites

El modelo evalúa el significado. El código puede comprobar los enlaces y la evidencia textual, pero no demostrar que el modelo separó todas las obligaciones de una misma frase. Los informes locales no son firmas digitales. Las peticiones que excedan el límite portátil de 27 000 caracteres estimados, incluido el contrato y las comillas adicionales, se detienen antes de enviar una revisión truncada. Los planes históricos sin petición ni filas REQ ni informe previo conservan el flujo anterior. Para un encargo nuevo se requiere el original.

P2 no ejecuta AL ni exige resultados de pruebas todavía. El [control de cierre](control-coherencia-es.md) sigue contrastando el encargo, la versión aprobada, los tickets, las pruebas y el código entregado.

[Resultados de CRONUS-042](cronus-042-p2.md)
