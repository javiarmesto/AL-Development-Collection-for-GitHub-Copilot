# Historial de ALDC

[English](CHANGELOG.md) · **Español**

Este historial reúne las notas disponibles en español. El [historial completo en inglés](CHANGELOG.md) incluye las versiones que solo se documentaron en ese idioma.

## [Plugin ALDC 6.3.1 estable](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/tag/aldc-v6.3.1) - 2026-12-23

- El sondeo de BCQuality muestra las capas activas, las huellas de artículos y proveedor, los dominios de revisión y diseño, el estado del índice y los proveedores duplicados. Usa `--step probe --expect-bcquality <huella>` para comprobar una referencia de confianza sin modelo.
- La evaluación completa de propuestas comprueba los requisitos de diseño antes de la primera consulta. Al reanudar detecta cambios de contenido aunque la versión de BCQuality siga igual. La revisión de código independiente puede trabajar sin la habilidad de diseño.
- Se mantiene `al-mcp-server@2.5.0`. La auditoría de npm del 23 de diciembre de 2026 marcó cuatro paquetes de riesgo moderado (`al-mcp-server`, `glob`, `minimatch` y `stream-json`), sin corrección automática. [Versiones y seis avisos de origen](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/aldc-v6.3.1/docs/aldc-6-3-es.md).

## [Plugin ALDC 6.3.0 estable](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/tag/aldc-v6.3.0) - 2026-12-23

- La factoría acepta la respuesta válida de BCQuality para un dominio sin artículos coincidentes (`completed` o `no-knowledge`, sin lecturas ni hallazgos) si incluye un motivo concreto. El dominio consta como `not-applicable`, nunca como revisado. Una respuesta sin motivo sigue impidiendo aprobar y conserva el resultado declarado. En Claude Code, una clasificación amplia sin respuesta utilizable se repite una vez. Si vuelve a fallar, quedan registradas la revisión completa y la respuesta recibida. Las exclusiones pueden indicar varios ficheros modificados. Los resúmenes de dominios nuevos no pueden omitir la matriz de cobertura.
- La factoría deja de enviar llamadas al agotar la cuota. Copilot CLI detalla las exclusiones rechazadas y las evidencias ausentes. Si una revisión amplia no tiene exclusiones válidas exige una decisión explícita. El validador externo comprueba también el informe de los artículos seleccionados.
- La factoría y Python comprueban la misma cobertura de BCQuality. Admiten selecciones vacías justificadas y rechazan dominios pendientes o ausentes. Las correcciones coincidentes de especialistas y artículos conservan las dos evidencias.
- Los paquetes de Codex y Copilot CLI pueden generar el comando `al-test` aunque falte la distribución de Claude Code.
- BCQuality evalúa el inventario de dominios, conserva todos los artículos coincidentes y revisa por lotes los dominios aplicables o dudosos. Una revisión pendiente impide aprobar la entrega.
- Nuevo comando opcional `al-test` y parámetro de factoría `--al-runner <perfil.json>` para Claude Code, Copilot CLI y Codex. AL Runner v3 se instala por separado y utiliza una caché local. La evidencia de simulación se distingue de la ejecución en BC.
- La comprobación de `aldc-verify` al arrancar reconoce la carpeta de usuario y las carpetas de proyecto registradas aunque la ruta use un nombre corto de Windows (como `JAVIER~1`) o un enlace. En ese caso ya no lee `~/.claude` como ajustes del proyecto.
- [Instalación y prueba de la factoría](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/aldc-v6.3.0/docs/aldc-6-3-es.md). Se mantiene `al-mcp-server@2.5.0`. La auditoría del 23 de diciembre señaló cuatro paquetes con riesgo moderado (`al-mcp-server`, `glob`, `minimatch` y `stream-json`), sin corrección automática de npm. La guía incluye las versiones y los seis avisos de origen.

## [Plugin ALDC 6.2.2 estable](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/tag/aldc-v6.2.2) - 2026-12-22

- Claude Code, Copilot CLI y Codex distinguen una selección vacía de BCQuality, los artículos revisados y los revisores de dominio ejecutados. El control de entrega rechaza informes `not-applicable` contradictorios y exige un dictamen por artículo aunque falte el revisor del dominio.
- La factoría comprueba el Python configurado y el validador de BCQuality antes de las consultas opcionales. La revisión previa reintenta una sola vez los rechazos debidos exclusivamente al esquema, conserva el primer intento y exige nuevas pruebas de lectura.
- Al iniciar Claude Code, ALDC comprueba `aldc-verify` con el primer ajuste definido para cada identificador en `.claude/settings.local.json`, `.claude/settings.json` del proyecto y los ajustes de usuario, en ese orden. Si no hay ajuste, la instalación aplicable cuenta como activa. Desde una subcarpeta se usa la carpeta más cercana con ajustes del proyecto, una ruta de proyecto registrada o una raíz Git. Se mantiene el aviso de varias copias activas.
- El [aviso de dependencias](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/aldc-v6.2.2/docs/preview-6-2-es.md) detalla los cuatro avisos moderados del árbol de `al-mcp-server@2.5.0`, que se mantiene sin cambios. Las auditorías del repositorio y del validador no registraron avisos.

## [Plugin ALDC 6.2.1 estable](https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/tag/aldc-v6.2.1) - 2026-12-21

