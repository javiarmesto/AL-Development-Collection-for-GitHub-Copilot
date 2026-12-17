# ALDC 6.1.0 Public Preview

**Claude Code · GitHub Copilot CLI · Codex CLI**

El plugin `aldc` ofrece una factoría multirrol para desarrollar extensiones AL de Microsoft Dynamics 365 Business Central. Cada cliente usa su propio modelo y permisos. Los tres utilizan el mismo motor, el mismo formato de tickets y los mismos controles sobre la entrega.

[Resultados de la prueba con modelos reales](cronus-042-regenerado.md) · [Guía de Codex](codex-6.md) · [Migración de Copilot Chat](migrate-from-5.3.md) · [English](#english)

[Ver la infografía de la factoría](assets/images/aldc-6-1-es.svg)

## Qué cambia

1. **Antes de aprobar**. Guarda el requisito original y redacta la especificación. Si BCQuality está disponible, ALDC puede consultar `al-knowledge` para fundamentar el diseño. P2 compara cada obligación con un criterio verificable. Una omisión o una respuesta inválida detiene el flujo.
2. **Durante el desarrollo**. Tras la aprobación, el conductor divide el trabajo en tickets. Los implementadores trabajan en paralelo en directorios Git separados. El integrador reúne los cambios y registra los resultados de compilación y pruebas disponibles.
   Si ALDC Verify registra un error de compilación en un ticket, el integrador rechaza los cambios. Terminar los reintentos o perder el historial al cambiar de directorio no elimina el bloqueo. El ticket necesita una nueva compilación correcta.

3. **Antes de entregar**. La revisión contrasta los artículos seleccionados con el código. Un validador independiente comprueba el requisito, la especificación y la entrega cuando la revisión lo permite. Si falla un control, consulta `blocked.md`. La persona responsable decide si acepta la rama. No hay publicación automática en Business Central.

## Prueba local desde el ZIP

Busca `aldc-6.1.0-public-preview.zip` y su fichero `.sha256` en [GitHub Releases](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases) cuando esté publicada la preview. Para evaluar el candidato local, usa los dos archivos suministrados.

Usa Git, Node.js 20 o posterior, una CLI instalada y una copia de prueba de una extensión AL. Las instrucciones se han ensayado en Windows. Comprueba el SHA-256 del archivo contra el fichero de sumas entregado y descomprime el ZIP en una carpeta estable. Abre PowerShell en la carpeta que contiene `.claude-plugin` y `claude-plugin`. Un catálogo local puede seguir leyendo esa ruta directamente. No la borres mientras esté en uso.

```powershell
$repo = (Get-Location).Path
$aldc = Join-Path $repo 'claude-plugin'
(Get-Content "$aldc/.claude-plugin/plugin.json" -Raw | ConvertFrom-Json).version
```

El resultado debe ser `6.1.0`. Si tienes otro catálogo llamado `aldc-marketplace`, empieza con un perfil aislado o revisa el origen antes de reemplazarlo. Elige un solo cliente para la primera prueba.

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

Claude resuelve las dependencias `aldc-verify` y `bcquality`. Reinicia la sesión y verifica `aldc` 6.1.0.

### GitHub Copilot CLI

```powershell
copilot plugin marketplace add "$repo"
copilot plugin install aldc@aldc-marketplace
copilot plugin install javiarmesto/aldc-verify-plugin
copilot plugin marketplace add microsoft/BCQuality
copilot plugin install bcquality@bcquality
copilot plugin list
```

Instala las dependencias por separado. Comprueba que `aldc` 6.1.0 está activo y que `aldc-verify` es 0.4.3 o posterior. En Windows, la versión 0.4.2 puede bloquear los comandos de Copilot CLI antes de compilar. La CLI probada admite la instalación directa de `aldc-verify` con un aviso de retirada futura. El plugin principal se instala desde el catálogo. Mantén `aldc-cli` 5.3.0 desactivado para evitar instrucciones y agentes duplicados. Si ya hay un proyecto de Copilot Chat, consulta la guía de migración antes de inicializar.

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

Comprueba la versión y los permisos efectivos. Revisa los hooks y la disponibilidad de BCQuality, ALDC Verify y los servidores MCP en ese perfil. El paquete `aldc-codex` 5.x sigue siendo una distribución independiente. Consulta la [instalación aislada y verificación](codex-6.md) antes de autorizar una ejecución. La fábrica de Codex exige aceptar explícitamente `--budget unmetered` porque la CLI no informa del coste monetario. Un límite de tiempo no garantiza un coste máximo.

## Primera comprobación sin modelo

En la misma ventana selecciona `claude`, `copilot` o `codex`. Sustituye la ruta por la de tu copia de prueba, fuera de la carpeta de distribución.

```powershell
$client = 'codex'
$app = (Resolve-Path 'C:\ruta\mi-extension').Path
node "$aldc/tools/factory/factory.js" demo --step probe --host $client --project "$app"
```

`available` indica que la factoría localizó BCQuality. `not-available` señala la causa. Esta consulta no ejecuta una revisión. Para configurar el proyecto en Claude Code o Copilot CLI usa `/aldc:al-initialize` y revisa las acciones propuestas. En Codex, previsualiza `node "$aldc/scripts/init.js" --host codex --project "$app"` antes de aplicar cambios.

Elige un cambio pequeño y conserva el ticket original en `.claude/plans/demo/request.md` y el borrador en `.claude/plans/demo/demo.spec.md`. Una vez autorizado el consumo del modelo, ejecuta [P2](control-previo-especificacion.md). En Codex, usa también el presupuesto explícito indicado en su guía. No cambies la especificación aprobada para silenciar un fallo de entrega. Para cambiar de anfitrión detén la ejecución activa, conserva el mismo checkout y revisa las decisiones y resultados antes de reanudar.

## Si trabajas con Copilot Chat en VS Code

La [extensión AL Development Collection](https://marketplace.visualstudio.com/items?itemName=JavierArmestoGonzalez.al-development-collection) ofrece Project Manager y ALDC Visor desde 5.4.0. La revisión 5.4.1 conserva esas funciones y el mismo toolkit 5.3.0. Si ya usas el toolkit 5.3.0 basta con actualizar la extensión para usar estas vistas.

Abre `AL Collection: Open Project Manager` y consulta la edición del proyecto. Puedes seguir los planes del plugin desde Visor sin migrar. Para adoptar la factoría en Copilot CLI guarda los cambios, previsualiza el traslado con `Preview the move` y [revisa los pasos de recuperación](migrate-from-5.3.md). Copilot Chat sigue su propio ciclo de mantenimiento.

## Alcance de la preview

- **La prueba con modelos reales procede de la rama de desarrollo de 6.0.16.** Las tres entregas de CRONUS-042 compilaron y cada una acreditó 60 artículos. Las tres quedaron bloqueadas antes de la aceptación. Las pruebas de instalación del paquete 6.1.0 se registran por separado.
- La auditoría inicial fue parcial. Los controles de entrega todavía pueden pedir referencias AL para evidencias documentales. No se verificaron los resultados de interfaz en una instancia de Business Central ni se ejecutó una revisión certificada de BCQuality.
- Prueba los permisos, el acceso a símbolos, la migración y el presupuesto en un entorno aislado. Revisa los comandos de compilación y pruebas del proyecto antes de autorizar la factoría. No uses credenciales de producción para evaluar la preview.

## English

Extract the archive into a stable directory. Open PowerShell at its root, set `$repo` and `$aldc` as shown above and use the command block for your client. Verify `aldc` 6.1.0 in the plugin list. Claude resolves its declared dependencies. If Windows reports `EPERM` while renaming the BCQuality cache, use the local checkout commands under Claude Code above in a clean profile. In Copilot CLI and Codex, install BCQuality separately using the commands above. For Copilot CLI, verify that `aldc-verify` is at least 0.4.3. Use `--step probe` to check BCQuality discovery without calling a model. Review the project setup, permissions and costs before a live run. Codex requires explicit acceptance of unmetered model costs.

Review the original request against the draft before approval. After approval, the shared factory runs ticket implementation, integration and review. An unresolved compiler error recorded by ALDC Verify blocks the ticket merge, including retries with missing evidence. A failed gate stops delivery. No automatic deployment is included. The earlier real-model benchmark compiled on all three clients but none of the deliveries reached final acceptance. Live Business Central testing remains outstanding.

VS Code extension 5.4.x provides a [migration path from Copilot Chat](migrate-from-5.3.md) to the Copilot CLI plugin. The toolkit stays at 5.3.0.
