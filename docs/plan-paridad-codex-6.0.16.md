# ALDC 6.0.16 en Codex · Evaluación y plan de paridad

**17 de diciembre de 2026 · Evaluación inicial, previa a la implementación**

[Consulta el piloto implementado, las pruebas y los límites actuales](codex-6.md).

## Decisión recomendada

Adoptar Codex como tercer anfitrión del plugin `aldc` 6.x. Mantener el identificador `aldc@aldc-marketplace` y el mismo formato de proyecto que Claude Code y Copilot CLI. El primer entregable debe demostrar que un requisito aprobado en otro anfitrión se puede continuar en Codex, con las mismas restricciones y evidencias. La fábrica completa viene después.

**Ya se puede instalar.** Codex CLI 0.160.0 instaló el paquete 6.0.16 y enumeró 25 skills, 8 registros de hooks y 3 servidores MCP. **Todavía no se puede certificar la paridad.** En la prueba local, Codex registró los ocho hooks como `untrusted`. Al probar dos de sus funciones directamente, ambas omitieron el formato de edición de Codex. Además, la fábrica carece de adaptador para Codex y la resolución de BCQuality puede cruzar cachés.

La prioridad es que **una revisión o una compilación fallida impida declarar terminado el trabajo**. Renumerar la distribución 5.3.0 o añadir otro catálogo de skills dejaría estos problemas sin resolver.

## Qué se ha evaluado