- El control previo contrasta cada prueba con su criterio. Varias citas válidas para una obligación ya no provocan otra llamada al modelo. Una cita inválida o un conflicto siguen impidiendo aprobar. Se pueden verificar los registros de 6.2.0.
- El selector de BCQuality conserva los términos cortos. La palabra `codeunit` por sí sola ya no activa la guía de códigos de barras. Los artículos seleccionados indican qué palabras coincidieron.
- Doctor reconoce el plugin compartido de Claude Code, GitHub Copilot CLI y Codex CLI. La verificación de entregas y la revisión de artículos comparten el cálculo de la huella sin una importación circular.
- El validador local de BCQuality contrasta cada resumen con los informes por dominio y distingue los artículos seleccionados de las citas de los hallazgos.
- La instrucción de corte exige copiar literalmente cada criterio aprobado. El control de coherencia sigue bloqueando las reformulaciones.
- Se mantiene `al-mcp-server@2.5.0`. npm señala [cuatro paquetes con riesgo moderado](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/aldc-v6.2.1/docs/preview-6-2-es.md) en su árbol de dependencias y no ofrece corrección automática.
- El paquete se llama `aldc-6.2.1.zip`. VS Code, el toolkit 5.x y los plugins independientes conservan su numeración. Para acreditar ejecución AL sigue siendo necesario configurar un ejecutor de pruebas.

## ALDC 6.2.0 Public Preview · 21 de diciembre de 2026

- Los tres clientes usan la copia incluida de js-yaml 4.3.3. El catálogo fija ALDC Verify 0.4.4 para conservar los caracteres de las rutas en los diagnósticos de Windows.
- El informe reconoce los recuentos parciales a cero y las declaraciones de pruebas sin ejecutar. Codex comprueba la escritura en el entorno aislado de Windows antes de iniciar la factoría completa.

- Claude Code, Copilot CLI y Codex aplican la misma comprobación antes de cerrar una entrega. Se mantiene el comando independiente.
- El análisis incluye las operaciones en extensiones de tabla y página. Repite las pruebas si cambian las entradas de compilación. Los adaptadores de paquetes deben generar cada archivo en su ruta de `ALDC_BUILD_OUTPUTS`.

- El lector contrasta las operaciones observadas con los permisos directos, indirectos e inherentes. Señala rutas de acceso sin resolver y discrepancias entre los fuentes y los símbolos del paquete verificado.
- `aldc.build.json` permite declarar proyectos y variantes. La ejecución AL queda vinculada al caso del runner, el ticket, el criterio y los archivos verificados. Las simulaciones y pruebas externas se registran por separado.
- El control compartido de `tabledata` reconoce las tablas declaradas como temporales y separa los permisos por aplicación y conjunto de permisos. Señala las declaraciones ambiguas para su revisión e ignora las aparentes concesiones en comentarios, textos y codeunits.

- **Marketplace:** `aldc-verify` queda fijado en `v0.4.4`. Esa versión lee los diagnósticos del compilador del registro de errores en JSON que escribe `alc`. Si falta ese archivo, usa la salida de consola y anota qué fuente ha usado. En Windows, las rutas con caracteres no ASCII como `ñ` ya llegan intactas.

## ALDC 6.1.1 Public Preview · 18 de diciembre de 2026

- Evalúa una propuesta sin aprobar con la misma factoría en Claude Code, GitHub Copilot CLI y Codex CLI. La ejecución se detiene antes de formalizar la especificación o crear tickets.
- Comprueba el entorno local y distingue los números de objeto libres por tipo de los reservados por tickets. La reanudación comprueba las entradas y evidencias.
- Valida las consultas de BCQuality con lecturas completas. Permite una nueva consulta ante un error de esquema y comprueba las citas, el recuento y el requisito original completo del diseño experimental.
- Verifica la fase de entorno en los tres clientes desde el ZIP extraído, sin llamadas a modelos. El ZIP incluye `docs/proposal-assessment-es.md`.

## ALDC 6.1.0 Public Preview · 17 de diciembre de 2026

- Claude Code, GitHub Copilot CLI y Codex CLI comparten la misma factoría. Puedes cambiar de cliente si detienes la ejecución y conservas la copia de trabajo y sus planes.
- ALDC compara el requisito con los criterios de aceptación antes de aprobar la especificación. Al entregar, vuelve a comprobar el alcance y las evidencias del código.
- La revisión de BCQuality contrasta las citas con los artículos completos y las líneas de AL modificadas.
- Un error de compilación registrado por ALDC Verify bloquea la integración hasta que una nueva compilación termine correctamente.
- La extensión 5.4.x de VS Code conserva el toolkit 5.3.0 para Copilot Chat.

