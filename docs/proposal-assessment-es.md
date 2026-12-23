# Evaluar una propuesta sin aprobar

[English](proposal-assessment.md)

El ejecutor de este repositorio y el ZIP de la versión 6.3.1 admiten Claude Code, GitHub Copilot CLI y Codex. El archivo publicado originalmente como 6.1.0 Public Preview es anterior a este comando. La evaluación termina en una decisión humana. No formaliza la arquitectura, crea tickets, compila, instala aplicaciones ni cambia aprobaciones.

## ¿Qué significa «mis tickets»?

Ana crea un ticket abierto y se lo asigna a Leo. Si el equipo elige **responsable actual**, Leo debe verlo y Ana no. Si elige **creador**, ocurre lo contrario. Pide al responsable de negocio que decida y conserva ambos usuarios en la prueba de aceptación. Comprueba los permisos por separado.

![La factoría revisa el proyecto y las lecturas de BCQuality. Tú decides si filtrar por creador o por responsable.](assets/images/aldc-6-1-1-proposal-es.svg)

## Qué probamos con la descarga pública

Instalamos ALDC 6.1.1 en perfiles independientes de Claude Code 2.1.302, GitHub Copilot CLI 1.0.127 y Codex CLI 0.160.0. Cada cliente detectó BCQuality 1.11.0, validó un índice de 587 artículos y reanudó la fase local de entorno. Esta prueba se limitó a la instalación y las comprobaciones locales, sin llamadas a modelos ni ejecución en Business Central.

[Instalación](aldc-6-3-es.md) · [Pruebas del paquete en GitHub Actions](https://github.com/javiarmesto/ALDC-AL-Development-Collection/actions/runs/50263173225)

## Comprobaciones locales

Se necesita Node 20 o posterior, una instalación de confianza de BCQuality con el validador de conocimiento y el diseño experimental (probado con 1.11.0), Python 3 con jsonschema y PowerShell 7. Configura ALDC_PYTHON para elegir un intérprete distinto de python en Windows o python3 en otros sistemas. Instala el plugin ALDC y sus dependencias en la CLI elegida. Reserva un directorio privado fuera del proyecto por requisito y anfitrión.

~~~powershell
$runner = (Resolve-Path .\claude-plugin\tools\factory\factory.js).Path
$project = (Resolve-Path C:\work\sample).Path
$env:BCQUALITY_HOME = (Resolve-Path C:\tools\bcquality).Path
$client = 'codex'  # claude, copilot o codex
$dir = "C:\work\assessment\sample-$client"
$common = @('sample','--host',$client,'--project',$project)
node $runner @common --step inventory
$proposal = $common + @('--step','proposal','--request','proposal.md','--out',$dir)
node $runner @proposal --through environment
~~~

Ambos comandos funcionan sin llamar a un modelo. El inventario lee declaraciones AL y manifiestos. Separa los números sin usar en ningún tipo, los disponibles por tipo y los que aún no ha reservado ningún ticket del requisito. AL puede reutilizar un número en tipos distintos. Los tickets paralelos requieren reservas numéricas disjuntas. Revisa símbolos, objetos generados y rangos externos antes de asignar IDs. El nombre de un paquete no demuestra su compatibilidad. El informe de entorno registra los símbolos, los requisitos del validador y la disponibilidad de los comandos de verificación y pruebas.

## Comparar BCQuality entre clientes

El ejecutor de 6.3.1 permite comparar instalaciones sin llamar a modelos. Abre otra consola sin `BCQUALITY_HOME` ni `ALDC_FACTORY_PLUGIN_DIRS` para comprobar el proveedor propio de cada cliente. El ejemplo toma como referencia una instalación de Claude Code ya verificada. Para evaluar una actualización, conserva la huella **antes** de cambiar el proveedor.

~~~powershell
$baseline = node $runner --step probe --host claude --project $project | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or !$baseline.health.fingerprint) { throw 'Referencia de BCQuality no disponible' }
$pin = $baseline.health.fingerprint
foreach ($hostName in 'claude','copilot','codex') {
    node $runner --step probe --host $hostName --project $project --expect-bcquality $pin
    if ($LASTEXITCODE -ne 0) { throw "BCQuality diferente ($hostName)" }
}
~~~