Se fijó el [commit de integración de la 6.0.16, PR 182](https://github.com/javiarmesto/ALDC-AL-Development-Collection/commit/ed6b9a797c636d43a85d2bcefa6b7deef770529e). Las pruebas se hicieron sobre [`de3caf6`](https://github.com/javiarmesto/ALDC-AL-Development-Collection/tree/de3caf6b1ba6c39a2495420b3f1978e1259b54f4), sin diferencias respecto a esa integración en `claude-plugin/` ni `plugins/aldc-codex/`. No se encontró una etiqueta remota `v6.0.16`. La rama de trabajo del usuario, basada en 5.0.3, se mantuvo intacta.

| Canal | Fuente observada | Consecuencia |
|---|---|---|
| Claude Code | `.claude-plugin/marketplace.json` → `claude-plugin/` 6.0.16. Declara `aldc-verify` y `bcquality`. | Es la referencia de contratos, orquestación, controles y herramientas. La instalación requiere el catálogo de BCQuality. |
| Copilot CLI | El mismo directorio `claude-plugin/` mediante instalación directa. La fábrica de Copilot sigue en vista previa. | Las dependencias se instalan por separado. El catálogo `.github/plugin/marketplace.json` y `copilot-cli-plugin/` pertenecen a la línea 5.x. |
| Codex por el catálogo de Claude | Con un `CODEX_HOME` limpio, `aldc@aldc-marketplace` viene de `claude-plugin/` 6.0.16. Solo apareció `aldc` en esa caché. | Es el camino más corto para probar la integración. Hay que comprobar las dependencias, los perfiles y el comportamiento de cada hook por separado. |
| Distribución propia de Codex | `plugins/aldc-codex/` 5.3.0, generada por `scripts/sync-codex.js`. Una skill de entrada, 13 perfiles TOML y 10 flujos como referencias. | Conservar la instalación reversible y los permisos por perfil. Dar soporte a la migración de proyectos 5.x y evitar dos conjuntos de instrucciones activos. |

En las cachés habituales de este equipo figuraban Claude 6.0.2, Copilot CLI 6.0.13 y Codex 5.0.3. La de Codex contenía el manifiesto de Claude y la configuración tenía `aldc@aldc-marketplace` habilitado. Estas versiones describen los archivos encontrados. La evaluación de 6.0.16 se aisló de esas instalaciones.

## Qué aporta la versión de referencia

| Área | Comportamiento que hay que conservar | Riesgo específico en Codex |
|---|---|---|
| Taller guiado | `architect → spec → tickets → conduct`. Decisiones humanas por defecto. El modo preaprobado registra decisiones en `decisions.md`. Lectura completa del contrato y segunda opinión solo por petición. | Algunas skills asumen `CLAUDE_PLUGIN_ROOT`, `Agent/Task`, `AskUserQuestion` y agentes con prefijo `aldc:`. El descubrimiento de una skill no acredita que el especialista se haya ejecutado. |
| Cambio pequeño y análisis | `develop → review`, auditoría estática y triaje de síntomas. Un implementador en modos directo y por fase. Un revisor en ámbitos fase, incremento, auditoría y validación. | Un cambio de rol en la misma conversación pierde independencia. Declarar siempre esa limitación. El Conductor se detiene si falta la delegación exigida. |
| Contexto de proyecto | Reglas AL por ruta, planes, decisiones, memoria y auditorías compartidos. Inicialización con vista previa, colisiones, verificación y reversión. | Codex 5.x usa `.agents/plans` y `.agents/audits`. El plugin usa `.claude/plans` y `.claude/audits`. Un `aldc.yaml` anterior puede dirigir las herramientas a una tercera raíz. |
| Tickets e integración | Validar grafo, rangos de objetos y cobertura. Una copia de trabajo Git por ticket independiente, integración de archivos comunes una vez por tanda, compilación y pruebas en serie. Reanudación desde disco. | El paquete 5.3 incluye herramientas de tickets y fábrica, pero su contrato de Conductor sigue orientado a fases. La integración debe excluir el estado local de todos los anfitriones. |
| BCQuality | Una raíz efectiva por sesión, procedencia e índice comprobables. Hasta 3 consultas y 5 dominios por defecto, con prioridad para seguridad y privacidad si aplican. Filtrar citas inexistentes y distinguir candidatos, ejecución por dominio y certificación completa. | La ruta de detección sin `COPILOT_CLI` puede elegir la caché de Claude. El revisor y la fábrica deben rechazar cualquier `pluginRoot` distinto. |
| Evidencia | `aldc-verify` comprueba compilación y analizadores. Revisar informes, permisos, suscriptores, pruebas y vigencia de resultados. La falta de ejecutor de pruebas produce `not-run`. | Un hook sin confianza, una edición desde la terminal o un evento no reconocido pueden dejar pasar cambios. Repetir las comprobaciones sobre el resultado real antes de integrar y cerrar. |
| Fábrica | Desde una especificación aprobada hasta una rama revisada. Límites, corrección acotada, espacios en blanco, trazabilidad, `factory-run.json`, `blocked.md` y firma humana. | `defaultHost({})` devuelve `claude`. La invocación implícita de pasos de revisión puede llegar a otro proveedor con sus credenciales y coste. |

**Diferencias entre las dos referencias.** Según [las mediciones del proyecto](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/de3caf6b1ba6c39a2495420b3f1978e1259b54f4/docs/two-hosts.md), en Linux la sesión principal de Copilot CLI 1.0.124 leía más archivos de instrucciones que Claude Code y sus subagentes no recibían esos archivos. El plugin compensa esa diferencia con instrucciones explícitas y comprobaciones por código. Hay que repetir el ensayo de marcadores en Codex para sesión principal, subagentes y ejecución desatendida, tanto en Windows como en Linux. La [documentación de 6.0.16](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/de3caf6b1ba6c39a2495420b3f1978e1259b54f4/CHANGELOG.md) distingue las pruebas con modelo simulado de los ensayos reales de versiones anteriores.

## Evidencia obtenida en Windows

| Prueba | Resultado y alcance |
|---|---|
| Claude Code 2.1.302 · `claude plugin validate ./claude-plugin` | Validación correcta con una advertencia. El `CLAUDE.md` de la raíz del plugin no se carga como contexto del proyecto. Se conserva la inicialización de proyecto. |
| Node 26.12.1 · siete suites sobre la copia temporal con `js-yaml` 4.1.1 | **206 pasaron, 0 fallaron y 2 se omitieron** de 208. Las dos omitidas simulan ausencia de PowerShell 7, presente en el equipo. Las pruebas de fábrica emplean Git real y anfitrión simulado. No se ejecutó toda la batería de npm. |
| Copilot CLI 1.0.127 · `test-copilot-live.js`, caso 6.0.16, modelo local simulado | La prueba original falla en la línea 208. El evento contiene la raíz piloto correcta con `/` y el test busca la ruta Windows con barras invertidas. Tras normalizar en una copia temporal la comparación positiva y las negativas, **1/1 pasó** con copia explícita, sin declarar y ruta inexistente. Corregir el test en el repositorio. |
| Distribuciones | `sync-codex.js --check` dio 136 archivos y cero diferencias. `sync-claude-tools.js --check` dio 9 archivos y cero diferencias. Esto acredita sincronización con cada origen. |
| Codex CLI 0.160.0 · catálogo local y App Server | `plugin/read` mostró 25 skills, 8 hooks y 3 MCP. `skills/list` enumeró las 25 sin errores. `hooks/list` mostró los 8 habilitados y sin confianza. No se concedió confianza ni se efectuaron llamadas MCP. No se verificó la carga de agentes nativos. |
| Eventos simulados contra `flow-scout.js` y `artifact-gate.js` | Con el mismo suscriptor sin investigar ni comentar, `Write` devolvió `deny / block` y `apply_patch` devolvió `null / null`. Prueba directa de funciones, independiente de la confianza y del transporte del evento. |
| BCQuality en esta máquina | `bcqualityResolve({})` devolvió la copia de Claude 1.9.0. Al fijar `BCQUALITY_HOME` a la de Codex 1.11.0, `index-state.js status` de 6.0.16 identificó la raíz y el índice ausente como `not-attempted`. Con el mismo proyecto en modo plugin, Codex 5.3 dio `unobserved` con dependencias y falló sin ellas por falta del lector YAML. |
| Fábrica en los dos paquetes | `--step probe --host codex` no encontró adaptador. El paquete dedicado devolvió código 3. Solo existen `claude`, `copilot` y `fake`. El paquete dedicado tampoco encuentra `pluginRuntime()`. |

**Límite de la evaluación.** No se ejecutó un requisito completo con modelos reales, compilador AL, entorno de Business Central ni despliegue. Quedan por medir la calidad funcional, el coste, la latencia y la delegación efectiva por cliente. Las comprobaciones de Codex corresponden a CLI y App Server locales. No acreditan el comportamiento de la aplicación de escritorio ni de la extensión IDE.

## Plan de implementación por entregas

Estimación orientativa para una persona familiarizada con el repositorio. Son jornadas de ingeniería y pruebas, sin esperas externas. Los importes de uso de modelos quedan fuera. Revisar la estimación tras la primera entrega técnica.

| PR | Prioridad y trabajo | Depende de | Aceptación | Jornadas |
|---|---|---|---|---:|
| 0 | **P0 · Pruebas de referencia.** Corregir las rutas de `scripts/test-copilot-live.js`. Añadir `scripts/test-codex-surface.js` y una prueba opcional del App Server con perfil efímero. Guardar versiones, origen, catálogo, eventos y confianza. | — | Reproducir el fallo de `apply_patch` y la mezcla de cachés. Distinguir pruebas de contrato de las que requieren anfitrión. Caso de Copilot verde en Windows y Linux. | 1–2 |
| 1 | **P0 · Selección de anfitrión y proyecto.** Resolver explícitamente la raíz del plugin y el anfitrión en cada entrada. Adaptar `scripts/init-plugin.js`, `surface.json` y el contexto de sesión. Añadir diagnóstico de versiones, dependencias, permisos, instrucciones y raíces. | 0 | Codex jamás abre Claude o Copilot por omisión. Hasta tener adaptador, un paso que lo necesite devuelve indisponibilidad. Vista previa, aplicación, segunda aplicación sin cambios, detección de modificaciones y reversión en proyecto limpio y 5.x. | 2–3 |
| 2 | **P0 · Agentes y flujos.** Adaptar las 8 entradas, los 5 flujos y las 12 skills de conocimiento. Crear perfiles de proyecto si el cliente los necesita. Comprobar lectura hasta el final, delegación, identidad y límites efectivos. | 1 | Un caso guiado, uno directo, auditoría y triaje. El revisor no puede escribir ni compilar. El implementador no aprueba su trabajo. Se reconoce una sesión sin delegación y se informa de la revisión pendiente o del modo limitado. | 3–5 |
| 3 | **P0 · Controles de edición y cierre.** Adaptar `hooks/hooks.json`, `aldc-runtime.js`, Flow Scout, control de mensajes, artefactos y cierre. Integrar `aldc-verify` mediante una ruta comprobada. Exponer las comprobaciones también como comandos deterministas. | 1 | Parche de varios archivos, escritura por terminal, informe incompleto, suscriptor sin justificar, compilación roja u obsoleta, permisos ausentes y pruebas ficticias. Ninguno permite un cierre válido. Con hooks desactivados, identificar qué solo se detecta al validar el resultado. | 3–5 |
| 4 | **P0 · Adaptador mínimo y BCQuality.** Añadir `tools/factory/hosts/codex.js` para los pasos aislados, el mapeo de roles y la resolución de una única copia de BCQuality. Incluir lector YAML, índice y procedencia de 6.0.16. | 1, 2 | `probe` y `whitespace` sin modelo. `knowledge` y `review` aislados en Codex. Ensayar proveedor ausente, desactivado, doble, ruta inválida, índice obsoleto y artículo inexistente. Los resultados sin evidencia no cuentan como ejecutados. | 3–5 |
| 5 | **P1 · Conductor y continuidad.** Usar `tools/tickets/{lib,tickets,integrate,trace}.js` y el contrato de 6.x. Control de exclusión por requisito entre anfitriones. | 2–4 | Empezar en Claude, continuar en Codex y revisar en Copilot. Dos tickets independientes y otro dependiente, con fichero compartido, interrupción y reanudación. Un rango inválido bloquea la integración. | 2–4 |
| 6 | **P1 · Fábrica completa.** Completar los 10 roles de `crew.json`, límites, cancelación, registros, reintentos, correcciones, trazabilidad y cierre. Adaptar la revisión certificada opcional que hoy invoca `claude -p`. | 4, 5 | Desde especificación aprobada hasta rama revisada. Probar límite, interrupción, proceso fallido, salida vacía, fallo de compilación y reanudación. Certificación solo si se valida la composición completa. | 4–7 |
| 7 | **P1 · Distribución y evaluación final.** Actualizar sincronización, hashes, pruebas de instalación, documentación ES/EN y matriz de compatibilidad. Ensayar actualización y retorno. | 5, 6 | Instalación limpia y migración sin doble activación. Misma batería en los tres anfitriones. Informe con resultados, versiones, tiempos, coste disponible, limitaciones y decisiones pendientes. | 2–4 |

**Hitos propuestos.** PR 0–4 dan un piloto interactivo limitado en **12–20 jornadas**. Con PR 5 se puede evaluar el taller completo en **14–24 jornadas acumuladas**. PR 0–7 suman **20–35 jornadas** para optar a paridad del núcleo y la fábrica local. Son estimaciones sujetas a que el cliente permita aplicar los controles y a disponer de AL, símbolos y un entorno de prueba. Si una capacidad falta, mantener el estado de vista previa y publicar la diferencia.

### Decisiones de diseño para evitar divergencias

1. **Un origen de contratos 6.x.** Partir de `claude-plugin/`, mantenido directamente desde 5.1. Extraer de forma incremental las reglas y artefactos compartidos. Mantener `tools/tickets` y `tools/factory` canónicos en la raíz y extender la lista de `scripts/sync-claude-tools.js`. No editar a mano los archivos generados de `plugins/aldc-codex`. Si Codex necesita un paquete separado, generarlo desde estos contratos y validar el mismo contenido con una matriz de anfitriones. Evitar cargar ambas ediciones. Mantener la colección 5.3 en mantenimiento.
2. **Una raíz de proyecto.** Para proyectos nuevos y compartidos, conservar `.claude/plans`, `.claude/audits` y la rama `aldc/<req>`. Resolver `aldc.yaml` una vez para habilidades y herramientas. Si existen raíces divergentes en `.agents`, `.github` o `.claude`, mostrar inventario y diferencias antes de escribir. Exigir resolución explícita de conflictos. Preservar `AGENTS.override.md` y contenido propio. Usar un bloque breve en `AGENTS.md` que remita a las reglas comunes. No duplicar las skills del catálogo en el proyecto. Comprobar marcadores de reglas en los tres clientes.
3. **Separar activación y ejecución.** Conservar `al-architect`, `al-spec-agent`, `al-conductor`, `al-implementer`, `al-reviewer`, `al-researcher`, `al-knowledge-consultant` y `al-triage`. Traducir herramientas y rutas según el cliente. Pasar explícitamente los archivos originales, el diff y las evidencias. Validar permisos de escritura y MCP mediante intentos controlados. La preaprobación del flujo no amplía los permisos del anfitrión.
4. **Adaptar eventos antes de aplicar reglas.** [La documentación de hooks de Codex](https://developers.openai.com/codex/hooks) indica que `Edit` y `Write` pueden coincidir con `apply_patch`, pero el evento conserva `tool_name: apply_patch` y `tool_input.command`. Extraer archivos añadidos, actualizados, movidos y eliminados, incluidas rutas con espacios. Después de editar, revisar cada archivo resultante. Para terminal y operaciones no interceptadas, validar el diff completo y los artefactos antes de aceptar. No conceder confianza automáticamente. Medir por separado prevención previa y detección posterior.
5. **Dependencias verificadas.** Identificar `aldc-verify` y BCQuality por raíz efectiva, versión y revisión observada. Si `BCQUALITY_HOME` es explícita e inválida, fallar con diagnóstico. Si falta, buscar solo en el anfitrión activo y declarar ambigüedad. Probar `BCQUALITY_ENABLED_LAYERS` y `ALDC_BCQ_INDEX_PATH` fuera del proyecto. Distinguir `reusable`, `generated` y `not-attempted`. Validar los tres MCP declarados por una operación de solo lectura y conservar la configuración de AL MCP opcional. Probar que una llamada a un MCP no autorizado queda denegada.
6. **Fábrica externa y explícita.** Proponer [`codex exec`](https://developers.openai.com/codex/noninteractive) desde el orquestador Node, un proceso aislado por intervención, directorio de trabajo controlado y permisos mínimos. Capturar JSONL, resultado final, sesión, duración, consumo, error y salida del proceso. Comprobar la compatibilidad con los bloques JSON de revisión y validación. Evitar lanzar otra CLI desde un rol interactivo. Si el cliente impide los pasos externos, usar un lanzador explícito o marcar el paso pendiente. El sumatorio actual usa `cost || 0`. Distinguir coste desconocido de cero y bloquear una ejecución con tope monetario obligatorio si no se puede hacer cumplir. Medir tiempo, intentos y tokens por separado.
7. **Entrega con compatibilidad comprobada.** El [formato de plugins de OpenAI](https://developers.openai.com/codex/plugins/build) contempla manifiestos y catálogos propios. Verificar primero el catálogo que ya funciona y la confianza por cliente antes de introducir otro. No sobreescribir `plugin.json` de la raíz, utilizado por la colección 5.x. Probar App, CLI e IDE por separado y publicar solo los clientes verificados.

### Criterio de salida

Usar el caso del [control de crédito al lanzar pedidos](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/de3caf6b1ba6c39a2495420b3f1978e1259b54f4/docs/learn/first-steps-es.md) con una especificación y símbolos fijados, el mismo repositorio inicial y los mismos criterios de aceptación. Repetir al menos tres veces por anfitrión el caso guiado y la fábrica local con modelos reales, registrando la identidad del modelo. Esta muestra es un piloto para detectar regresiones, sin pretensión de significación estadística.

| Prueba | Evidencia exigible |
|---|---|
| Diseño y alcance | Evidencia del flujo estándar, decisión sobre el evento, aprobación de diseño y especificación, criterios cubiertos por tickets. Una petición ambigua deja constancia de la decisión. |
| Independencia y controles | Identidades de implementador y revisor, intentos de escritura rechazados, tratamiento de hallazgos críticos, prueba negativa con suscriptor e informe defectuoso. Cero cierres falsos. |
| Integración y recuperación | Diff y commits limitados al alcance, trazabilidad requisito → criterio → ticket → cambio → prueba, reanudación sin repetir tickets terminados y sin pérdida de archivos propios. |
| Calidad y coste | Compilación y analizadores contra la revisión correcta, resultados del ejecutor BC si existe, dominios y citas válidas de BCQuality, duración, reintentos, tokens y coste observado o desconocido. Comparar por caso y registrar dispersión. |
| Publicación | Cero regresiones críticas en Claude y Copilot. Ninguna invocación accidental de otro anfitrión. Revisión humana de la rama y de `signoff`. No automatizar el merge ni el despliegue. |

**Alcance adicional.** La estimación cubre el núcleo de `aldc` y la fábrica local. Planificar después la migración opcional de `aldc-extras` (preventa y creación de agentes de BC), el disparador de GitHub por etiqueta aún en vista previa y las pruebas específicas de entrega de `aldc-verify:al-go` con remotos. Mantener acceso a la edición anterior para quienes dependan de esos flujos hasta validar los equivalentes. Si se exige paridad de todo el ecosistema, estimar estas tareas por separado.

## Apéndice · Reproducción mínima

Usar una copia desechable del commit evaluado con dependencias de desarrollo disponibles. Para las órdenes de catálogo, utilizar un `CODEX_HOME` temporal vacío. No modificar la configuración habitual. Las pruebas de detección de dependencias deben repetirse también en el paquete aislado de `node_modules`.

```powershell
claude plugin validate ./claude-plugin
node scripts/sync-codex.js --check
node scripts/sync-claude-tools.js --check
node --test scripts/test-claude-surface.js scripts/test-factory.js scripts/test-bcq-index.js scripts/test-certified-review.js scripts/test-tickets.js scripts/test-integrate.js scripts/test-plans-root.js
$env:CODEX_HOME = (New-Item -ItemType Directory -Path (Join-Path $env:TEMP ([guid]::NewGuid().ToString()))).FullName
codex plugin marketplace add "$PWD"
codex plugin add 'aldc@aldc-marketplace'
codex plugin list --marketplace aldc-marketplace --json
node claude-plugin/tools/factory/factory.js --step probe --host codex
node plugins/aldc-codex/skills/aldc/scripts/factory/factory.js --step probe --host codex
```

El catálogo instalado se inspeccionó mediante `plugin/read`, `skills/list` y `hooks/list` del App Server, sin abrir un turno de modelo. Para reproducir la diferencia entre eventos, ejecutar el siguiente fragmento con Node desde la raíz de la copia 6.0.16. Solo se llama a las funciones de decisión sobre un archivo temporal.

```js
const fs = require('node:fs'), path = require('node:path');
const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'aldc-check-'));
const { scout } = require('./claude-plugin/hooks/flow-scout');
const { gate } = require('./claude-plugin/hooks/artifact-gate');
const file = path.join(dir, 'Demo.Codeunit.al');
const content = "[EventSubscriber(ObjectType::Codeunit, Codeunit::\"Sales-Post\", 'OnAfterPostSalesDoc', '', false, false)]";
fs.writeFileSync(file, content);
for (const [tool_name, tool_input] of [
  ['Write', { file_path: file, content }],
  ['apply_patch', { command: '*** Begin Patch\n*** Add File: Demo.Codeunit.al\n+' + content + '\n*** End Patch' }]
]) {
  const p = { cwd: dir, session_id: require('node:crypto').randomUUID(), tool_name, tool_input };
  console.log(tool_name, scout(p)?.hookSpecificOutput?.permissionDecision ?? null, gate(p)?.decision ?? null);
}
fs.unlinkSync(file);
fs.rmdirSync(dir);
```

Resultado observado en la referencia antes de implementar el adaptador de eventos.

```text
Write deny block
apply_patch null null
```

Al implementar la adaptación, repetir el caso por la entrada real del hook en Codex y exigir el mismo efecto para ambas ediciones. Añadir un control positivo donde el agente haya investigado el publicador y documentado el motivo de la suscripción.
