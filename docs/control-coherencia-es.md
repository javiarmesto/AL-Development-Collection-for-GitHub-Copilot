# Control de coherencia del requisito

[English](control-coherencia.md) · **Español**

ALDC 6.0.16 · Claude Code, Copilot CLI y Codex

[Resultados de la prueba con CRONUS-042](coherencia-cronus-042.md)

La fábrica comprueba por separado la conformidad con la especificación y la cobertura del encargo. Una compilación correcta, una revisión aprobada o un ticket integrado no acreditan por sí solos que el solicitante vaya a obtener el comportamiento pedido.

## Entrada y reanudación

El control se activa en la fábrica cuando hay filas REQ en la especificación, se proporciona `--request` o existe `request.md` dentro del plan. Para esos casos se necesitan las dos fuentes. Si falta el original, está vacío, coincide con la especificación o faltan filas trazables, la fábrica se detiene antes de gastar una llamada a modelo. Los planes antiguos sin filas REQ ni original conservan su ejecución anterior y registran el control como `not-run`.

Conserva el documento del solicitante. Pasa su ruta con `--request` o guarda una copia en `<plans.root>/<req>/request.md`. El comando siguiente consume cuota y crea commits locales. Usa una aplicación de prueba con la especificación aprobada y el anfitrión elegido.

```powershell
$req = 'cronus-042'
$original = 'Requerimientos/TICKET-CRONUS-2026-042.md'
$factory = Join-Path $aldc 'tools/factory/factory.js'
$control = Join-Path $aldc 'tools/factory/coherence.js'
# Ejecutar solo la variante deseada en cada copia del proyecto
node $factory $req --project . --host claude --request $original
node $factory $req --project . --host copilot --request $original
node $factory $req --project . --host codex --request $original --budget unmetered
```

El ejecutor registra la ruta y las huellas SHA-256 del encargo y la especificación en `factory-run.json`. Al crear los tickets compara los criterios de una línea con formato `- AC-NN: texto` de la especificación y su copia, permitiendo añadir referencias REQ al final. Para otros formatos compara los identificadores y delega la comparación semántica en el validador. Tras validar los tickets fija también la huella de `tickets/criteria.md`. Una reanudación reutiliza esas referencias. Si se detecta una edición, conserva el cambio para inspección, detiene el flujo y deja el motivo en `blocked.md`. Para continuar, recupera los documentos aprobados. Si hay una decisión de negocio nueva, crea una nueva revisión aprobada del plan con su propio identificador y documentos.

## Qué hace cada comprobación

1. El revisor contrasta la implementación con los criterios. El ejecutor toma una instantánea del commit, los archivos AL y los manifiestos, incluidos archivos nuevos visibles para Git. La matriz enlaza requisitos, criterios, tickets, revisión y ejecución de pruebas.
2. El validador parte del documento original. Divide los enunciados compuestos, revisa entradas, inicialización, límites, correspondencia de identidades, persistencia y resultado visible. Cita el texto original y el código y busca obligaciones sin fila REQ.
3. El control determinista exige una fila por requisito, cobertura de los criterios, tickets terminados, evidencia concreta y coincidencia de las citas con sus archivos. Ignora los totales declarados al decidir el resultado. Una contradicción, una cobertura parcial, un requisito sin cubrir, una comprobación exclusivamente manual pendiente o una obligación sin asignar bloquean el cierre.
4. Si el único problema es una contradicción de código que el validador identifica como corregible dentro de las rutas AL integradas, puede haber un intento de corrección. La fábrica vuelve a compilar según los comandos configurados y repite la revisión, la matriz y la validación. Un cambio de diseño, un dato de negocio desconocido o una modificación de los criterios no se resuelven cambiando el contrato durante la implementación.
5. Antes de cerrar vuelve a comprobar las huellas. Un bloqueo de coherencia deja el detalle por requisito en `<req>-coherence.json` y, si el rol de informes tiene presupuesto y devuelve texto, una explicación en `<req>-blocked-report.md`. Este informe nunca equivale a `<req>-complete.md`.

## Verificación independiente

En la misma copia de trabajo y con los mismos documentos, se puede comprobar la entrega otra vez sin invocar un modelo.

```powershell
node $control verify $req --project .
```

El código de salida 0 significa que las evidencias del control siguen siendo válidas. El código 1 identifica un bloqueo, datos ausentes o una entrega que ha cambiado. Consulta la validación y el archivo de coherencia para distinguir los motivos.

En una ejecución interactiva sin el ejecutor, usa `node $control snapshot $req --project . --request $original` después de integrar y antes de la revisión independiente. Guarda la revisión, genera la matriz y guarda la validación según el [contrato](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/claude-plugin/docs/templates/validation-contract.md). Ejecuta `node $control check $req --project .` y finalmente `verify`. Tras cualquier corrección vuelve a obtener evidencia independiente contra el código corregido.

## Límites

El modelo juzga el significado de las cláusulas y del código. El control mecánico verifica enlaces, citas y vigencia. No garantiza que un modelo haya descubierto toda ambigüedad, ni sustituye la prueba funcional en Business Central. Las huellas detectan cambios con respecto al estado registrado localmente. No son una firma externa de aprobación. La ejecución de tests tiene su propio estado. El valor `not-run` nunca debe interpretarse como una prueba superada.