[Instalación](https://javiarmesto.github.io/ALDC-AL-Development-Collection/preview-6-1-es/) · [Evaluación y límites](https://javiarmesto.github.io/ALDC-AL-Development-Collection/cronus-042-regenerado-es/)

## [Guía de ALDC 6.0] - 2026-12-14

Nuevo recorrido en `docs/learn/`, en inglés y en castellano, para quien llega nuevo a ALDC y para los equipos que siguen en la colección 5.3.0. Enseña el método siguiendo un requisito, un control de crédito al lanzar un pedido de venta, desde una frase hasta una rama revisada, en Claude Code o en Copilot CLI, en el taller o en la fábrica. Explica también cómo pasar un proyecto desde Copilot Chat, por qué el trabajo nuevo está en el plugin y por qué los 13 agentes de la colección quedan en 10, y qué hace que la fábrica sea de fiar. La colección y el plugin no cambian.

## [Extensión de VS Code 5.4.x] - 2026-12-14

La extensión de VS Code está en la 5.4.x en el Marketplace e instala el mismo toolkit 5.3.0. Desde la 5.4.0, su Visor lee los planes y tickets de los proyectos del plugin y su Project Manager previsualiza el paso al plugin. La documentación lo recoge (PR #183); la colección y el plugin no cambian.

## [Plugin de Claude Code 6.0.16] - 2026-12-12

Un ensayo en Copilot CLI 1.0.125 mostró cinco fallos en la integración con BCQuality y esta versión los corrige. Los hooks, la fábrica e `index-state.js` usan una sola copia de BCQuality por sesión: `BCQUALITY_HOME` si está definida (si no existe, lo dicen y no buscan otra), en Copilot CLI la copia junto al plugin y nunca la caché de Claude Code, y en Claude Code la que carga Claude Code. El revisor ve la misma procedencia que el arquitecto. `index-state.js status` dice en modo plugin qué índice de conocimiento usaría un paso, si está vigente para esa raíz y esas capas, si se puede generar y, si no, la alternativa; `build` lo genera fuera del proyecto y guarda la evidencia de esa ejecución. El plugin trae su propio lector YAML. Los candidatos del hook dicen que no sustituyen ni omiten la ruta de BCQuality, y una segunda opinión contrasta lo recibido sin abrir otra consulta. Al activar un rol se lee el contrato completo, sin lanzar un subagente. Si cargas BCQuality con `--plugin-dir`, pon la misma carpeta en `BCQUALITY_HOME`. `aldc` y `aldc-extras` pasan a la 6.0.16.

## [Plugin de Claude Code 6.0.15] - 2026-12-12

La colección para VS Code Copilot Chat queda congelada en la 5.3.0 y esta versión ayuda a pasar un proyecto al plugin. Un proyecto 5.3.0 conserva su `aldc.yaml` con `plans.root: ".github/plans"`: las herramientas del plugin leen esa ruta y sus agentes escriben en `.claude/plans`, así que no se encontrarían. Ahora `/aldc:al-initialize` lo avisa y dice cómo arreglarlo, sin cambiar nada por su cuenta. Nueva guía: [Move a project from 5.3.0 to the plugin](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/docs/migrate-from-5.3.md). `aldc` y `aldc-extras` pasan a la 6.0.15.

## [Plugin de Claude Code 6.0.14] - 2026-12-12

Los espacios de más se quitan por código, la revisión por dominio sigue los tipos de fichero cambiados y el inicializador avisa de los ficheros de instrucciones que un segundo anfitrión también cargaría. Una ejecución completa en Windows con la 6.0.13 (Copilot CLI, modelos de GitHub, BCQuality 1.11.0, 44 pasos, 880 segundos, 3,61 USD) revisó seguridad, privacidad, ui, rendimiento y estilo. Sus dos únicos hallazgos eran espacios de más en líneas que el implementador había tocado (un `CalcFormula` y un `ToolTip`); se corrigieron, pero cada corrección costó un modelo y una revisión completa. Todo vale para los dos anfitriones y los dos modos. `aldc` y `aldc-extras` pasan a la 6.0.14.

**Añadido**
- **Los espacios de más se encuentran y se quitan por código** (`factory.js --step whitespace`): solo en las líneas añadidas, sin tocar sangría, comentarios ni nombres entre comillas. La fábrica lo ejecuta antes de la revisión por dominio y después de cada corrección, compila una vez y hace un commit `style(<req>)`, o deshace si la compilación sale roja. `"whitespace"` en `crew.json`: `fix` (por defecto), `report` u `off`. Sin modelo y sin coste.
- **Los roles interactivos usan el mismo paso**: el Conductor, `/aldc:develop` y `/aldc:review` (este solo lo informa).
- **Una regla de espaciado** en `al-code-style`: cambia las palabras, no la disposición.
- **El inicializador avisa** de los ficheros de ALDC 5.3.0 que queden en `.github/`, de otro `.github/copilot-instructions.md` y de `AGENTS.md`, que Copilot CLI carga además de `CLAUDE.md`. Nunca borra nada.

**Cambiado**
- **La revisión por dominio sigue los tipos de fichero**: tras seguridad y privacidad van los dominios que marcan los ficheros cambiados (una tabla → `data-modeling`, un permission set → `security`, un informe → `reporting`).

**Qué cambia para ti**
- Nada que configurar. Tras actualizar, ejecuta `/aldc:al-initialize` una vez en cada proyecto y lee sus avisos. Si usas los dos anfitriones en un repositorio, lee [Using both hosts in one repository](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/docs/two-hosts.md).

**Medido**
- La ejecución en Windows descrita arriba, y sin conexión qué ficheros de instrucciones carga cada anfitrión. `npm test` pasa con las pruebas nuevas.
- **Sin medir:** una ejecución con modelo real con la 6.0.14 (por decisión: son cambios de código deterministas, cubiertos por pruebas).

## [Plugin de Claude Code 6.0.13] - 2026-12-12

Los hallazgos de BCQuality llegan a la corrección, seguridad y privacidad se revisan, y los roles interactivos encuentran el plugin en Copilot CLI. Una ejecución completa en Windows con la 6.0.12 (Copilot CLI, modelos de GitHub, 43 pasos, 1167 segundos, 3,52 USD) ejecutó por primera vez en ese anfitrión los dos pasos de BCQuality y dejó ver tres huecos: sus dos hallazgos menores de estilo (un tooltip con espacios de más y una sangría) quedaron en el código entregado por tener confianza media; el límite de cuatro dominios dejó fuera seguridad y privacidad, mientras `web-services` ocupaba un sitio sin nada que revisar; y una corrección que la revisión siguiente contradecía no tenía segunda oportunidad. Sin conexión, Copilot CLI mostró además que el Conductor interactivo y `/aldc:review` no podían lanzar allí sus pasos de BCQuality, porque esa CLI no expande `${CLAUDE_PLUGIN_ROOT}`. Todos los cambios valen para los dos anfitriones (Claude Code y Copilot CLI) y los dos modos (la fábrica y los roles interactivos). `aldc` y `aldc-extras` pasan a la 6.0.13.

**Cambiado**
- **Un hallazgo menor de BCQuality con confianza media entra en la corrección si dice dónde y cómo**: con ubicación y `fix-hint` o `suggested-code`. La salida de `--step review` marca con `fix: true` lo que entra en la corrección. El Conductor, `/aldc:review` y el desarrollo directo (`/aldc:develop`) siguen la misma regla.
- **Seguridad y privacidad primero, y cinco dominios.** La revisión por dominio empieza por seguridad y privacidad cuando el cambio las toca, y sigue por el resto hasta cinco (antes cuatro). Un dominio que no tiene nada que revisar cede su sitio al siguiente, una vez.
- **Un hallazgo que la revisión repite tiene una segunda corrección**, y una revisión más; lo que quede después se informa.
- **El paso encuentra su anfitrión.** En Copilot CLI ya no hace falta `--host copilot`.

**Corregido**
- **En Copilot CLI los roles interactivos no sabían dónde está el plugin.** Esa CLI no expande `${CLAUDE_PLUGIN_ROOT}` ni lo define en la consola del agente. Ahora los hooks del plugin dan su carpeta real a la sesión principal y a cada subagente de ALDC. En Claude Code no cambia nada.

**Qué cambia para ti**
- No hay nada que configurar. `crew.json` pasa a `"domains": 5, "priority": ["security", "privacy"]`; `"priority": []` mantiene el orden por artículos y un `"domains"` menor ahorra coste (unos 0,4 USD por dominio).
- Para actualizar en Claude Code: `claude plugin marketplace update aldc-marketplace` y `claude plugin update aldc@aldc-marketplace`. En Copilot CLI: `copilot plugin update aldc`. Después, una sesión nueva.
- La guía está en [BCQuality by phase](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/docs/bcquality.md#bcquality-by-phase).

**Medido**
- En Windows con la 6.0.12 y los modelos de GitHub, la ejecución completa descrita arriba: los dos hallazgos que quedaron sin corregir quedan marcados `fix: true` con la regla de la 6.0.13 (comprobado sobre su informe).
- En Claude Code con un modelo real (Sonnet), `--step review` sobre ese mismo código con cuatro sitios: seguridad y privacidad primero, sin hallazgos, 42 segundos, 1,73 USD. Ese orden dejó fuera `style`, el único dominio con algo que corregir; por eso el valor por defecto pasa a cinco. Con cinco sitios no se ha ejecutado aún con un modelo real.
- Con Copilot CLI sin conexión (Linux), la carpeta del plugin llega a la sesión principal y a un subagente delegado.
- La batería de pruebas (`npm test`) pasa.
- **Sin medir:** una ejecución completa con la 6.0.13 en cualquiera de los dos anfitriones; los cinco dominios, una sustitución y una segunda corrección con un modelo real; los roles interactivos en Copilot CLI con modelos de GitHub; `COPILOT_CLI` en Windows; `al runtests`.

## [Plugin de Claude Code 6.0.12] - 2026-12-12

La fábrica llama ella misma a las skills de BCQuality. Las dos ejecuciones completas en Windows (6.0.10 y 6.0.11, Copilot CLI) terminaron con BCQuality seleccionada por palabras clave y sin ejecutar su proveedor: los contratos pedían a un rol que cargara las skills «cuando fuera viable», y ningún rol lo hizo. En Claude Code los roles interactivos tenían el mismo hueco: el Conductor no llamaba a ninguna skill de BCQuality salvo que se ejecutara la revisión certificada. `aldc` y `aldc-extras` pasan a la 6.0.12.

**Añadido**
- **`al-knowledge` antes de cortar los tickets.** Con BCQuality instalada, la investigación termina con hasta tres preguntas de conocimiento. La fábrica lleva cada una a `bcquality:al-knowledge` en un paso propio, solo conserva la respuesta que repite la pregunta tal cual y cita artículos que existen, y entrega `knowledge.md` a quienes implementan.
- **`al-code-review` por dominio antes de la revisión final.** La fábrica ejecuta la skill de revisión de BCQuality una vez por cada dominio de conocimiento que toca el cambio (hasta cuatro), cada una en su paso. Los hallazgos graves bloquean la revisión final, los menores con confianza alta entran en la corrección de hallazgos menores y el resto se informa. Un hallazgo que cita un artículo inexistente se descarta. Todo queda en `<req>-bcquality-review.json`.
- **Los mismos dos pasos para los roles interactivos: `factory.js [<req>] --step probe|knowledge|review`.** Un paso de BCQuality suelto, lanzado desde la consola de un agente con el código de la fábrica. El Conductor consulta `al-knowledge` tras la investigación y ejecuta la revisión por dominio antes de la revisión de especificación; `/aldc:review` ejecuta la revisión por dominio antes de lanzar al revisor. `--step probe` no llama a ningún modelo: dice si BCQuality está disponible o por qué no, y el Conductor anota esa línea como su decisión.
- **`--bcquality off`** y los límites en `crew.json`. Cada paso de BCQuality que no se ejecuta deja su motivo en el registro, y uno que falla no detiene la ejecución.
- **El comando de pruebas del proyecto.** Sin `--test`, la fábrica usa `ALDC_TEST_RUNNER` o `testing.runner` de `aldc.yaml`.
- **Se encuentra una BCQuality instalada solo para Copilot CLI.**

**Cambiado**
- **La revisión certificada de BCQuality queda como opción bajo petición** (`--certified`); cuando se pide, sustituye a la revisión por dominio. Una revisión por dominio no es la composición completa de `al-code-review`, y así consta.
- **En el Conductor, el eje de estándares es la revisión por dominio, y la certificada queda bajo petición.** Antes se ejecutaba en cada requisito en modo `pre-approved`. El hook de cierre pide ahora una revisión de BCQuality (por dominio, o certificada), no una certificada.
- Arquitectura y especificación nombran también la vía de consulta en Copilot CLI, y el paso de BCQuality no recibe las reglas AL ni la selección por palabras clave.

**Corregido**
- **El presupuesto reservado por pasos en curso contaba como gastado.** Cuatro pasos de BCQuality en paralelo reservaban 1,5 USD cada uno y la ejecución se paraba con «budget cap reached: 2.16 of 6 USD». Ahora el paso espera a que termine otro; el dinero realmente gastado sigue deteniendo la ejecución.
- **El Conductor decidía por su cuenta que BCQuality «no estaba configurada».** En su primera ejecución completa con un modelo real, el proyecto no tenía bloque `bcquality` en `aldc.yaml`; el Conductor pidió a la investigación que no dejara preguntas y no ejecutó el paso de conocimiento. Ahora parte de `--step probe`: una BCQuality instalada se usa por defecto y el paso de conocimiento se ejecuta siempre.

**Medido**
- En Claude Code con un modelo real (Sonnet), el Conductor interactivo completo desde un proyecto nuevo terminó en 402 segundos y 3,32 USD (1,54 de la revisión por dominio): dos tickets en paralelo, compila con 0 errores, cuatro dominios revisados por las skills de BCQuality antes de la revisión de especificación, revisión final aprobada sin hallazgos y ninguna revisión certificada. El paso de conocimiento no se ejecutó (el fallo anterior). Tras corregirlo, una ejecución hasta ese paso (101 segundos, 1,38 USD) hizo el sondeo, dejó tres preguntas y conservó dos respuestas.
- En Claude Code con un modelo real (Sonnet), la fábrica completa desde un proyecto nuevo terminó y compila con 0 errores, en dos ejecuciones por el fallo de presupuesto anterior. Tres consultas a `al-knowledge` (dos conservadas, una sin conocimiento aplicable) y cuatro revisiones de dominio completadas por la skill de BCQuality, sin hallazgos. Otros ocho dominios quedaron fuera por el límite de cuatro, entre ellos seguridad y privacidad. Sin la interrupción suma unos 5,6 USD y 620 segundos; los pasos de BCQuality son unos 2,5 USD.
- El paso suelto `--step review` con un modelo real: dos dominios, 42 segundos, 0,79 USD.
- En Windows con la 6.0.11, una ejecución completa desde un proyecto nuevo terminó: 31 pasos, 2,01 USD, 656 segundos, un hallazgo menor corregido y una segunda revisión aprobada sin hallazgos.
- Con un modelo real, en subagentes de Claude Code de solo lectura, una consulta a `al-knowledge` (unos 30 segundos) y una revisión de un dominio (unos 60 segundos) se completaron siguiendo el protocolo de BCQuality.
- Con Copilot CLI sin conexión, el revisor, el consultor y el arquitecto ven las skills de BCQuality y las cargan.
- **Sin medir:** una ejecución completa con estos dos pasos en Copilot CLI y lo que hace un modelo de GitHub tras cargar la skill; `/aldc:review` con un modelo real tras este cambio y los implementadores del Conductor leyendo `knowledge.md`; un hallazgo de BCQuality pasando por la corrección con un modelo real; si la elección de cuatro dominios por palabras clave es la adecuada; `al runtests` como comando de pruebas y la revisión certificada desde Copilot CLI.

## [Plugin de Claude Code 6.0.11] - 2026-12-12

Lo que enseñó la primera ejecución completa desde un proyecto nuevo en Windows (Copilot CLI, plugin 6.0.10): terminó, y entregó un defecto que su propia revisión había encontrado. `aldc` y `aldc-extras` pasan a la 6.0.11.

**Cambiado**
- **Los hallazgos menores de una revisión final aprobada reciben una corrección.** La ejecución aprobó el trabajo con dos hallazgos menores y ahí se quedó: se entregó un tooltip sin el punto entre dos frases, con la línea corregida ya escrita en el hallazgo. Ahora la fábrica manda al integrador, una sola vez, los hallazgos menores que el revisor marca como corregibles, y revisa una vez más. Como mucho hay tres revisiones.
- **Esa corrección nunca detiene una ejecución.** Se comprueba con una compilación y sin enviar a nadie a arreglarla: si no compila, se aparta en un stash de git y la ejecución sigue con el código que la revisión aprobó. Se omite, y queda anotado, cuando no queda presupuesto o tiempo para pagarla y terminar.
- **`--minor report`** (o `"minor": "report"` en `crew.json`) deja el comportamiento de la 6.0.10: los hallazgos solo se anotan.

**Corregido**
- **Tres cifras de coste para una misma ejecución** (1,52 en el informe, 1,62 en la retrospectiva, 1,74 gastados). El informe recibe ahora la suma que hace la fábrica, y al cerrar la ejecución la fábrica escribe el total bajo el informe.
- **El paso de la oleada decía `parallel: 3` con dos tickets**; ahora dice cuántos se construyeron a la vez.
- **Las entradas de ficheros compartidos que sí se leían no quedaban en el registro**; ahora quedan.

**Medido en Windows**
- Una ejecución completa desde un proyecto nuevo con la 6.0.10 terminó: 24 pasos, 1,74 USD, 491 segundos, todos los roles a la primera. Compiló en verde antes de tocar nada y tras integrar, construyó los dos tickets en sus worktrees, leyó y aplicó las líneas de permisos, y la validación dio por cubiertos los dos puntos del requisito.
- Pendiente: la 6.0.11 no se ha ejecutado en Windows; la revisión certificada de BCQuality en el host de Copilot; no hay comando de pruebas; el tope de créditos; el modo `agent` en Windows.

## [Plugin de Claude Code 6.0.10] - 2026-12-12

Tres detalles de lo que deja una ejecución terminada, vistos al reanudar en Windows con la 6.0.9 la ejecución que la 6.0.8 dejó bloqueada. `aldc` y `aldc-extras` pasan a la 6.0.10.

**Corregido**
- **El `blocked.md` de una ejecución anterior seguía ahí después de superarla**, y el informe lo daba como riesgo abierto. Ahora se borra antes del informe.
- **Los resultados de los tickets seguían diciendo "pendiente de revisión final"** con la revisión ya pasada. Ahora llevan el veredicto.
- **El informe daba como riesgo el propio estado de la ejecución** (`running` mientras se escribe). Su encargo ahora lo aclara.

**Medido en Windows**
- La ejecución bloqueada se reanudó con el comando sin `--verify` y terminó: 19 pasos, 1,01 USD, 285 segundos. Encontró `aldc-verify` sola, no construyó nada dos veces, añadió las dos líneas de permisos y la revisión final dio por cumplidos los nueve criterios.
- Pendiente: una ejecución completa desde un proyecto nuevo con la 6.0.9 o posterior; la revisión certificada de BCQuality en el host de Copilot; el tope de créditos; el modo `agent` en Windows.

## [Plugin de Claude Code 6.0.9] - 2026-12-12

Encontrado en la tercera ejecución completa de la fábrica con Copilot CLI en Windows, ya con la 6.0.8. `aldc` y `aldc-extras` pasan a la 6.0.9.

**Corregido**
- **Un comando de compilación que no podía ejecutarse se tomaba por compilación roja.** El comando llegó con la ruta vacía (`node \scripts\al-verify.js`) y falló con "Cannot find module". La fábrica mandó dos correctores a arreglar código que compilaba, bloqueó los dos tickets y dijo "no compila" (357 segundos, 1,15 USD). Ahora distingue un comando que no arranca de una compilación que falla: lo anota como `cannot-run`, no manda correctores, deja los tickets en curso y se para diciendo qué comando corregir.
- **El comando de compilación se prueba una vez antes de gastar en ningún rol.** Si no arranca, o si el proyecto ya estaba en rojo, la ejecución se para ahí.
- **Un ticket con ficheros compartidos perdía sus líneas si la fábrica no sabía leerlas.** El implementador escribió su sección y la fábrica leyó 0 entradas: la página salió sin sus permisos. Ahora lee las formas en que los implementadores las escriben y, si aun así no lee ninguna, se las encarga al paso de integración con el ticket delante.
- **Tras una compilación roja, relanzar no reanudaba.** Los tickets integrados quedaban bloqueados y la siguiente ejecución se paraba en ellos. Ahora vuelven a compilarse y probarse, sin construirse otra vez.

**Cambiado**
- **Sin `--verify`, la fábrica compila con `aldc-verify` si está instalado junto al plugin.** `--verify none` lo desactiva y `ALDC_VERIFY_ROOT` indica su carpeta si está en otro sitio. Si `aldc-verify` está instalado pero no puede compilar en esa máquina, se descarta y la compilación queda como no ejecutada, igual que antes.

**Medido en Windows**
- Lo corregido en la 6.0.8 funcionó: el rol de corte se detuvo tras cortar y los dos tickets se construyeron en sus worktrees y se integraron. La ejecución se bloqueó en la compilación posterior por el primer motivo de arriba, con el código en verde.
- Pendiente: los hallazgos menores se informan pero no se corrigen; no hay revisión certificada de BCQuality en el host de Copilot; el tope de créditos; el modo `agent` en Windows.

## [Plugin de Claude Code 6.0.8] - 2026-12-11

Encontrado en la segunda ejecución completa de la fábrica con Copilot CLI en Windows, ya con la 6.0.7. `aldc` y `aldc-extras` pasan a la 6.0.8.

**Corregido**
- **El rol que corta los tickets podía construirlos, y la ejecución seguía como si lo hubiera hecho el equipo.** Tras el corte implementó los dos tickets en la carpeta principal, los marcó como hechos y escribió sus resultados y el informe final (461 segundos, 0,53 USD). No se ejecutó ningún implementador: ni worktrees, ni puerta de compilación por ticket, ni control de integración. Ahora la fábrica lo deshace: guarda en un `git stash` lo que cambió en ficheros del producto, devuelve los tickets a `ready`, borra los resultados y el informe que escribió y lo anota en un paso `overreach`. Después construye el equipo. Al informador se le aplica lo mismo.
- **La skill de tickets decía "then continue" tras aprobar el corte en modo pre-aprobado**, y una sesión lo leyó como "sigue y construye". Ahora dice que el flujo termina ahí.
- **El revisor final no podía ver lo que solo enseña una terminal.** Su encargo lleva ahora el diff contra la base y lo que la fábrica compiló y probó.
- **El registro no decía qué hallazgo había frenado una revisión.** El paso `review` los lista.

**Medido en Windows**
- La ejecución terminó: 18 pasos, 1,70 USD, 809 segundos. Las correcciones de la 6.0.7 funcionaron: la revisión final frenó, se corrigió y la segunda pasó.
- Pendiente: la fábrica no tiene comando de compilación propio si no se le pasa `--verify`; los hallazgos menores se informan pero no se corrigen; no hay revisión certificada de BCQuality en el host de Copilot; el tope de créditos; el modo `agent` en Windows.

## [Plugin de Claude Code 6.0.7] - 2026-12-11

Defectos encontrados en la primera ejecución completa de la fábrica con Copilot CLI en Windows y los modelos de GitHub. Están en el ejecutor de la fábrica, así que también valen para Claude Code. `aldc` y `aldc-extras` pasan a la 6.0.7.

**Corregido**
- **La revisión final dejaba pasar un `NEEDS_REVISION`.** El revisor devolvió los hallazgos dentro de `review` y el ejecutor solo miraba la raíz del informe: anotó `gating: 0` con un hallazgo grave y siguió. Ahora lee los dos sitios, y un `NEEDS_REVISION` sin hallazgos graves también para la ejecución y pide corrección.
- **La matriz de trazabilidad daba "not evaluated" en todos los criterios.** El revisor entregó los criterios como lista de `{ id, status }`; `trace.js` lee ya las dos formas.
- **Al revisor se le decía que después venía una revisión certificada de BCQuality aunque no hubiera ninguna configurada.** Ahora el encargo dice cuál es el caso.
- **El informador intentaba lanzar la revisión certificada por su cuenta** (270 segundos perdidos). Su encargo dice ahora que solo informa.
- **Las entradas de ficheros compartidos podían perderse sin dejar rastro.** Un ticket con los dos conjuntos de permisos como ficheros compartidos volvió sin entradas y su página se integró sin permiso. La causa no está establecida porque no quedó evidencia. Ahora el ejecutor busca la sección también en respuestas anteriores del mismo agente, anota un paso `shared` con lo que dijo el implementador y lo refleja en el resultado del ticket.

**Medido en Windows**
- La ejecución terminó: 27 pasos, 1,84 USD, 703 segundos. Los dos tickets se construyeron a la primera en su worktree y compilaron en verde.
- El AL entregado compila sin errores ni avisos (compilado después en Linux con `alc` 18.1).
- Pendiente: tras una corrección hecha en la validación no se repiten la revisión ni la matriz; no hay revisión certificada de BCQuality en el host de Copilot; el tope de créditos; el modo `agent` en Windows.

## [Plugin de Claude Code 6.0.6] - 2026-12-11

Dos defectos encontrados en la primera ejecución de la fábrica con Copilot CLI en Windows y los modelos de GitHub. `aldc` y `aldc-extras` pasan a la 6.0.6. En Claude Code los agentes reciben las mismas herramientas que antes.

**Corregido**
- **En Copilot CLI sobre Windows un agente que declara `Bash` se quedaba sin terminal.** Allí la herramienta se llama `powershell`. El implementador no podía crear carpetas ni compilar: no escribía nada, lo decía y terminaba bien, y la fábrica bloqueaba los tickets tras tres intentos vacíos. Los agentes con terminal declaran ahora también `execute`, que esa CLI convierte en `powershell` en Windows y en `bash` en el resto (medido en las dos plataformas). Falta repetir la ejecución en Windows con el cambio.
- **El aviso de BCQuality del inicio de sesión fallaba donde no hay `bash`.** Era un script de shell; ahora es `hooks/bcquality-notice.js`. Todos los hooks de los dos plugins son comandos de Node.
- **Un rol que fallaba no dejaba el motivo en `factory-run.json`**, y **la respuesta de un implementador que no dejaba cambios se perdía**. Ahora se guardan el `error` del rol y el principio de esa respuesta.

**Medido en Windows**
- La CLI arranca, la sesión delega en los agentes `aldc:`, el `sonnet` de los agentes se resuelve a `claude-sonnet-5.5` y el coste se registra (1,19 USD en la ejecución).
- Pendiente: una ejecución completa en Windows, la puerta de compilación con un `alc` real y el tope de créditos.

## [Plugin de Claude Code 6.0.5] - 2026-12-11

Port a Copilot: núcleo de la fábrica independiente del host (fase 0) y host de Copilot CLI (fase 1), en preview. `aldc` y `aldc-extras` pasan a la 6.0.5. En Claude Code no cambia nada.

**Añadido**
- **Adaptador de Copilot CLI** (`factory.js --host copilot`): un `copilot -p` por rol, delegado en su agente `aldc:` como en Claude Code (`ALDC_FACTORY_AGENT_MODE=agent` para que el agente sea la sesión).
- **Pruebas opcionales con la CLI real**, sin conexión y con un modelo simulado: la fábrica completa en los dos modos, los hooks del plugin y la puerta de compilación con un compilador de sustitución.
- **En Windows el adaptador arranca la CLI instalada con npm**: sin `copilot.exe` en el PATH, ejecuta con Node el lanzador del paquete que hay junto a `copilot.cmd`. Comprobado con una estructura simulada, no en Windows.
- **README**: la fábrica en Copilot CLI (preview), con los comandos de instalación que se ejecutaron.

**Cambiado**
- **La carpeta de trabajo es un ajuste** (`ALDC_WORK_DIR`, `aldc.yaml`), no `.claude`. El plugin de Claude Code sigue usando `.claude`.
- **Marketplace:** `aldc-verify` fijado en `v0.4.3`, que hace que la puerta de compilación y el guard actúen también en Copilot CLI.

**Corregido**
- En Copilot CLI los agentes no tenían las herramientas de símbolos AL, y las puertas de escritura del plugin se ejecutaban sin hacer nada.
- Fuera de Claude Code el registro de integración perdía la evidencia de la puerta de compilación, y la fábrica confirmaba su propio estado en la rama.
- El fichero de la retro se revertía donde los planes están versionados.

**Medido y pendiente**
- Con Copilot CLI 1.0.124 sin conexión: los tres plugins instalados (`aldc`, `aldc-verify`, `bcquality`) bastan para que la fábrica termine, y la puerta pasa de `blocked` a `green`. Copilot CLI no instala las dependencias de un plugin.
- El marketplace que lee Copilot CLI en este repositorio (`.github/plugin/marketplace.json`) sigue ofreciendo la colección 5.3.0 con el nombre `aldc`. La CLI nombra los agentes por la entrada del marketplace, así que el plugin de la fábrica solo funcionará desde ahí si esa entrada `aldc` pasa a ser suya. No está decidido.
- Sin ejecutar: los modelos de GitHub (delegación, créditos, tope), un `alc` real, Windows, Copilot Chat, la app de Copilot y Codex.

## [Plugin de Claude Code 6.0.4] - 2026-12-04

Asienta la fábrica tras la medición de la fase 7 (credit-hold y sales-commission). `aldc` y `aldc-extras` pasan a la 6.0.4.

**Corregido**
- **Un Validation-Report con el título dentro del bloque JSON paraba el run.** En sales-commission el validador puso `### Validation-Report (JSON)` como primera línea dentro del bloque ```` ```json ```` y `factory.js` se bloqueó (8,48 USD antes de reanudar). Los dos parsers de informes aceptan ahora el título encima del bloque o dentro, y saltan un bloque que no se puede leer.
- **`firstError` solo miraba los últimos 6.000 caracteres.** Un error impreso al principio de un log largo se perdía. Ahora busca en la salida completa; quien corrige sigue recibiendo el final. (Revisión de Copilot en #163.)
- **`nativePaths` reescribía argumentos que no son rutas.** `--request-target "/v/health"` acababa en `V:/health`. Ahora `/x/<segmento>` solo se reescribe si existe `X:/<segmento>`. (Revisión de Copilot en #163.)
- **Nadie anotaba la puerta de la spec.** Las dos specs dejaban `decisions.md` "para quien invoque". La spec añade ahora su propia línea `SPEC gate`: aprobada en `pre-approved`, `blocked by <IDs>` o la aprobación humana con cada decisión tomada.
- **Dos specs, dos nombres para la selección BCQuality.** Una escribió fuera de la convención y la otra sobrescribió la del arquitecto. La spec escribe ahora `<req>.spec.bcq-selection.json` y nunca sobrescribe `<req>.bcq-selection.json`.
- **El arquitecto declaraba "sin símbolos" sin mirar.** Ahora busca `**/.alpackages/*.app` y consulta los objetos estándar que toca antes de decirlo, y cita la búsqueda (`Symbols: <búsqueda> → <resultado>`).

**Añadido**
- **Lista de firma humana.** Si `<req>.bcq-criteria.json` cita permisos o registro contable y ningún test ha pasado, `factory-run.json` lleva una lista `signoff` (comprobación, objetos, criterios), la línea de resumen la muestra y el informe final la recoge en Not verified. Un run `finished` con elementos ahí está terminado, no firmado.
- **Las decisiones bloqueantes como requisito previo (S1).** La sección 8 de la plantilla de spec tiene una tabla **Material decisions** (`ID | Decision | Mode | Default | Status`). `trace.js gate <req>` sale con 1 mientras haya una decisión `hitl` abierta, sin valor por defecto y sin anotar en `decisions.md`. La spec se queda en Draft en cualquier modo, y `factory.js` pasa la misma puerta antes del investigador, así que se para antes de gastar. Las decisiones con valor por defecto no bloquean.
- Un test comprueba que los manifiestos y los dos marketplaces coinciden y que un `ref` fijado es `v<versión>`.

**Cambiado**
- **La fábrica local deja de ser preview.** `factory.js` está disponible, con revisión y firma humana. El disparo por etiqueta de issue sigue en preview hasta que se ejecute en GitHub.

**Revisión certificada: coste y límites (fase 8, Pleo)**
El run de la fase 8 (78 archivos) mostró que la revisión certificada de BCQuality se llevaba un tercio de cada run, sobre todo por reescribir las mismas fuentes en la caché de prompts.
- **Una cabecera común en caché (H7).** Los contratos de BCQuality y las fuentes numeradas van una sola vez en el prompt de sistema (`--append-system-prompt-file`); cada llamada lleva solo su parte. En Pleo: certificada, 19/19 hojas, escrituras en caché de 4,4M a 0,6M tokens.
- **El tope de cada llamada sale del tamaño de su prompt (H1).** Un tope fijo por hoja hizo fallar las 19 hojas en un diff grande. `--budget-per-leaf` queda como mínimo y como forzado; `--dry-run` muestra los mismos topes que reserva el run.
- **No se reintenta con el mismo tope (H3).** Una llamada que llegó al tope se reintenta una vez con el doble, solo si cabe en lo que queda; si no, el veredicto dice `retry_skipped`.
- **La fábrica pasa a la revisión el presupuesto que queda (H2).** El marcador `{budget}` (o `--max-total-usd`) limita el paso 5d; sin presupuesto, la revisión queda como not-run.
- **Totales en tokens (H6).** La revisión certificada informa de tokens de entrada, escritura y lectura de caché, salida y razonamiento por llamada y en total, y `factory-run.json` los anota junto al coste.
- **Un rechazo de integración repetido bloquea el ticket (H5).** El reintento lleva el texto del rechazo; si el rechazo se repite, el ticket se bloquea en vez de gastar los reintentos que quedan.
- **`tickets.js validate` revisa la tabla Objects (H4).** Una fila con un ID fuera de los `object_ids` del ticket se detecta en el corte, no en la integración.

**Documentación**
- El README, la guía del plugin y las páginas de instalación de la web (EN/ES) describen la 6.0.4: requisitos, instalación desde el marketplace, actualización, instalación desde un clon o en sesiones en la nube, y las formas de trabajar. Hay una infografía de instalación (EN/ES) en `docs/assets/images/`.

**Pasa a la 6.1**
- Un test runner para la fábrica y la #10, integración y verify deterministas por ola. La revisión certificada sigue siendo el paso más caro; falta medir H7 en varios runs de pago.

## [4.2.0] - 2026-06-12

### Correcciones

- **Fase 0 conformidad** (PR #74): contadores contradictorios en CLAUDE.md, 3 enlaces rotos en README, primitivos sin declarar en aldc.yaml (al-triage, skill-manifest, skill-contribution-assistant, al-agent.build-instructions), y fichero `packages/foundation/skills/skill-manifest/SKILL.md` truncado (afectaba al empaquetado del VSIX).
- Contadores del banner de `install.js` alineados con la realidad (10 agentes / 16 skills / 11 workflows / 9 instructions).

### Novedades

- `ARCHITECTURE.md` — mapa fuente ↔ generado ↔ canal de distribución.
- `scripts/check-conformance.js` — verificador de conformidad, integrado en CI.
- `scripts/sync-foundation.js` — sincronización raíz → packages/foundation (fuente del VSIX), con modo `--check` en CI.
- Nota de contexto del ecosistema (CIRCE → Copilot Studio, DELFOS → Power BI) en skill-manifest.

### Eliminaciones

- `packages/foundation/skills/skill-manifest/samples/` (duplicado de `examples/`, sin referencias).

## [4.1.1 – 4.1.8]

- Releases solo de la extensión VS Code en el Marketplace (sin cambios de framework en este repositorio).
