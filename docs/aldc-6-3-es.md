# ALDC 6.3.1

**6.3.1 estable** · Compara el contenido de BCQuality entre clientes, detecta proveedores duplicados y comprueba los requisitos de diseño antes de iniciar una propuesta completa. [Verifica una referencia sin consumir presupuesto de modelos](proposal-assessment-es.md#comparar-bcquality-entre-clientes).

La factoría comprueba los permisos y las evidencias antes de cerrar una entrega en cualquiera de los tres clientes. Una tabla declarada temporal queda fuera del control de datos. Una variable temporal sobre una tabla persistente conserva ese control.

La compilación por proyecto y variante se configura con `aldc.build.json`. Para acreditar la ejecución AL, el comando de pruebas debe emitir casos `ALDC-RESULT` vinculados al ticket y al criterio. Las pruebas antiguas que carecen de las nuevas huellas deben repetirse. Consulta `claude-plugin/docs/verification-evidence.md` en el ZIP. El contraste opcional de paquetes requiere Python 3.9 o posterior y un adaptador que genere el archivo en la ruta de esta ejecución.

[English](aldc-6-3.md) · **Español**

**Claude Code · GitHub Copilot CLI · Codex CLI**

El plugin `aldc` ofrece una factoría multirrol para desarrollar extensiones AL de Microsoft Dynamics 365 Business Central. Cada cliente usa su propio modelo y permisos. Los tres utilizan el mismo motor, el mismo formato de tickets y los mismos controles sobre la entrega.

[Resultados de la prueba con modelos reales](cronus-042-regenerado-es.md) · [Guía de Codex](codex-6-es.md) · [Migración de Copilot Chat (EN)](migrate-from-5.3.md)

[Ver la infografía de la factoría](assets/images/aldc-6-1-es.svg)

## Qué cambia

1. **Antes de aprobar**. Guarda el requisito original y redacta la especificación. Si BCQuality está disponible, ALDC puede consultar `al-knowledge` para fundamentar el diseño. P2 compara cada obligación con un criterio verificable. Una omisión o una respuesta inválida detiene el flujo.
2. **Durante el desarrollo**. Tras la aprobación, el conductor divide el trabajo en tickets. Los implementadores trabajan en paralelo en directorios Git separados. El integrador reúne los cambios y registra los resultados de compilación y pruebas disponibles.
   Si ALDC Verify registra un error de compilación en un ticket, el integrador rechaza los cambios. Terminar los reintentos o perder el historial al cambiar de directorio no elimina el bloqueo. El ticket necesita una nueva compilación correcta.

3. **Antes de entregar**. La revisión contrasta los artículos seleccionados con el código. Un validador independiente comprueba el requisito, la especificación y la entrega cuando la revisión lo permite. Si falla un control, consulta `blocked.md`. La persona responsable decide si acepta la rama. No hay publicación automática en Business Central.

[**▶ Probar la demo**](https://javiarmesto.github.io/ALDC-AL-Development-Collection/factory-demo-es/) · Del requisito a la revisión de la entrega en seis etapas, con datos simulados.

**Riesgo conocido de dependencias (23 de diciembre de 2026).** El plugin mantiene `al-mcp-server@2.5.0` para los símbolos AL. Al resolver sus dependencias, npm señaló cuatro paquetes con severidad moderada (`al-mcp-server`, `glob`, `minimatch` y `stream-json`). Los cuatro paquetes agrupan seis avisos de origen. npm no ofrecía una corrección automática. Revisa el [paquete del proveedor](https://www.npmjs.com/package/al-mcp-server/v/2.5.0) antes de habilitar el servidor. Usa datos de confianza en un perfil aislado.

| Paquete resuelto | Severidad | Origen según npm |
|---|---|---|
| `al-mcp-server@2.5.0` | Moderada | Por `glob` y `stream-json` |
| `glob@11.1.0` | Moderada | [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), por `minimatch` |
| `minimatch@10.2.6` | Moderada | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) |
| `stream-json@1.9.1` | Moderada | [GHSA-528h-pc64-c93x](https://github.com/advisories/GHSA-528h-pc64-c93x), [GHSA-hqr4-qq8f-hg3x](https://github.com/advisories/GHSA-hqr4-qq8f-hg3x), [GHSA-mjw6-4jj6-33hc](https://github.com/advisories/GHSA-mjw6-4jj6-33hc) |

**Consulta de símbolos sin conexión.** El servidor arranca mediante `npx`. Con la caché vacía y npm en modo sin conexión, la prueba aislada devolvió `ENOTCACHED`. Revisa el aviso de dependencias antes de habilitarlo. Para trabajar sin conexión, prepara el paquete aprobado y sus dependencias en la caché de npm que use el cliente. Con el paquete en caché, una prueba local independiente encontró la tabla 18 (Customer) en los símbolos BC28 del proyecto. El compilador AL puede usar `.alpackages` aunque el servidor MCP no esté conectado.

## Prueba local desde el ZIP

[Descargar el ZIP](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/download/aldc-v6.3.1/aldc-6.3.1.zip) · [SHA-256](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/download/aldc-v6.3.1/aldc-6.3.1.zip.sha256) · [Versión estable 6.3.1](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/tag/aldc-v6.3.1)

Usa Git, Node.js 20 o posterior, una CLI instalada y una copia de prueba de una extensión AL. Las instrucciones se han ensayado en Windows. Desde la carpeta de descarga, comprueba los dos archivos con PowerShell.

```powershell
$zip = 'aldc-6.3.1.zip'
$expected = ((Get-Content "$zip.sha256" -Raw).Trim() -split '\s+')[0]
if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $expected) { throw 'El SHA-256 no coincide' }
```

Tras verificar la suma y extraer el ZIP, abre PowerShell en la carpeta que contiene `.claude-plugin` y `claude-plugin`. Un catálogo local puede seguir leyendo esa ruta directamente. No la borres mientras esté en uso.

```powershell
$repo = (Get-Location).Path
$aldc = Join-Path $repo 'claude-plugin'
(Get-Content "$aldc/.claude-plugin/plugin.json" -Raw | ConvertFrom-Json).version
```

El resultado debe ser `6.3.1`. Si tienes otro catálogo llamado `aldc-marketplace`, empieza con un perfil aislado o revisa el origen antes de reemplazarlo. Elige un solo cliente para la primera prueba.

### Claude Code

```powershell
claude plugin marketplace add microsoft/BCQuality
claude plugin marketplace add "$repo"
claude plugin install aldc@aldc-marketplace
claude plugin list
```

Si Claude devuelve `EPERM` al renombrar la caché del catálogo de BCQuality en Windows, puedes registrar una copia local. En un perfil de prueba limpio sustituye el primer comando por los siguientes y continúa con `claude plugin marketplace add "$repo"`. Elige una carpeta nueva, fuera del ZIP, y mantenla en su sitio.

```powershell
$bq = Join-Path (Split-Path -Parent $repo) 'BCQuality'
git clone --depth 1 https://github.com/microsoft/BCQuality.git "$bq"
if ($LASTEXITCODE -ne 0) { throw "No se pudo obtener BCQuality" }
claude plugin marketplace add "$bq"
```

Claude resuelve las dependencias `aldc-verify` y `bcquality`. Reinicia la sesión y verifica `aldc` 6.3.1.

### GitHub Copilot CLI

```powershell
copilot plugin marketplace add "$repo"
copilot plugin install aldc@aldc-marketplace
copilot plugin install javiarmesto/aldc-verify-plugin
copilot plugin marketplace add microsoft/BCQuality
copilot plugin install bcquality@bcquality
copilot plugin list
```

Instala las dependencias por separado. Comprueba que `aldc` 6.3.1 está activo y que `aldc-verify` es 0.4.3 o posterior. En Windows, la versión 0.4.2 puede bloquear los comandos de Copilot CLI antes de compilar. La CLI probada admite la instalación directa de `aldc-verify` con un aviso de retirada futura. El plugin principal se instala desde el catálogo. Mantén `aldc-cli` 5.3.0 desactivado para evitar instrucciones y agentes duplicados. Si ya hay un proyecto de Copilot Chat, consulta la guía de migración antes de inicializar.

### Codex CLI

```powershell
codex plugin marketplace add "$repo"
codex plugin add aldc@aldc-marketplace
codex plugin list --marketplace aldc-marketplace --json
```

Para usar BCQuality en un perfil de Codex sin esa dependencia, añade su catálogo e instala el plugin. Si ya tienes una copia registrada, comprueba el origen antes de añadir otro.

```powershell
codex plugin marketplace add microsoft/BCQuality
codex plugin add bcquality@bcquality
```

Comprueba la versión y los permisos efectivos. Revisa los hooks y la disponibilidad de BCQuality, ALDC Verify y los servidores MCP en ese perfil. El paquete `aldc-codex` 5.x sigue siendo una distribución independiente. Consulta la [instalación aislada y verificación](codex-6-es.md) antes de autorizar una ejecución. La fábrica de Codex exige aceptar explícitamente `--budget unmetered` porque la CLI no informa del coste monetario. Un límite de tiempo no garantiza un coste máximo.

## Primera comprobación sin modelo

En la misma ventana selecciona `claude`, `copilot` o `codex`. Sustituye la ruta por la de tu copia de prueba, fuera de la carpeta de distribución.

```powershell
$client = 'codex'
$app = (Resolve-Path 'C:\ruta\mi-extension').Path
node "$aldc/tools/factory/factory.js" demo --step probe --host $client --project "$app"
```

`available` indica que la factoría localizó BCQuality. `not-available` señala la causa. Esta consulta no ejecuta una revisión. Para configurar el proyecto en Claude Code o Copilot CLI usa `/aldc:al-initialize` y revisa las acciones propuestas. En Codex, previsualiza `node "$aldc/scripts/init.js" --host codex --project "$app"` antes de aplicar cambios.

Elige un cambio pequeño y conserva el ticket original en `.claude/plans/demo/request.md` y el borrador en `.claude/plans/demo/demo.spec.md`. Una vez autorizado el consumo del modelo, ejecuta [P2](control-previo-especificacion-es.md). En Codex, usa también el presupuesto explícito indicado en su guía. No cambies la especificación aprobada para silenciar un fallo de entrega. Para cambiar de anfitrión detén la ejecución activa, conserva el mismo checkout y revisa las decisiones y resultados antes de reanudar.

Si el alcance está pendiente de aprobación, consulta la [guía de evaluación de propuestas](proposal-assessment-es.md) para probar el flujo de 6.3.1.

## Si trabajas con Copilot Chat en VS Code

La [extensión AL Development Collection](https://marketplace.visualstudio.com/items?itemName=JavierArmestoGonzalez.al-development-collection) ofrece Project Manager y ALDC Visor desde 5.4.0. La revisión 5.4.1 conserva esas funciones y el mismo toolkit 5.3.0. Si ya usas el toolkit 5.3.0 basta con actualizar la extensión para usar estas vistas.

Abre `AL Collection: Open Project Manager` y consulta la edición del proyecto. Puedes seguir los planes del plugin desde Visor sin migrar. Para adoptar la factoría en Copilot CLI guarda los cambios, previsualiza el traslado con `Preview the move` y [revisa los pasos de recuperación (EN)](migrate-from-5.3.md). Copilot Chat sigue su propio ciclo de mantenimiento.

## Cobertura de la revisión y pruebas locales

Consulta la matriz de cobertura del informe de BCQuality. La factoría clasifica los dominios sin artículos preseleccionados, registra las exclusiones justificadas y envía a especialistas los casos aplicables o dudosos por lotes. Si un especialista no encuentra artículos aplicables, debe justificarlo y no declarar hallazgos para que el dominio figure como `not-applicable`. La falta de evidencia bloquea la aprobación. Cada artículo seleccionado sigue exigiendo su propio dictamen.

Si la clasificación amplia no produce exclusiones válidas, Copilot CLI pide una decisión explícita antes de continuar. Claude Code repite una vez la clasificación que no se pudo utilizar. Si vuelve a fallar, registra una revisión completa. Cuando se agota la cuota, la factoría deja de enviar llamadas al modelo.

Para simular pruebas locales, instala AL Runner v3 por separado. Asigna a `ALDC_AL_RUNNER` la ruta absoluta del ejecutable y a `ALDC_AL_RUNNER_CACHE` la de una caché local ya preparada. Crea `aldc.al-test.json` en el proyecto con el [ejemplo de perfil](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/aldc-v6.3.1/claude-plugin/skills/al-test/SKILL.md). Invoca `al-test` explícitamente o añade `--al-runner aldc.al-test.json` al comando de la factoría. Consulta por separado la simulación, la compilación y los resultados de ejecutar pruebas en Business Central.

## Prueba de la factoría

Para 6.3.1, los tres clientes locales resolvieron el mismo contenido de BCQuality 1.11.0. El sondeo contó 589 artículos, 33 dominios de revisión y un dominio de diseño con 14 artículos. Las cifras corresponden a la [revisión probada del proveedor](https://github.com/microsoft/BCQuality/commit/1fee36f98688c11fd9067b00fcb597804ae8023e). Pueden variar según las capas y la revisión instaladas.

Otra copia que declaraba la versión 1.11.0 tenía solo 573 artículos. La comprobación de la huella rechazó la diferencia y una propuesta completa se detuvo antes de la primera pregunta porque faltaba el diseño. Esta actualización se comprobó sin usar modelos ni una instancia de Business Central.

Al actualizar un catálogo local, comprueba el origen tanto en los ajustes del cliente como en el registro del catálogo. Abre otra sesión y verifica desde qué carpeta se carga. Si tienes una propuesta antigua sin huella de proveedor, conserva sus evidencias y usa una carpeta de salida nueva.

### Ensayo anterior de 6.3.0 con modelo

La [candidata](https://github.com/javiarmesto/ALDC-AL-Development-Collection/commit/5a1dd865aeaf2f72594aea17239dc0b7cfffbbb2) completó un caso sintético de dos tickets con Claude Code y `claude-sonnet-5-5`. Bloqueó un borrador incoherente, aceptó su corrección y superó ocho controles independientes en 11 min 31 s. La CLI indicó 5,86 USD por 28 llamadas. La medición corresponde a un único ensayo.

Las dos revisiones registraron los 34 dominios de BCQuality 1.11.0. Intervinieron cuatro especialistas por pasada. La matriz final recogió un dominio revisado, 32 no aplicables con justificación y uno de diseño. Los cuatro artículos seleccionados recibieron dictamen.

La aplicación y las pruebas compilaron con símbolos de BC28. AL Runner superó tres de tres simulaciones antes y después de la corrección. No hubo despliegue ni ejecución en Business Central. Las comprobaciones de esta candidata en Codex y Copilot CLI se hicieron sin modelo. Sus ensayos anteriores con modelos reales corresponden a otras revisiones.

## Alcance y límites

- **La evaluación histórica CRONUS-042 corresponde a la rama de desarrollo de 6.0.16.** Las tres entregas de CRONUS-042 compilaron y cada una acreditó 60 artículos. Las tres quedaron bloqueadas antes de la aceptación. Las pruebas de instalación del paquete 6.1.0 se registran por separado.
- La auditoría inicial fue parcial. Los controles de entrega todavía pueden pedir referencias AL para evidencias documentales. No se verificaron los resultados de interfaz en una instancia de Business Central ni se ejecutó una revisión certificada de BCQuality.
- Prueba los permisos, el acceso a símbolos, la migración y el presupuesto en un entorno aislado. Revisa los comandos de compilación y pruebas del proyecto antes de autorizar la factoría. No uses credenciales de producción para evaluar el plugin.
