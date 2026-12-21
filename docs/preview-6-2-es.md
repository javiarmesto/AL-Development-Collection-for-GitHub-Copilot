# ALDC 6.2.1

**6.2.1** · El control previo valida cada evidencia aunque se repita la obligación. El selector de artículos conserva los términos cortos. Doctor reconoce el plugin compartido en los tres clientes. La verificación de entregas carga sin dependencias circulares.

La factoría comprueba los permisos y las evidencias antes de cerrar una entrega en cualquiera de los tres clientes. Una tabla declarada temporal queda fuera del control de datos. Una variable temporal sobre una tabla persistente conserva ese control.

La compilación por proyecto y variante se configura con `aldc.build.json`. Para acreditar la ejecución AL, el comando de pruebas debe emitir casos `ALDC-RESULT` vinculados al ticket y al criterio. Las pruebas antiguas que carecen de las nuevas huellas deben repetirse. Consulta `claude-plugin/docs/verification-evidence.md` en el ZIP. El contraste opcional de paquetes requiere Python 3.9 o posterior y un adaptador que genere el archivo en la ruta de esta ejecución.

[English](preview-6-2.md) · **Español**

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

**Riesgo conocido de dependencias (21 de diciembre de 2026).** El plugin mantiene `al-mcp-server@2.5.0` para los símbolos AL. Al resolver sus dependencias, npm señaló cuatro paquetes con severidad moderada (`al-mcp-server`, `glob`, `minimatch` y `stream-json`). npm no ofrecía una corrección automática. Revisa el [paquete del proveedor](https://www.npmjs.com/package/al-mcp-server/v/2.5.0) antes de habilitar el servidor. Usa datos de confianza en un perfil aislado.

| Paquete resuelto | Severidad | Origen según npm |
|---|---|---|
| `al-mcp-server@2.5.0` | Moderada | Por `glob` y `stream-json` |
| `glob@11.1.0` | Moderada | [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g), por `minimatch` |
| `minimatch@10.2.6` | Moderada | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) |
| `stream-json@1.9.1` | Moderada | [GHSA-528h-pc64-c93x](https://github.com/advisories/GHSA-528h-pc64-c93x), [GHSA-hqr4-qq8f-hg3x](https://github.com/advisories/GHSA-hqr4-qq8f-hg3x), [GHSA-mjw6-4jj6-33hc](https://github.com/advisories/GHSA-mjw6-4jj6-33hc) |

**Consulta de símbolos sin conexión.** El servidor arranca mediante `npx`. Con la caché vacía y npm en modo sin conexión, la prueba aislada devolvió `ENOTCACHED`. Revisa el aviso de dependencias antes de habilitarlo. Para trabajar sin conexión, prepara el paquete aprobado y sus dependencias en la caché de npm que use el cliente. Con el paquete en caché, una prueba local independiente encontró la tabla 18 (Customer) en los símbolos BC28 del proyecto. El compilador AL puede usar `.alpackages` aunque el servidor MCP no esté conectado.

## Prueba local desde el ZIP

[Descargar el ZIP](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/download/aldc-v6.2.1/aldc-6.2.1.zip) · [SHA-256](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/download/aldc-v6.2.1/aldc-6.2.1.zip.sha256) · [Versión estable 6.2.1](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/tag/aldc-v6.2.1)

Usa Git, Node.js 20 o posterior, una CLI instalada y una copia de prueba de una extensión AL. Las instrucciones se han ensayado en Windows. Comprueba el SHA-256 del archivo contra el fichero de sumas entregado y descomprime el ZIP en una carpeta estable. Abre PowerShell en la carpeta que contiene `.claude-plugin` y `claude-plugin`. Un catálogo local puede seguir leyendo esa ruta directamente. No la borres mientras esté en uso.

```powershell
$repo = (Get-Location).Path
$aldc = Join-Path $repo 'claude-plugin'
(Get-Content "$aldc/.claude-plugin/plugin.json" -Raw | ConvertFrom-Json).version
```

El resultado debe ser `6.2.1`. Si tienes otro catálogo llamado `aldc-marketplace`, empieza con un perfil aislado o revisa el origen antes de reemplazarlo. Elige un solo cliente para la primera prueba.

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

Claude resuelve las dependencias `aldc-verify` y `bcquality`. Reinicia la sesión y verifica `aldc` 6.2.1.

### GitHub Copilot CLI

```powershell
copilot plugin marketplace add "$repo"
copilot plugin install aldc@aldc-marketplace
copilot plugin install javiarmesto/aldc-verify-plugin
copilot plugin marketplace add microsoft/BCQuality
copilot plugin install bcquality@bcquality
copilot plugin list
```

Instala las dependencias por separado. Comprueba que `aldc` 6.2.1 está activo y que `aldc-verify` es 0.4.3 o posterior. En Windows, la versión 0.4.2 puede bloquear los comandos de Copilot CLI antes de compilar. La CLI probada admite la instalación directa de `aldc-verify` con un aviso de retirada futura. El plugin principal se instala desde el catálogo. Mantén `aldc-cli` 5.3.0 desactivado para evitar instrucciones y agentes duplicados. Si ya hay un proyecto de Copilot Chat, consulta la guía de migración antes de inicializar.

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

Si el alcance está pendiente de aprobación, consulta la [guía de evaluación de propuestas](proposal-assessment-es.md) para probar el flujo de 6.2.1.

## Si trabajas con Copilot Chat en VS Code

La [extensión AL Development Collection](https://marketplace.visualstudio.com/items?itemName=JavierArmestoGonzalez.al-development-collection) ofrece Project Manager y ALDC Visor desde 5.4.0. La revisión 5.4.1 conserva esas funciones y el mismo toolkit 5.3.0. Si ya usas el toolkit 5.3.0 basta con actualizar la extensión para usar estas vistas.

Abre `AL Collection: Open Project Manager` y consulta la edición del proyecto. Puedes seguir los planes del plugin desde Visor sin migrar. Para adoptar la factoría en Copilot CLI guarda los cambios, previsualiza el traslado con `Preview the move` y [revisa los pasos de recuperación (EN)](migrate-from-5.3.md). Copilot Chat sigue su propio ciclo de mantenimiento.

## Prueba local de ALDC 6.2.1

Se usaron tres perfiles aislados en Windows y el mismo proyecto sintético con símbolos BC28. La solicitud pedía dos funciones independientes para comprobar el signo de un entero y su pertenencia a un intervalo con límites incluidos. La primera especificación aceptaba el cero como positivo. Los tres clientes detectaron el conflicto antes de crear tickets. Cada uno evaluó ambos borradores en un intento por borrador. En la ejecución de referencia de 6.2.0, Codex necesitó dos intentos por borrador.

| Cliente | Modelo | Tickets integrados | Compilación AL | Simulaciones correctas |
|---|---|---:|---|---:|
| Claude Code 2.1.302 | Sonnet 5.5 | 2/2 | Correcta | 1.010 |
| GitHub Copilot CLI 1.0.125 | Sonnet 5.5 | 2/2 | Correcta | 1.010 |
| Codex CLI 0.179.0 | GPT-6.3 Astra (1) | 2/2 | Correcta | 1.010 |

(1) Codex usó el modelo seleccionado en su perfil mediante la CLI nativa. El registro de fábrica no acredita el identificador servido en cada llamada.

- En Copilot, el primer corte reformuló los criterios. El control de coherencia detuvo el trabajo. Se archivó ese corte y se repitió con una instrucción de copia literal. Se comprobó también el corte corregido con Claude y Codex. Ningún criterio aprobado cambió.
- Los tres clientes verificaron dos respuestas de BCQuality durante el control previo. Con el catálogo 1.11.0, el selector descartó la guía de códigos de barras para los cálculos y la recuperó ante un uso explícito de `Barcode Font Provider`. La revisión de Claude aplicó uno de seis artículos y descartó los otros cinco. En Codex y Copilot no hubo coincidencias para la revisión final. Esas dos revisiones de artículos figuran como no ejecutadas.
- Las 1.010 simulaciones por cliente evaluaron expresiones extraídas del código. Una prueba independiente detectó cuatro cambios incorrectos en copias desechables. El compilador AL generó el paquete localmente. **No se ejecutaron pruebas dentro de Business Central**. Se mantuvieron los cinco avisos del proyecto de partida y el diagnóstico de permisos de su tabla temporal. No hubo despliegue ni revisión certificada.

## Alcance y límites

- **La evaluación histórica CRONUS-042 corresponde a la rama de desarrollo de 6.0.16.** Las tres entregas de CRONUS-042 compilaron y cada una acreditó 60 artículos. Las tres quedaron bloqueadas antes de la aceptación. Las pruebas de instalación del paquete 6.1.0 se registran por separado.
- La auditoría inicial fue parcial. Los controles de entrega todavía pueden pedir referencias AL para evidencias documentales. No se verificaron los resultados de interfaz en una instancia de Business Central ni se ejecutó una revisión certificada de BCQuality.
- Prueba los permisos, el acceso a símbolos, la migración y el presupuesto en un entorno aislado. Revisa los comandos de compilación y pruebas del proyecto antes de autorizar la factoría. No uses credenciales de producción para evaluar el plugin.