`health.sourceSnapshot` identifica los artículos Markdown de las capas activas en disco. `health.fingerprint` incluye también la versión del proveedor, las capas, las habilidades desactivadas, los ejemplos, las habilidades, los esquemas y las herramientas. Se usan rutas relativas y los bytes de los archivos. Se excluyen los índices generados, las fechas y las cachés del cliente. Comprueba por separado `health.index`, `health.warnings` y `health.duplicates`. Un valor nulo en duplicados indica que no se pudo evaluar el registro. Las huellas permiten comparar contenidos. La calidad de la revisión requiere otra prueba.

El sondeo habitual es informativo. Al indicar una huella, la ausencia del proveedor o una diferencia devuelve el código 1. Una huella incorrecta en formato devuelve 3. Evalúa los cambios en un perfil aislado antes de reemplazar la referencia. El sondeo no instala ni actualiza proveedores.

Una propuesta completa comprueba los archivos de diseño experimental, el esquema, PowerShell y Python antes de gastar en consultas. `--through environment` sigue informando de los requisitos pendientes. Se pueden hacer evaluaciones parciales y revisiones de código sin diseño. Si cambia el contenido del proveedor, empieza de nuevo en otra carpeta `--out`.

## Ejecución con modelos

Usa el siguiente comando solo tras decidir el consumo. Codex requiere aceptar explícitamente el coste sin medición monetaria. Los otros adaptadores utilizan estimaciones en USD y los límites del proveedor. El presupuesto predeterminado es de 10 USD acumulados entre reanudaciones. En Copilot el límite es aproximado. Consulta el consumo real en cada proveedor.

~~~powershell
$budget = if ($client -eq 'codex') { 'unmetered' } else { '10' }
node $runner @proposal --resume --through feature --budget $budget --hours 1 --minutes 30
~~~

Configura ALDC_FACTORY_MODEL antes de empezar para seleccionar un modelo disponible. En pruebas aisladas de Claude o Copilot, ALDC_FACTORY_PLUGIN_DIRS admite una lista de directorios de plugins con el separador del sistema operativo. Incluye aldc-verify para Claude y utiliza la misma raíz de BCQuality en todas las fases. Mantén BCQuality fuera de la aplicación. La propuesta se procesa como datos. Utiliza un proyecto de confianza y comprueba sus hooks antes de llamar a un modelo.

| Última fase | Resultado |
| --- | --- |
| environment | Copia del requisito e inventario |
| questions | Entre una y tres preguntas sobre AL |
| knowledge | Consultas de al-knowledge con verificación independiente |
| architect | Alternativas, riesgos, referencias y decisiones pendientes |
| feature (predeterminada) | Informe experimental de al-feature-design y decisión humana |

Si iniciaste una propuesta con una versión anterior que no registraba la huella del proveedor, utiliza otra carpeta de salida. Consulta proposal-run.json para ver el estado, los directorios por fase, los límites, el consumo y los errores. Para reanudar una ejecución pausada o bloqueada, vuelve a utilizar los mismos argumentos con --resume. Corrige las dependencias ausentes antes de reintentar. Se verifican el requisito, el inventario, los archivos y los hashes de artículos de las etapas terminadas. Si cambian las entradas se necesita un directorio nuevo. --hours limita cada ejecución. El plazo por llamada parte de diez minutos, o quince en diseño, y se duplica al repetir hasta el máximo de --minutes. Un error de esquema en una consulta con lecturas completas admite un único reintento automático de esa pregunta, con nuevas lecturas. El primer intento se conserva en `knowledge/first/`. Si la fase queda bloqueada, `--resume` vuelve a ejecutar la fase pendiente completa. Un diseño fallido puede generar una llamada correctiva. Conserva los intentos para auditoría.

Solo se aceptan lecturas completas de herramientas con éxito. Se comparan los bytes UTF-8 y se admite la conversión reversible de saltos de línea. La lista de citas declarada por el modelo es insuficiente. Las respuestas parciales mantienen cuestiones abiertas. Para el diseño se verifican el esquema, el requisito, el registro, los archivos citados y el conversor oficial. Las fuentes sin enlace a un elemento quedan señaladas para revisión. Una corrección puede añadir referencias ausentes a una copia derivada. Una lectura incompleta requiere nuevas pruebas de lectura. Se conserva el informe original.

Tras aceptar el alcance, sigue el flujo ordinario de arquitectura y especificación, el [control previo](control-previo-especificacion-es.md) y la revisión final. Los puntos de reanudación no conceden aprobación.
