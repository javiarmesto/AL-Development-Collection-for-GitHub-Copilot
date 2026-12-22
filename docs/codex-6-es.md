# ALDC en Codex CLI · 6.2.2

[English](codex-6.md) · **Español**

El plugin compartido se instala como **aldc@aldc-marketplace** en los tres clientes. Descomprime el ZIP de [ALDC](preview-6-2-es.md) y conserva el directorio. La distribución aldc-codex 5.x sigue su propio ciclo. Consulta los [resultados con modelos reales](cronus-042-regenerado-es.md) y las [reglas de ejecución](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/claude-plugin/docs/codex-runtime.md).

La [prueba de 6.2.2](preview-6-2-es.md#prueba-local-de-aldc-622) utilizó Codex CLI 0.179.0 con `gpt-6.3-astra` seleccionado en el perfil. La factoría usó la CLI nativa sin lanzador específico ni sustitución del modelo. Comprueba `codex --version` en la terminal que ejecutará la factoría. La disponibilidad del modelo depende del cliente y de la cuenta. La prueba no establece una versión mínima de la CLI.

## Primera prueba en Windows

Abre una ventana nueva de PowerShell en la carpeta descomprimida, donde están `.claude-plugin/marketplace.json` y `claude-plugin/`. Necesitas Node, Git y Codex CLI. Estos comandos reservan un perfil temporal para esta ventana. Al cerrarla vuelves al perfil habitual. Conserva el directorio de origen mientras uses el catálogo local.

```powershell
$repo = (Get-Location).Path
$aldc = Join-Path $repo 'claude-plugin'
$env:CODEX_HOME = Join-Path ([IO.Path]::GetTempPath()) ('aldc-check-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $env:CODEX_HOME | Out-Null
@('[windows]', 'sandbox = "unelevated"') | Set-Content -LiteralPath (Join-Path $env:CODEX_HOME 'config.toml') -Encoding ascii
codex plugin marketplace add "$repo"
codex plugin add aldc@aldc-marketplace
codex plugin list --marketplace aldc-marketplace --json
```

La configuración anterior es solo para el perfil temporal recién creado. Conserva la política de aislamiento aprobada si ya tienes un perfil. Antes de iniciar la factoría completa en Windows, ALDC comprueba que Codex puede copiar un archivo de prueba con `workspace-write` y limpia la carpeta temporal. Si falla, revisa `[windows]` en el perfil activo y los permisos del proyecto. Vuelve a lanzar la factoría con el mismo requisito. La comprobación no usa el modelo ni cambia el perfil.

El perfil empieza sin credenciales ni confianza concedida. Los comandos locales siguientes funcionan sin inferencia. Una sesión con modelo requiere configurar el acceso de ese perfil. El catálogo incluye dependencias. Si necesitas BCQuality, sigue los [pasos de instalación en Codex](preview-6-2-es.md#codex-cli). Comprueba por separado la disponibilidad de BCQuality, ALDC Verify y los servidores MCP. Revisa cada hook antes de decidir si lo habilitas. Si siguen sin confianza, usa la verificación independiente.

Apunta `$app` a la raíz del repositorio Git de una extensión AL de prueba. Debe estar fuera de la carpeta de ALDC. Usa una copia con el trabajo guardado. Para comprobar la instalación sin tocar el proyecto ejecuta lo siguiente.

```powershell
$app = 'C:\ruta\mi-extension'
$init = Join-Path $aldc 'scripts/init.js'
$factory = Join-Path $aldc 'tools/factory/factory.js'
node $init --host codex --project "$app"
node $factory --host codex --project "$app" --step probe
node $factory --host codex --project "$app" --step whitespace --base HEAD
```

Revisa `conflicts` y las acciones `collision` antes de aplicar. Si hay planes o auditorías en `.agents` o `.github`, reconcilia el historial con `.claude`, guarda copia de los originales y retira el arranque 5.x duplicado. El instalador conserva el contenido del propietario y detiene la aplicación ante conflictos. No migra ni borra planes antiguos.

```powershell
node $init --host codex --project "$app" --apply
node $init --host codex --project "$app" --verify
```

Se espera `drift: []`. Una segunda aplicación sin cambios devuelve `transaction: null`. Reinicia la sesión y comprueba las instrucciones y los perfiles visibles. `--verify` mide los archivos en disco. La carga efectiva depende del cliente. El instalador conserva `CLAUDE.md` y las reglas compartidas, añade un bloque a `AGENTS.override.md` si existe o a `AGENTS.md`, y crea ocho perfiles en `.codex/agents`. Cuatro perfiles solicitan solo lectura (investigación, revisión, conocimiento y triaje). Verifica los permisos efectivos del cliente y sus herramientas.

Para revertir la última transacción compartida revisa primero `.aldc-install/claude.json` y ejecuta `node $init --host codex --project "$app" --rollback`. La reversión afecta a esa transacción de instalación, que puede incluir instrucciones compartidas. Las ramas de trabajo y los tickets tienen su propio historial.

## Continuar el mismo requisito

1. En el primer anfitrión guarda el encargo, la especificación aprobada, las decisiones, la investigación y los tickets bajo `.claude/plans/<req>/`. Para cambiar de aplicación conserva **el mismo checkout**, incluidos los archivos locales. Detén el ejecutor anterior y comprueba el estado antes de continuar.
2. En Codex, pide al conductor que reanude el requisito. Si la delegación independiente está indisponible, deja pendiente la revisión. Para la vía directa usa el control sin `--req`. Para el trabajo por tickets usa la referencia Git previa al primer cambio del requisito.
3. En Copilot CLI o Claude Code abre el mismo checkout. Revisa `factory-run.json`, `decisions.md`, los resultados y `traceability.md`. Si aparece `blocked.md` resuelve primero su causa. La ejecución siguiente reutiliza los tickets terminados. Una escritura exclusiva en `.claude/plans/.factory.lock` evita fábricas simultáneas. Después de una caída brusca comprueba PID, anfitrión, rama y worktrees antes de archivar manualmente un bloqueo huérfano. El archivo no impide ediciones manuales.

```powershell
$req = 'demo'
$base = 'main'
node "$aldc/tools/tickets/tickets.js" status $req --project "$app"
node "$aldc/scripts/check-codex.js" --project "$app" --base $base --req $req
```

El control inspecciona el código modificado y sin seguimiento, los suscriptores, los permisos, el estado de compilación, la revisión, la validación y el informe. Un fallo o una compilación obsoleta bloquean el cierre. Sin evidencia de compilación el informe debe indicar `Build: not-run` y explicar por qué. Sin ejecutor de pruebas no se admite declarar que pasaron. `ok: true` indica coherencia con estas comprobaciones. Consulta también `build.status` y los pasos pendientes antes de aprobar la entrega.

## Fábrica y BCQuality

Configura `ALDC_VERIFY_ROOT` con la carpeta de confianza que contiene `scripts/al-verify.js` y prepara el compilador y los símbolos de la aplicación. Define `BCQUALITY_HOME` con la raíz de la copia que realmente usa el anfitrión si hay varias instalaciones. Para ejecutar pruebas de Business Central configura `testing.runner` en `aldc.yaml` o `ALDC_TEST_RUNNER`. Revisa esos comandos antes de usarlos porque la fábrica los ejecuta desde la raíz del proyecto.

Los pasos `knowledge` y `review` pueden consumir modelo. El primero lee las preguntas de `research.md` y el segundo revisa los dominios afectados. La consulta requiere procedencia y referencias. El informe de dominio identifica la copia, el dominio y los artículos. La detección del proveedor por `probe` no demuestra que se haya ejecutado.

```powershell
node $factory $req --project "$app" --host codex --step knowledge
node $factory $req --project "$app" --host codex --step review --base $base
```

**Ejecución autónoma opcional.** Usa el checkout principal limpio de una aplicación de prueba, una especificación ya aprobada y autorización para llamadas a modelo y commits locales. Esta orden cambia a la rama `aldc/<req>`, crea worktrees temporales y puede consumir saldo. La fábrica rechaza límites numéricos en dólares en Codex. `unmetered` acepta explícitamente que el coste monetario es desconocido. Hay límites de tiempo y reintentos, y se registran los tokens comunicados por la CLI. El tiempo limita las llamadas a roles, sin garantizar un plazo estricto para todos los comandos externos. El proceso no publica ni fusiona con la rama base.

```powershell
node $factory $req --project "$app" --host codex --budget unmetered --hours 1 --parallel 2 --request "$app/.claude/plans/$req/request.md"
```

El adaptador usa `codex exec` efímero por rol, instrucciones por entrada estándar y salida JSONL. Envía las reglas AL a los roles de código. Usa `read-only` para investigación y evaluación y `workspace-write` para los roles que generan archivos. En este piloto la revisión certificada completa está desactivada en Codex. La revisión por dominio se registra con su alcance real.

## Coherencia del encargo

[El control compartido de coherencia](control-coherencia-es.md) compara el documento original, las filas REQ de la especificación aprobada, los criterios de aceptación y el código integrado en los tres anfitriones. Si el encargo está fuera del plan, indica su ruta real en `--request`. Un bloqueo conserva el motivo en `blocked.md` y la comparación, si llegó a ejecutarse, en `<req>-coherence.json`.

## Prueba con modelos reales

[Barista BRI-043 · Comparativa de Claude Code, Copilot CLI y Codex](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/docs/paridad-barista-bri-043.md) recoge los modelos, los cambios y los resultados de compilación. En Codex, si el modelo de la aplicación no está disponible en la CLI, selecciona uno del catálogo de esa cuenta con `ALDC_FACTORY_MODEL` para el proceso. El adaptador conserva la selección explícita.

[CRONUS-042 · Fábrica multirrol con modelos reales](paridad-cronus-042.md) documenta la comparación desde la misma especificación, el fallo inicial de lectura y las repeticiones. En Codex, los roles sin escritura pueden usar el terminal para leer y buscar archivos locales. El ejecutor conserva las operaciones de Git, compilación y validación. Si una corrección posterior a la integración toca rutas AL ajenas a las integradas, la fábrica deja esos cambios sin confirmar y registra el bloqueo. Inspecciona la diferencia y resuelve el alcance antes de reanudar.

## Evidencias previas en Windows (piloto 6.0.16)

| Prueba | Resultado y alcance |
| --- | --- |
| Codex CLI 0.160.0 y App Server | Instalación local en perfil temporal. 25 skills, 8 registros de hooks inicialmente sin confianza y 3 servidores MCP declarados. `codex exec` recibió el contrato del revisor y las reglas AL con un servicio de respuestas local simulado. |
| Continuidad y compilación | Proyecto inicializado con el instalador compartido. Dos tickets en paralelo y uno dependiente, permisos compartidos, fallo deliberado de validación, lectura del aviso con el formato de Copilot y reanudación sin volver a implementar. Git, ALDC Verify 0.4.2, compilador y símbolos BC 28.2 reales. Roles simulados. El catálogo referencia Verify 0.4.3, pendiente de verificar con esa versión. |
| Controles | Parche múltiple, escritura sin hook, bloqueo concurrente, límite de tiempo, respuesta incompleta, proveedor ambiguo, artículo ausente, compilación roja u obsoleta, requisito omitido y afirmación de pruebas sin ejecutor. |
| Otros clientes | Validación del plugin en Claude Code con aviso sobre el alcance de CLAUDE.md. Prueba de procedencia en Copilot CLI 1.0.127 con respuestas simuladas. |
| Pendiente de validación ampliada | Permisos y hooks efectivos en sesiones de confianza, uso de MCP, pruebas en un servidor BC, Linux y migración de proyectos 5.x reales. Validar revisión certificada y cualquier política de gasto antes de ofrecerlas. |

Para repetir desde el código fuente ejecuta `npm ci` y `node --test scripts/test-codex-surface.js scripts/test-codex-factory.js`. Para activar las compilaciones de la prueba define `ALDC_TEST_SYMBOLS` con la carpeta de símbolos, `ALDC_VERIFY_ROOT` y, si hace falta, `ALDC_VERIFY_ALC` con el ejecutable. Para comprobar el cliente real define `ALDC_CODEX_BIN` con la ruta del ejecutable y ejecuta `node --test scripts/test-codex-live.js`. El servidor de prueba escucha solo en la interfaz local.
