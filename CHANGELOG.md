# ALDC Changelog

> **Collection (5.x): maintenance only since 2026-12-12.** The collection for VS Code Copilot Chat
> is frozen at 5.3.0 and gets security and bug fixes only (5.3.x). New work goes into the `aldc`
> plugin for Claude Code, GitHub Copilot CLI and Codex CLI.
> See [Collection 5.3.0: maintenance only](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/README.md#collection-530-maintenance-only).

## [ALDC plugin 6.1.0 Public Preview] - 2026-12-17

- Run the same factory through Claude Code, GitHub Copilot CLI or Codex CLI. Resume a reviewed plan from the same checkout after stopping the previous runner.
- Compare the original request with linked acceptance criteria before approval. Recheck approved inputs and implementation evidence at delivery.
- Check BCQuality article citations against supplied full texts and changed AL lines. Share repeated paths in large reviews without dropping evidence.
- Refuse a ticket merge after ALDC Verify records a compile error. A retry without evidence cannot clear a previous refusal. A successful recompile lets the ticket proceed.
- Keep the 5.3.0 toolkit and the VS Code 5.4.x migration path separate. Select the shared aldc catalog entry on all three clients.

[Install the preview](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/docs/preview-6-1.md) · [Evaluation and known limits](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/docs/cronus-042-regenerado.md). Runtime tests in Business Central and certified review remain pending.

## [Docs: Learn ALDC 6.0] - 2026-12-14

A guided path in `docs/learn/`, in English and Spanish, for AL developers new to ALDC and for teams on the 5.3.0 collection. It teaches the method by following one requirement, a credit check when a sales order is released, from a sentence to a reviewed branch, and explains the reasons behind 6.0. No change to the collection or to the plugin.

- `docs/learn/index.md`: the idea behind ALDC (people decide, agents work, the evidence proves it), two readers and two ways of working, the workshop and the factory.
- `docs/learn/first-steps.md`: *Your first requirement*, from install to a reviewed branch on Claude Code or Copilot CLI, in the workshop (`/aldc:*`) and in the factory (`factory.js --host claude|copilot`).
- `docs/learn/from-copilot-chat.md`: *Moving from Copilot Chat*, what travels with you and the move with the extension's **Move this project to the aldc plugin** (5.4.x) or by hand.
- `docs/learn/why-the-plugin.md`: why new work moved to the plugin, and why 13 agents became 10 (8 in `claude-plugin/agents/`, 2 in `claude-plugin-extras/agents/`), with the full mapping checked against the files.
- `docs/learn/why-the-factory.md`: what makes an unattended build trustworthy, what stays with a person, and when to choose each way of working.
- Each page has a Spanish version (`*-es.md`). Linked from the README, `docs/index.md`, `docs/index-es.md` and the site navigation.

### En castellano

Nuevo recorrido en `docs/learn/`, en inglés y en castellano, para quien llega nuevo a ALDC y para los equipos que siguen en la colección 5.3.0. Enseña el método siguiendo un requisito, un control de crédito al lanzar un pedido de venta, desde una frase hasta una rama revisada, en Claude Code o en Copilot CLI, en el taller o en la fábrica. Explica también cómo pasar un proyecto desde Copilot Chat, por qué el trabajo nuevo está en el plugin y por qué los 13 agentes de la colección quedan en 10, y qué hace que la fábrica sea de fiar. La colección y el plugin no cambian.

## [Docs: VS Code extension 5.4.x] - 2026-12-14

The VS Code extension is 5.4.x on the Marketplace (5.4.1 at the time of writing; [aldc-vscode-extension](https://marketplace.visualstudio.com/items?itemName=JavierArmestoGonzalez.al-development-collection), tag `v5.4.1`). It installs the same 5.3.0 toolkit, file for file. Since 5.4.0 its Visor reads the plans and tickets of plugin projects and its Project Manager previews a move to the plugin. No change to the collection or to the plugin.

- README, `docs/migrate-from-5.3.md`, `docs/index.md`, `docs/index-es.md`, `docs/start.md` and `docs/start-es.md` describe extension 5.4.x and link to the live Marketplace version (PR #183).
- `docs/two-hosts.md`: the extension shows plugin projects in Visor.

### En castellano

La extensión de VS Code está en la 5.4.x en el Marketplace e instala el mismo toolkit 5.3.0. Desde la 5.4.0, su Visor lee los planes y tickets de los proyectos del plugin y su Project Manager previsualiza el paso al plugin. La documentación lo recoge (PR #183); la colección y el plugin no cambian.

## [Claude Code plugin 6.0.16] - 2026-12-12

A rehearsal on Copilot CLI 1.0.125 (Windows, ALDC 6.0.11, BCQuality 1.11.0) showed the session loading BCQuality from one folder while the plugin's hook briefed the architect from another copy with an older version, no way to know which knowledge index a plugin-mode step would read, a diagnosis tool that stopped for lack of a YAML reader, a role contract acted on after reading 60 of its 411 lines, and hook candidates that could read as a BCQuality consultation. This release corrects the five points. `aldc` and `aldc-extras` move to 6.0.16.

### Fixed
- **One BCQuality copy per session.** The hooks, `certified-review.js`, `index-state.js` and the factory runner resolve BCQuality the same way: `BCQUALITY_HOME` when set, and nothing else (a folder that does not exist, or is not a BCQuality plugin, is reported and never replaced by another copy); on Copilot CLI only a copy beside the plugin, never Claude Code's cache; on Claude Code the copy Claude Code loads. The runner uses the `bcquality` folder among `ALDC_FACTORY_PLUGIN_DIRS`, refuses a `BCQUALITY_HOME` that names another one, hands its root to its steps, and does not use a domain or a consultation that reports another `pluginRoot`. The session context names the problem, or notes another installed copy.
- **The reviewer sees the provenance too**, as Architect and Spec do: root, source, the version its `plugin.json` declares and the git HEAD observed, kept apart.
- **Hook candidates are not a provider execution.** With no match the reviewer reads "no heuristic keyword match", and every candidate list says it neither replaces nor skips the BCQuality route of the contract ("Review natively" is gone). The list follows `BCQUALITY_ENABLED_LAYERS`, and its cache is keyed by the layers and each article's size and time, so an edit without a new version is seen. A brief that asks for a second opinion is told to contrast the evidence it gets, not to run a new consultation.
- **The plugin reads `aldc.yaml` with no `npm install`.** It ships js-yaml 4.1.1 (MIT, unmodified `dist/js-yaml.min.js`) in `tools/vendor/`; `config.js` and `aldc-validate` use an installed copy first.

### Added
- **Knowledge index in plugin mode.** `tools/bcquality/index-state.js status` no longer says `unobserved` in plugin mode: it reports the root and its source, the index a step would use (`--index-path`, `ALDC_BCQ_INDEX_PATH`, or the root's `knowledge-index.json`), whether it is valid and fresh for that root and the layers (checked in Node the way BCQuality checks it, and against the disk), whether this machine can generate one, and the fallback. A fresh index is `reusable`, not `prebuilt`. `build` runs BCQuality's generator with `-IndexPath` and `-EnabledLayers`, refuses a path inside the project, validates the output, keeps the old index when it fails, and writes the run's evidence to `<index>.aldc-evidence.json`; only that run is `generated`. The runner checks the index before its BCQuality steps, builds it only when `ALDC_BCQ_INDEX_PATH` names a runner-owned file, and records its preparation in `provider.index`; the steps, with no shell, record `not-attempted` and use path-based discovery.
- **Role activation, full reading and delegation** (runtime doc, and every role skill): activating a role does not launch its subagent; the contract is read to the end, with the remaining ranges read when a read stops early and any gap declared; a second opinion runs only on request, is logged in `decisions.md` and stays apart from the original report; a delegation names what the specialist opens itself and what it receives as evidence. `/aldc:review` and `/aldc:audit` pass the diff and name their fallback when the host has no subagents.
- Docs: [One BCQuality copy per session](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/docs/bcquality.md#one-bcquality-copy-per-session-6016), with a launcher that gives `--plugin-dir` and `BCQUALITY_HOME` the same folder and restores the variable on exit, and [Knowledge index in plugin mode](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/docs/bcquality.md#knowledge-index-in-plugin-mode-6016).

### What changes for you
- If you load BCQuality with `--plugin-dir`, set `BCQUALITY_HOME` to the same folder. A launcher that clears `BCQUALITY_HOME` while it passes `--plugin-dir` leaves Copilot CLI with no candidates (it no longer borrows Claude Code's copy).
- Update on Claude Code: `claude plugin marketplace update aldc-marketplace`, then `claude plugin update aldc@aldc-marketplace`. On Copilot CLI: `copilot plugin update aldc`. Then open a new session.

### Measured
- Linux container, Node 22, PowerShell 7.7.1, BCQuality 1.11.0 (`39daa48`), no model on either host. `npm test` passes (3 skipped where PowerShell or BCQuality's validator script is absent or present).
- **Index, real BCQuality:** the generator wrote 572 articles; the Node `sourceSnapshot` equals the generator's for all layers and for the default (`[null]`); `inspect` reads it as fresh, and as stale when only the microsoft layer is wanted. `index-state` in plugin mode: missing index `not-attempted`, `ALDC_BCQ_INDEX_PATH` `reusable`, a path inside the project refused, a build outside it `generated` (572 articles, evidence written, BCQuality checkout untouched), a later status `reusable` with that evidence. The factory runner built the same index through `ALDC_BCQ_INDEX_PATH`.
- **Copilot CLI 1.0.125, offline with a stub model** (`scripts/test-copilot-live.js`): both factory modes, the hooks, and the new check that the reviewer is briefed from the BCQuality copy the session loads (with a stale Claude Code cache present) and gets the diagnostic for a missing `BCQUALITY_HOME`. 4 pass; the 2 compile-gate runs need a verify plugin and were skipped.
- **Claude Code, factory and interactive:** covered by the hook, resolver, runner and clean-install tests (`test-claude-surface.js`, `test-factory.js`, `test-bcquality.js`), not by a run with a real model. A clean plugin copy with an empty `PATH` reads `aldc.yaml` through the shipped js-yaml.
- Not measured: Windows, and any run with a real model on either host.

### En castellano

Un ensayo en Copilot CLI 1.0.125 mostró cinco fallos en la integración con BCQuality y esta versión los corrige. Los hooks, la fábrica e `index-state.js` usan una sola copia de BCQuality por sesión: `BCQUALITY_HOME` si está definida (si no existe, lo dicen y no buscan otra), en Copilot CLI la copia junto al plugin y nunca la caché de Claude Code, y en Claude Code la que carga Claude Code. El revisor ve la misma procedencia que el arquitecto. `index-state.js status` dice en modo plugin qué índice de conocimiento usaría un paso, si está vigente para esa raíz y esas capas, si se puede generar y, si no, la alternativa; `build` lo genera fuera del proyecto y guarda la evidencia de esa ejecución. El plugin trae su propio lector YAML. Los candidatos del hook dicen que no sustituyen ni omiten la ruta de BCQuality, y una segunda opinión contrasta lo recibido sin abrir otra consulta. Al activar un rol se lee el contrato completo, sin lanzar un subagente. Si cargas BCQuality con `--plugin-dir`, pon la misma carpeta en `BCQUALITY_HOME`. `aldc` y `aldc-extras` pasan a la 6.0.16.

## [Claude Code plugin 6.0.15] - 2026-12-12

The collection for VS Code Copilot Chat is frozen at 5.3.0, and this release helps a project move from it to the plugin. A 5.3.0 project keeps its own `aldc.yaml`, with `plans.root: ".github/plans"`. The plugin keeps a project's `aldc.yaml`, its tools (the factory, tickets, integration) read `plans.root` from it, and its agents write to `.claude/plans`: in such a project the two would not find each other's files. `aldc` and `aldc-extras` move to 6.0.15.

### Added
- **The initializer warns when `plans.root` is not the plugin's.** `/aldc:al-initialize` (`scripts/init.js`) reads the project's `aldc.yaml` and, when `plans.root` is not `.claude/plans`, says so and how to fix it: move the requirement folders, then set `plans.root` and `audits.root`. It changes nothing by itself.
- **Migration guide:** [Move a project from 5.3.0 to the plugin](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/docs/migrate-from-5.3.md), with the mapping of commands and agents, the steps, what to do with requirements in progress, and how to undo.
- **The collection's maintenance policy** in the README: [Collection 5.3.0: maintenance only](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/README.md#collection-530-maintenance-only).

### What changes for you
- In a project that used 5.3.0, run `/aldc:al-initialize` and follow the guide.
- Update on Claude Code: `claude plugin marketplace update aldc-marketplace`, then `claude plugin update aldc@aldc-marketplace`. On Copilot CLI: `copilot plugin update aldc`. Then open a new session.

### Measured
- The suite (`npm test`) passes, with a new test for the warning (CRLF `aldc.yaml` with a comment, a matching `./.claude/plans/`, and no `plans` key).
- **Not measured:** the guide on a real 5.3.0 project, and a run with a real model (none needed for this change).

### En castellano

La colección para VS Code Copilot Chat queda congelada en la 5.3.0 y esta versión ayuda a pasar un proyecto al plugin. Un proyecto 5.3.0 conserva su `aldc.yaml` con `plans.root: ".github/plans"`: las herramientas del plugin leen esa ruta y sus agentes escriben en `.claude/plans`, así que no se encontrarían. Ahora `/aldc:al-initialize` lo avisa y dice cómo arreglarlo, sin cambiar nada por su cuenta. Nueva guía: [Move a project from 5.3.0 to the plugin](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/docs/migrate-from-5.3.md). `aldc` y `aldc-extras` pasan a la 6.0.15.

## [Claude Code plugin 6.0.14] - 2026-12-12

Stray whitespace is removed by code, the review by domain follows the changed file types, and the initializer warns about instruction files that a second host would also load. A complete run on Windows with 6.0.13 (Copilot CLI, GitHub's models, BCQuality 1.11.0, 44 steps, 880 seconds, 3.61 USD) reviewed security, privacy, ui, performance and style. Its only two findings were runs of spaces in lines the implementer had edited, one in a `CalcFormula` and one in a `ToolTip`. Both were corrected, but each correction cost a model and a full review. The run's retro proposed the changes below. Every change applies to both hosts (Claude Code and Copilot CLI) and to both modes (the factory and the interactive roles). `aldc` and `aldc-extras` move to 6.0.14.

### Added
- **Stray whitespace is found and removed by code.** A new step, `factory.js --step whitespace`, reads the AL lines added since the base commit (new `.al` files in full). It finds runs of spaces inside a string or between tokens, and blanks at the end of a line. It leaves indentation, comments and quoted names such as `"Assigned  To"` alone, and it skips a line that only moved. With `--fix` it rewrites only the lines it found. The factory runs it before the review by domain and again after each correction, then builds once: if the build is green it makes one commit, `style(<req>): stray whitespace in edited lines`; if it is red it puts the lines back and goes on. `"whitespace": "fix"` in `crew.json` (or `--whitespace`) sets the mode: `fix` (default), `report` or `off`. No model, no cost.
- **The interactive roles run the same step.** The Conductor runs it before its review steps and after each correction. `/aldc:develop` runs it before the independent review. `/aldc:review` only lists what it finds, because a review never edits.
- **A spacing rule.** The `al-code-style` rule gains: keep the spacing of a line you edit; change the words, not the layout.
- **The initializer warns about other instruction files.** `/aldc:al-initialize` (`scripts/init.js`) now lists, and never deletes: ALDC 5.3.0 files left in `.github/` (`copilot-instructions.md`, `instructions/al-*.instructions.md`, `agents/al-*.agent.md`, `prompts/al-*.prompt.md`), any other `.github/copilot-instructions.md`, and `AGENTS.md`. Copilot CLI loads all of them in its main session as well as `CLAUDE.md`, so a model there could receive two versions of ALDC's rules. Each warning says why and what to do.

### Changed
- **The review by domain follows the changed file types.** Security and privacy still go first. Next come the domains that the types of the changed files point to, and only then the plain order by matching articles: a table or table extension → `data-modeling`, a permission set → `security`, a report → `reporting`, a query → `query`, an API page → `web-services`, an install or upgrade codeunit → `breaking-changes`. The step's output marks those domains `touched: true`.

### What changes for you
- Nothing to configure. `crew.json` gains `"whitespace": "fix"`.
- After the update, run `/aldc:al-initialize` once in each project. If it lists files, read its advice before you apply.
- Update on Claude Code: `claude plugin marketplace update aldc-marketplace`, then `claude plugin update aldc@aldc-marketplace`. On Copilot CLI: `copilot plugin update aldc`. Then open a new session.
- If you use both hosts in one repository, read [Using both hosts in one repository](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/docs/two-hosts.md).

### Measured
- **Windows, Copilot CLI, GitHub's models, plugin 6.0.13, BCQuality 1.11.0, a new project** (the reason for this release): finished, 44 steps, 880 seconds, 3.61 USD. The review by domain completed security, privacy, ui, performance and style. `style` found two minor findings at medium confidence, both runs of spaces in edited lines, each with a location and a fix hint; 6.0.13's rule sent both to the correction, and the second review approved. Knowledge: three questions, one answer kept. Validation partial: no test runner was configured.
- **Offline, both hosts:** which instruction files each host loads (Claude Code, and Copilot CLI 1.0.124 on Linux in its main session and in a delegated subagent). The table is in the new guide.
- The suite (`npm test`) passes, with new tests for the whitespace finder and fixer (CRLF files, new files, comments and quoted names left alone), the factory step in its three modes, `--step whitespace`, the domain order by file type and the initializer warnings.
- **Not measured:** a run with a real model on 6.0.14, on either host. That was a decision: these changes are deterministic code, covered by the tests above. Also not measured: the step on a real project with Windows line endings, and the warnings on a real project with 5.3.0 installed.

### En castellano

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

## [Claude Code plugin 6.0.13] - 2026-12-12

BCQuality's findings reach the correction, security and privacy are reviewed, and the interactive roles find the plugin on Copilot CLI. A complete run on Windows with 6.0.12 (Copilot CLI, GitHub's models, 43 steps, 1167 seconds, 3.52 USD) executed both BCQuality steps for the first time on that host, and showed three gaps: its two minor style findings (a tooltip with a run of spaces, an indentation) were left in the delivered code because they were at medium confidence; the limit of four domains left security and privacy out, while `web-services` took a place and found nothing to review; and a correction that the next review contradicted had no second chance. Offline, Copilot CLI also showed that the interactive Conductor and `/aldc:review` could not run their BCQuality steps there: that CLI does not expand `${CLAUDE_PLUGIN_ROOT}`. Every change below applies to both hosts (Claude Code and Copilot CLI) and to both modes (the factory and the interactive roles). `aldc` and `aldc-extras` move to 6.0.13.

### Changed
- **A BCQuality minor finding at medium confidence joins the correction when it says where and how.** Until now only minor findings at high confidence did. A minor finding at medium confidence now joins too when it has a file location and a `fix-hint` or `suggested-code`. The `--step review` output marks each finding that a correction takes with `fix: true` and carries its `fix-hint` and `suggested-code`. The Conductor's correction, `/aldc:review` and the direct developer (`/aldc:develop`) follow the same rule.
- **Security and privacy first, and five domains.** The review by domain takes security and privacy first whenever the change matches them (`"priority"` in `crew.json`), then the other matching domains by number of articles, up to five (four until now). A domain whose skill finds nothing to review (`not-applicable`, `no-knowledge`) gives its place to the next matching domain, once; the report records it as `replaces`.
- **A finding that the review repeats gets a second correction.** When the review after the correction of minor findings repeats one of the corrected findings (same file, and the same id or lines at most ten apart), the runner makes one second correction and one more review; after that, what is left is reported. The interactive Conductor (new paragraph "Correction of minor findings") and the direct developer follow the same rule.
- **The step finds its host.** `factory.js --step` and the factory run on Copilot CLI with no `--host`, because that CLI sets `COPILOT_CLI` in its agents' shell. `ALDC_FACTORY_HOST` and `--host` still override it. The Conductor and `/aldc:review` no longer say "add `--host copilot`".

### Fixed
- **On Copilot CLI, the interactive roles did not know where the plugin is.** Copilot CLI does not expand `${CLAUDE_PLUGIN_ROOT}` in an agent's or a skill's text (21 literal occurrences reached the Conductor's model, 2 the review skill's) and does not set it in the agent's shell, so `node "${CLAUDE_PLUGIN_ROOT}/tools/factory/factory.js" --step …` could not run. Under Copilot CLI, the plugin's session hook now gives the main session the plugin's real folder, and its subagent hook gives it to every ALDC subagent, at launch or at start. Claude Code is unchanged: it expands the variable itself.

### What changes for you
- Nothing to configure. `crew.json` now reads `"bcquality": { "questions": 3, "domains": 5, "priority": ["security", "privacy"] }`; `"priority": []` keeps the plain order by articles, a lower `"domains"` saves cost (about 0.4 USD per domain).
- Update on Claude Code: `claude plugin marketplace update aldc-marketplace`, then `claude plugin update aldc@aldc-marketplace`, and open a new session.
- Update on Copilot CLI: `copilot plugin update aldc` (or install again from `javiarmesto/ALDC-AL-Development-Collection:claude-plugin`), and open a new session.
- The guide is in [BCQuality by phase](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/docs/bcquality.md#bcquality-by-phase): which phase calls which skill, in the factory and in the interactive roles, and what happens to each finding.

### Measured
- **Windows, Copilot CLI, GitHub's models, plugin 6.0.12, BCQuality 1.11.0, a new project** (the reason for this release): finished, 43 steps, 1167 seconds, 3.52 USD. Three `al-knowledge` consultations of 50 to 60 seconds (two kept, five and one references; one `no-knowledge`). Review by domain: `ui`, `performance` and `style` completed, `web-services` not applicable; `al-style-review` left two minor findings at medium confidence, each with a location and a `fix-hint`, which were reported and not corrected; security and privacy were left out by the limit. Final review `APPROVED_WITH_RECOMMENDATIONS`. With 6.0.13's rule both findings are marked `fix: true` (checked against that run's report).
- **Claude Code, a real model (Sonnet), `--step review` on the code that run delivered**, with 6.0.13's priority and four places: security and privacy ran first and completed, then `ui` and `performance`, no finding, 42 seconds, 1.73 USD. That order pushed `style`, the one domain with findings to fix, out of the four places; the default is five since then. The run with five places has not been made with a real model.
- **Copilot CLI 1.0.124, offline, Linux**: `COPILOT_CLI=1` is set in an agent's shell; `${CLAUDE_PLUGIN_ROOT}` reaches the model unexpanded in the Conductor's and the review skill's text and is not set in the shell. After the fix, the plugin's folder reaches the main session's first request and a delegated ALDC subagent (the opt-in live test checks both).
- The suite (`npm test`) passes, with new tests for the medium-confidence rule, the second correction, the domain order and the replacement, the host detection and the Copilot CLI note.
- **Not measured:** a complete run with 6.0.13 on either host; the review with five domains, a replacement and a second correction with a real model (offline tests only); the interactive Conductor, `/aldc:review` and `/aldc:develop` on Copilot CLI with GitHub's models; `COPILOT_CLI` on Windows (measured on Linux); `/aldc:audit` (unchanged); `al runtests` as the test command.

### En castellano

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

## [Claude Code plugin 6.0.12] - 2026-12-12

The factory calls BCQuality's skills itself. Two complete runs on Windows (6.0.10 and 6.0.11, Copilot CLI) finished with BCQuality selected by keyword and `provider.executed: false`, `skills-run: []`: the contracts told a role to load the skills "when feasible", and no role did. The interactive roles had the same gap in Claude Code: the Conductor called no BCQuality skill unless the certified review ran. `aldc` and `aldc-extras` move to 6.0.12.

### Added
- **`al-knowledge` before the cut.** When BCQuality is installed, the researcher ends its findings with up to three knowledge questions (`## Knowledge questions`, one per build decision that guidance should settle). The runner puts each one to `bcquality:al-knowledge` in its own step (crew role `knowledge`, the `aldc:al-knowledge-consultant` agent). It keeps an answer only when it repeats the question as asked and every article it cites is a file of the installed BCQuality, writes `knowledge.md` and `knowledge/K-NN.json`, and tells each implementer to apply what bears on its ticket.
- **`al-code-review` by domain before the final review.** The runner takes the knowledge domains of the changed AL files (the plugin's keyword selection, most articles first, up to four) and runs BCQuality's review skill once per domain, each in its own step (crew role `standards`, the `aldc:al-reviewer` agent in the new scope `standards`). The goal is focused ("ui review of the changed AL files"), so BCQuality's Entry dispatches the domain skill. Blocker and major findings gate the final review, minor findings at high confidence go to the correction of minor findings, and the rest are reported. A finding that cites an article BCQuality does not have is dropped and counted. `<req>-bcquality-review.json` keeps the reports, the skills run and what was done with each finding; the spec reviewer is told what ran, so its report no longer says the provider was not executed.
- **The same two steps for the interactive roles: `factory.js [<req>] --step probe|knowledge|review`.** One BCQuality step alone, run from an agent's shell with the runner's own code: isolated subsessions that a model does not compose, the same checks on what comes back, one JSON line as the result and its own log (`bcquality-steps.json`). The Conductor runs `--step knowledge` after the research and gives `knowledge.md` to each implementer, and runs `--step review --base <baseCommit>` before the spec review: blocker and major findings join the one correction, with the minor ones at high confidence. `/aldc:review` runs `--step review --base main` (or `--files`) before it launches the reviewer and shows BCQuality's findings with the report. Each step ends inside the ten minutes a shell call may take. `--step probe` asks no model and costs nothing: it prints whether BCQuality is available (root, version, whether the knowledge and review steps can run, the knowledge domains) or why not, and the Conductor writes that line down as its BCQuality decision.
- **`--bcquality off`**, and `"bcquality": { "questions": 3, "domains": 4 }` in `crew.json`. Every BCQuality step that does not run is logged with its reason (not installed, turned off in `aldc.yaml`, no question, no matching domain, a certified review configured), and one that fails never stops the run.
- **The project's test command.** With no `--test`, the runner uses `ALDC_TEST_RUNNER` or `testing.runner` of `aldc.yaml`, which only the interactive roles read until now, and logs where it came from. `--test none` turns tests off.
- **A BCQuality installed only for Copilot CLI is found.** That CLI keeps no `installed_plugins.json`; the plugin now also looks beside itself and under the CLI's `installed-plugins`.

### Changed
- **The certified BCQuality review is the option on request.** It runs only with `--certified` and is then the provider review of the run: the review by domain is left out. A review by domain is not the whole `al-code-review` composition, and the files and the report say so.
- **In the Conductor the standards axis is the review by domain, and the certified review is on request.** Until now the Conductor ran the certified review on every requirement in `pre-approved` mode and offered it in `human` mode, and the final reviewer marked the selected articles as covered by it. It now runs only when the user or the requirement's documents ask for it; the reviewer is told which case holds (by domain before it, certified after it, or neither) and gives its dispositions accordingly.
- **The Stop hook asks for a BCQuality review, not for a certified one.** In `pre-approved` mode a final report closes when the requirement has a review by domain whose provider ran (`<req>-bcquality-review.json`), or a certified verdict for the current code, or says why BCQuality's review did not run. The final report template has a row for each.
- **Architect and Spec** name the consultation route for Copilot CLI too (`task` there, the Agent tool in Claude Code). The knowledge consultant accepts the skill's file when a host does not list the skill, which is BCQuality's documented route.
- **A `scope standards` brief gets neither the AL rules nor the keyword selection** from the plugin's hook: both belong to a review of the code and would give that step a second job.

### Fixed
- **Budget held by steps still running counted as spent.** Each step reserves its role's budget while it runs. Four BCQuality steps in parallel reserved 1.5 USD each, the fourth found nothing left, and the first complete run with a real model on Claude Code stopped with "budget cap reached: 2.16 of 6 USD". A step that cannot get its role's budget now waits for a running one to end; money really spent still stops the run. Any wave of parallel steps could meet this with a low cap.
- **The Conductor decided by itself that BCQuality was "not configured".** In the first complete run of the interactive Conductor with a real model, the project had no `bcquality` block in `aldc.yaml`; the Conductor took that for "not configured", told the researcher to write `- none` under the knowledge questions, never ran the knowledge step and wrote "not-run" in `decisions.md` without having run it. The contract now starts from `--step probe`: an installed BCQuality is used by default, the researcher alone decides whether a build decision needs a question, and the knowledge step runs whatever the research says.

### Measured
- **Claude Code 2.1.346, a real model (Sonnet), the interactive Conductor from a new project, `pre-approved`** (the same AL app, the real AL compiler, BCQuality 1.10.0): finished in 402 seconds, 3.32 USD (1.78 the Conductor and its subagents, 1.54 the review by domain). Two tickets built in parallel worktrees and integrated, compiling with 0 errors. `--step review` ran before the spec review: four domains completed by BCQuality's skills in 47 seconds, no finding; the final reviewer recorded `provider.executed: true` with `runner-domain-scoped` and approved with no finding (asked once more, because its first answer left `review.security` outside the JSON). No certified review ran and the report says "not-run (not requested)"; the Stop hook let the report close. The validation left one requirement `partial` for a gap that was in the app before the change, reported as an open risk. The knowledge step did not run: the defect above.
- **The same, after the fix, up to the knowledge step**: 101 seconds, 1.38 USD (0.45 the Conductor, 0.93 the three consultations). The Conductor ran the probe and wrote its line in `decisions.md`, the researcher named three questions (ui, data-modeling, security), and `--step knowledge` kept two answers (`partial`, three references each) and dropped one (`no-knowledge`).
- **Claude Code 2.1.346, a real model (Sonnet), the factory from a new project** (the same AL app, the real AL compiler, BCQuality 1.10.0 loaded as a plugin): finished, compiling with 0 errors, in two runs because of the budget defect above (blocked at the review, then resumed with the fix). Three `al-knowledge` consultations through the skill tool, about 30 to 40 seconds and 0.31 USD each: two kept (outcome `partial`, four and two articles cited, each saying what the corpus does not cover) and one not kept (`no-knowledge`). Four domain reviews through the skill tool, about 42 seconds and 0.40 USD each: Entry dispatched `al-ui-review`, `al-performance-review`, `al-style-review` and `al-data-modeling-review`, with worklists of four, three, six and one articles read in full and no finding. Eight more domains matched and were left out by the limit of four, security and privacy among them; the final report says so. The final review recorded `provider.executed: true`, approved with one minor finding, and approved again after its correction. Without the interruption the run adds up to about 5.6 USD and 620 seconds, of which the BCQuality steps are about 2.5 USD. Not seen in that run: an implementer naming a `knowledge.md` article it applied (no ticket result does).
- **`--step review` with a real model** on that project: two domains, 42 seconds, 0.79 USD, both completed.
- **Windows, Copilot CLI, plugin 6.0.11, a new project** (the same AL app): finished, 31 steps, 2.01 USD, 656 seconds. The final review approved with one minor finding, the integration step corrected it, the build stayed green and the second review approved with none; the correction cost about 0.35 USD and 130 seconds. BCQuality: 15 articles selected by keyword, provider not executed.
- **A real model, in Claude Code subagents with read-only tools and no shell**, following the two briefs the runner now sends: one `al-knowledge` consultation completed in about 30 seconds (five articles read, two cited, outcome `partial` with what the corpus does not cover stated), and one domain review completed in about 60 seconds (Entry dispatched `al-ui-review`, ten articles read in full, one minor finding with its citation and suggested code). Both took the skill from its file, since BCQuality is not installed as a plugin in that session.
- **Copilot CLI 1.0.124, offline, stub model, this plugin and BCQuality 1.10.0 loaded**: the reviewer, the knowledge consultant (delegated) and the architect get the `skill` tool, see `bcquality:al-code-review`, `bcquality:al-knowledge` and `bcquality:al-plan-guidance`, and the skill loads. The architect also gets `task`, so it can launch the consultant.
- **Not measured:** a complete factory run with the two BCQuality steps on Copilot CLI, and what a GitHub model does after loading the skill; `/aldc:review` with a real model after this change (its contract changed, the step it calls was run); the Conductor's implementers reading `knowledge.md` (the run after the fix stopped at the knowledge step); a BCQuality finding going through the correction with a real model (the run had none); whether the keyword choice of four domains is the right one; `al runtests` as the test command; the certified review from Copilot CLI.

### En castellano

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

## [Claude Code plugin 6.0.11] - 2026-12-12

What the first complete run from a new project on Windows showed (Copilot CLI, plugin 6.0.10): the run finished, and it shipped a defect its own review had found. `aldc` and `aldc-extras` move to 6.0.11.

### Changed
- **The minor findings of an approved final review get one correction.** The run approved the work with two minor findings and stopped there: a tooltip shipped as "Incidents assigned to you Resolved, closed and cancelled incidents are excluded.", with the corrected line already in the finding. The runner now sends the minor findings the reviewer marks actionable to the integrator once, with their fix hint and suggested code, and reviews once more; the review file and the ticket results are those of the last review. Minor findings of that second review are reported, not corrected again. Three reviews at most: one correction for gating findings, one for minor ones.
- **That correction never stops a run.** It is checked with one build (and the tests, when there is a command) and no fixer: a correction that does not build is set aside in a git stash, logged with its reference, and the run goes on with the code the review approved. It is skipped, and logged as skipped, when the budget or the time left is under three times what the review took. An integrator that changes nothing ends it with no second review.
- **`--minor report`** (or `"minor": "report"` in `crew.json`) keeps the behaviour of 6.0.10: the findings are listed and nothing is corrected. The `review` step of `factory-run.json` names the minor findings and what was done with them, and a `minor-correction` step gives the outcome (`committed`, `no change`, `set aside`).

### Fixed
- **Three figures for the cost of one run.** The report said 1.52 USD, the retrospective 1.62 and the run had spent 1.74: the report is written before the run closes, and a model added the steps up. The reporter is now given the runner's own sum up to its step, and when the run closes the runner writes one line under the report with the run total and, after a resume, the total over the runs of the requirement.
- **The wave step said `parallel: 3` for two tickets.** It now gives how many ran at once.
- **A ticket whose shared-file entries were read left no trace in the log**; only the unread ones did. Both are logged as a `shared` step now.

### Measured on Windows (Copilot CLI, plugin 6.0.10, `aldc-verify` 0.4.3, GitHub's models, the same AL app, a new project)
- Finished: 24 steps, 1.74 USD, 491 seconds, every role at its first attempt.
- `aldc-verify` was found beside the plugin and compiled green before any change and after integration.
- Both tickets were built in their worktrees and merged; the implementer of the ticket with shared files gave its two permission entries in a shape the runner read, and the integration step applied them.
- The final review met the nine criteria with two minor findings; the validation gave both requirement points covered; the matrix gave both "met by review only" (no test command).
- No `blocked.md`, the ticket results carry the verdict, and the report does not give the open run as a risk (the three corrections of 6.0.10).
- Not exercised by this run: the hand-over to the integration step of entries the runner cannot read (6.0.9), since they were read.
- Still open: 6.0.11 has not run on Windows; BCQuality is selected by keyword on that host, since the reviewer has no shell there, and there is no certified BCQuality review; there is no test command, so criteria about behaviour at runtime are met by reading the code only; the credit cap; `agent` mode on Windows.

### En castellano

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

## [Claude Code plugin 6.0.10] - 2026-12-12

Three details of what a finished run leaves behind, found when the run blocked with 6.0.8 was resumed on Windows with 6.0.9. `aldc` and `aldc-extras` move to 6.0.10.

### Fixed
- **`blocked.md` of an earlier run outlived the run that got past it.** The resumed run finished and the file still gave the first run's reason; the reporter listed it as an open risk. It is now removed before the report (logged as an `unblocked` step). A run that blocks after that writes it again.
- **Ticket results kept saying "Review: pending final review" after the review had passed.** They now carry the verdict and the name of the review file.
- **The reporter reported the run's own state as a risk.** While it writes, `factory-run.json` reads `running`; its brief now says so.

### Measured on Windows (Copilot CLI, plugin 6.0.9, `aldc-verify` 0.4.3, GitHub's models, the same AL app)
- The run blocked with 6.0.8 was resumed with the plain command, no `--verify`: finished, 19 steps, 1.01 USD, 285 seconds.
- `aldc-verify` was found beside the plugin (a user folder with a non-ASCII character in its path) and compiled green before resuming and after integration.
- Both blocked tickets were checked again and nothing was built twice: no researcher, cutter or implementer ran.
- The integration step added the two permission lines from the ticket; the result of that ticket says so.
- The final review met the nine criteria, "unchanged" and "compiles" included, with two info findings; the matrix gave both requirement points "met by review only" (no test command); the validation gave one covered and one partial (a runtime check that stays manual).
- Still open: a complete run from a fresh project with 6.0.9 or later; what the implementer writes under "Shared File Entries" on that host (a resumed run does not see it); BCQuality is selected by keyword on that host, since the reviewer has no shell there; a minor finding is reported and not corrected; there is no certified BCQuality review on the Copilot host; the credit cap; `agent` mode on Windows.

### En castellano

Tres detalles de lo que deja una ejecución terminada, vistos al reanudar en Windows con la 6.0.9 la ejecución que la 6.0.8 dejó bloqueada. `aldc` y `aldc-extras` pasan a la 6.0.10.

**Corregido**
- **El `blocked.md` de una ejecución anterior seguía ahí después de superarla**, y el informe lo daba como riesgo abierto. Ahora se borra antes del informe.
- **Los resultados de los tickets seguían diciendo "pendiente de revisión final"** con la revisión ya pasada. Ahora llevan el veredicto.
- **El informe daba como riesgo el propio estado de la ejecución** (`running` mientras se escribe). Su encargo ahora lo aclara.

**Medido en Windows**
- La ejecución bloqueada se reanudó con el comando sin `--verify` y terminó: 19 pasos, 1,01 USD, 285 segundos. Encontró `aldc-verify` sola, no construyó nada dos veces, añadió las dos líneas de permisos y la revisión final dio por cumplidos los nueve criterios.
- Pendiente: una ejecución completa desde un proyecto nuevo con la 6.0.9 o posterior; la revisión certificada de BCQuality en el host de Copilot; el tope de créditos; el modo `agent` en Windows.

## [Claude Code plugin 6.0.9] - 2026-12-12

Found by the third complete run of the factory on Copilot CLI on Windows, with 6.0.8. `aldc` and `aldc-extras` move to 6.0.9.

### Fixed
- **A build command that could not run was taken for a red build.** The run was given `--verify "node <path>\scripts\al-verify.js --l1"` with an empty path, so the command was `node \scripts\al-verify.js` and failed with "Cannot find module". The runner sent two fixers to correct code that compiled, marked both tickets `blocked` and reported "does not build": 357 seconds and 1.15 USD. A command that cannot run (a missing script or program) is now told apart from a build that fails: the step is logged as `cannot-run`, no fixer is sent, what the step changed is kept in a wip commit, the merged tickets stay in progress and the run stops saying which command to correct.
- **The build command is tried once before any role runs.** On a first run the runner executes it on the untouched checkout. A command that cannot run, or a build that is already red, stops the run there, before the researcher is paid for.
- **A ticket that lists shared files and gave no entry the runner could read lost them.** The implementer of the second ticket wrote its "Shared File Entries" section, the runner read 0 entries from it and the page shipped without its permission lines. Two changes. The reader now accepts the shapes implementers write: the file in backticks or bold with a note before the colon, the lines of a file as bullets or a code block under it, a two-column table, and a path into the worktree. And when a ticket lists shared files and still gives no readable entry, the integration step gets the ticket and what the implementer wrote, and adds what the ticket needs; the log says which of those files it changed, and the ticket result says the entries came from the ticket.
- **A run after a red build did not resume.** Tickets that were merged and then blocked because the build stayed red were left `blocked`, and the next run stopped at "blocked tickets", although `blocked.md` says it resumes. They are now put back in progress and built and tested again, without building them twice.

### Changed
- **With no `--verify`, the CLI uses `aldc-verify`'s compile check when that plugin is installed beside this one.** It is looked for next to the plugin (Copilot CLI) and in the plugin cache; `ALDC_VERIFY_ROOT` names its folder outright. `factory-run.json` records the command in a `verify-command` step. `--verify none` turns the build check off, and a `verify` in `crew.json` or on the command line still wins. Before, the runner's own build was not-run unless a command was typed by hand, which is how the wrong path above came about. Where `aldc-verify` is installed and cannot compile (no compiler on the machine), the command is dropped, the step says why and the build is not-run, as before. The lookup in the Claude Code plugin cache was checked with a simulated layout only.
- `blocked.md` lists the tickets in progress too.

### Measured on Windows (Copilot CLI, plugin 6.0.8, `aldc-verify` 0.4.3, GitHub's models, the same AL app)
- The correction of 6.0.8 held: the cutter stopped after the cut (75 seconds, no `overreach` step), both implementers built in their worktrees behind the compile gate (55 and 60 seconds) and both tickets were merged.
- The run was blocked at the build after integration, for the first reason above. The code was sound: both gates were green and `aldc-verify`'s own report in the project had 0 errors. The final review, the matrix, the validation and the report did not run.
- The permission lines of the new page were not on the branch, for the third reason above.
- Checked on Linux with Copilot CLI offline, a stub model and the real compiler: see the pull request.
- Still open: a minor finding is reported and not corrected; after a correction made by the validation step the review and the matrix are not run again; there is no certified BCQuality review on the Copilot host; the credit cap; `agent` mode on Windows.

### En castellano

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

## [Claude Code plugin 6.0.8] - 2026-12-11

Found by the second complete run of the factory on Copilot CLI on Windows, with 6.0.7. `aldc` and `aldc-extras` move to 6.0.8.

### Fixed
- **The role that cuts the tickets could build them, and the run went on as if the crew had.** In that run the cutter, after cutting, implemented both tickets in the main checkout, marked them `done`, wrote their results and the final report, and tried to start the certified review: 461 seconds and 0.53 USD. No implementer ran, so there was no worktree, no compile gate per ticket and no integration check, and the final report was the cutter's. The runner now holds the cutter to the cut. What it changed in files that ship is set aside in one `git stash` (nothing is lost), tickets it marked built go back to `ready`, the results and the report it wrote are removed, and the log gets an `overreach` step that names all of it. The crew then builds the tickets. The reporter is held the same way.
- **The tickets skill said "then continue" after the approved-cut gate in pre-approved mode.** A session read it as "go on and build". It now says the workflow ends there, builds nothing and starts no other workflow. The cutter's brief says the same.
- **The final reviewer had no way to see what only a shell shows.** It left "unchanged" and "compiles" as not evaluated for want of a diff and of build evidence. Its brief now carries the diff against the base (up to 60000 characters) and what the runner itself built and tested, with not-run said as not-run.
- **The log did not say what gated a review.** The report file is overwritten by the next attempt, so the finding that caused a correction was lost. The `review` step now lists its gating findings.

### Measured on Windows (Copilot CLI, plugin 6.0.7, `aldc-verify` 0.4.3, GitHub's models, the same AL app)
- The run finished: 18 steps, 1.70 USD, 809 seconds.
- The corrections of 6.0.7 held: the first final review gated (`gating: 1`), the integration step corrected and committed, the second review did not gate; the matrix read the reviewer's criteria (seven met, two not evaluated); every BCQuality article got its own disposition.
- No implementer ran, for the reason above. The reporter and the shared-file log of 6.0.7 were therefore not exercised.
- Checked on Linux with Copilot CLI offline, a stub model and the real compiler: a cutter that builds everything is undone (six files in the stash, two tickets back to `ready`, three plan files removed), both implementers build in their worktrees behind the compile gate, the reporter writes the report and the result compiles with no errors.
- Still open: the runner has no build command unless `--verify` is given, so on this host its own build stays not-run; a minor finding is reported and not corrected (a duplicated tooltip text shipped in that run); after a correction made by the validation step the review and the matrix are not run again; there is no certified BCQuality review on the Copilot host; the credit cap; `agent` mode on Windows.

### En castellano

Encontrado en la segunda ejecución completa de la fábrica con Copilot CLI en Windows, ya con la 6.0.7. `aldc` y `aldc-extras` pasan a la 6.0.8.

**Corregido**
- **El rol que corta los tickets podía construirlos, y la ejecución seguía como si lo hubiera hecho el equipo.** Tras el corte implementó los dos tickets en la carpeta principal, los marcó como hechos y escribió sus resultados y el informe final (461 segundos, 0,53 USD). No se ejecutó ningún implementador: ni worktrees, ni puerta de compilación por ticket, ni control de integración. Ahora la fábrica lo deshace: guarda en un `git stash` lo que cambió en ficheros del producto, devuelve los tickets a `ready`, borra los resultados y el informe que escribió y lo anota en un paso `overreach`. Después construye el equipo. Al informador se le aplica lo mismo.
- **La skill de tickets decía "then continue" tras aprobar el corte en modo pre-aprobado**, y una sesión lo leyó como "sigue y construye". Ahora dice que el flujo termina ahí.
- **El revisor final no podía ver lo que solo enseña una terminal.** Su encargo lleva ahora el diff contra la base y lo que la fábrica compiló y probó.
- **El registro no decía qué hallazgo había frenado una revisión.** El paso `review` los lista.

**Medido en Windows**
- La ejecución terminó: 18 pasos, 1,70 USD, 809 segundos. Las correcciones de la 6.0.7 funcionaron: la revisión final frenó, se corrigió y la segunda pasó.
- Pendiente: la fábrica no tiene comando de compilación propio si no se le pasa `--verify`; los hallazgos menores se informan pero no se corrigen; no hay revisión certificada de BCQuality en el host de Copilot; el tope de créditos; el modo `agent` en Windows.

## [Claude Code plugin 6.0.7] - 2026-12-11

Defects found by the first complete run of the factory on Copilot CLI on Windows with GitHub's models. They are in the factory runner, so they apply to Claude Code as well. `aldc` and `aldc-extras` move to 6.0.7.

### Fixed
- **The final review let a `NEEDS_REVISION` pass.** The reviewer returned its findings inside `review`, not at the top of the report as the contract says, and the runner looked only at the top: it logged `gating: 0` for a report with one major finding and went on. The runner now reads findings in both places, and a `NEEDS_REVISION` verdict with no blocker or major finding still stops the run for a correction, naming the unmet criteria. Replaying the report of that run through the fixed gate gives one gating finding.
- **The traceability matrix read "not evaluated" for every criterion.** The reviewer gave `review.criteria` as a list of `{ id, status }`; the contract's form is an object of lists. `trace.js` reads both.
- **The reviewer was told a certified BCQuality review would follow when none was configured.** It marked 15 articles as covered by a review that never ran. The brief now says which case applies, and without a certified command each selected article gets its own disposition.
- **The reporter tried to run the certified review itself.** It spent 270 seconds starting another CLI, which failed at sign-in. Its brief now says it only reports: what `factory-run.json` records as not-run stays not-run.
- **Shared-file entries could be lost without a trace.** In that run a ticket that listed the two permission sets as shared files came back with no entry, and its page was integrated without a grant. Why the entries did not arrive is not established: the evidence was not kept. From now on the runner also reads the `### Shared File Entries` section from an earlier answer of the same agent when its last answer has none (the Copilot CLI host keeps them; an agent sent back by the compile gate can end on a short "fixed"), logs a `shared` step with what the implementer said when a ticket that lists shared files returns no entry, and says so in the ticket's result. With the gate fixed, the final review catches such a miss and the integration step corrects it.

### Measured on Windows (Copilot CLI, plugin 6.0.6, `aldc-verify` 0.4.3, GitHub's models, an existing AL app of 25 files)
- The run finished: 27 steps, 1.84 USD, 703 seconds.
- Both tickets were built in their worktrees at the first try (0.18 and 0.16 USD, about a minute each) and compiled green there. One implementer ran the compile itself, so the agent has a shell on Windows since 6.0.6.
- The validator caught what the review gate let through: a requirement contradicted, one correction by the integration step, then covered and partial.
- The delivered AL, compiled afterwards on Linux with `alc` 18.1: 0 errors, 0 warnings.
- Checked on Linux with Copilot CLI offline, a stub model and the real compiler: the same scenario with the fixed runner stops at the review (`gating: 1`), the integration step adds the permission lines, the second review approves and the run finishes.
- Still open: after a correction made by the validation step the review and the matrix are not run again, so their files can be stale; a `FAILED` verdict with no finding does not gate; there is no certified BCQuality review on the Copilot host; the credit cap; `agent` mode on Windows.

### En castellano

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

## [Claude Code plugin 6.0.6] - 2026-12-11

Two defects found by the first run of the factory on Copilot CLI on Windows with GitHub's models (Copilot CLI 1.0.125). `aldc` and `aldc-extras` move to 6.0.6. On Claude Code the agents get the same tools as before (checked with Claude Code 2.1.345 against a stub endpoint for the implementer, the conductor and triage).

### Fixed
- **On Copilot CLI on Windows an agent that lists `Bash` had no shell.** There the shell tool is `powershell`, and `Bash` names nothing. The implementer could not create a folder, compile or run anything: it wrote no file, said so, exited 0, and the factory blocked both tickets after three empty tries each. A probe on that machine gave `powershell` for `execute`, `shell` and `powershell`, and no shell for `Bash`; on Linux `Bash`, `execute` and `shell` give `bash` and `powershell` gives nothing. The agents with a shell (implementer, conductor, triage; agent builder and presales in `aldc-extras`) now list `execute` next to `Bash`. Not yet run again on Windows with this change.
- **The BCQuality notice of SessionStart failed where there is no `bash`.** It was a shell script (`bash …/precondition_hook.sh`); Copilot CLI on Windows runs hooks in PowerShell and reported `"bash" is not recognized`. It is now `hooks/bcquality-notice.js`, with the same words. Every hook of both plugins is a Node command, and a test keeps it so.
- **A failed role left no reason in `factory-run.json`.** Only `ok: false` and the exit code were kept, so a run blocked by a wrong model name read "the researcher returned nothing to persist" and nothing else. A failed role step now carries its `error`.
- **An implementer that left nothing to integrate was not quoted.** The integration step recorded `empty` and discarded what the agent had said. Its answer (the first 600 characters) is now in the `integrate` step and in the ticket's result file when the ticket ends blocked.

### Measured on Windows (Copilot CLI 1.0.125, GitHub's models, a project with no AL app yet)
- The adapter started the CLI. Research, the cut and the retro ran; the session delegated to `aldc:al-researcher` and `aldc:al-implementer` as told.
- An agent's `model: sonnet` resolved to `claude-sonnet-5.5` (`modelSelectionSource: agent_definition_default`).
- The usage file reports credits: the run cost 1.19 USD at 0.01 USD per credit, each implementer try 0.10 to 0.15.
- A literal placeholder in `ALDC_FACTORY_MODEL` made the first role fail in 26 seconds at no cost.
- Still open: a complete run on Windows, the compile gate with a real `alc` (the test project had no `app.json`), and the credit cap.

### En castellano

Dos defectos encontrados en la primera ejecución de la fábrica con Copilot CLI en Windows y los modelos de GitHub. `aldc` y `aldc-extras` pasan a la 6.0.6. En Claude Code los agentes reciben las mismas herramientas que antes.

**Corregido**
- **En Copilot CLI sobre Windows un agente que declara `Bash` se quedaba sin terminal.** Allí la herramienta se llama `powershell`. El implementador no podía crear carpetas ni compilar: no escribía nada, lo decía y terminaba bien, y la fábrica bloqueaba los tickets tras tres intentos vacíos. Los agentes con terminal declaran ahora también `execute`, que esa CLI convierte en `powershell` en Windows y en `bash` en el resto (medido en las dos plataformas). Falta repetir la ejecución en Windows con el cambio.
- **El aviso de BCQuality del inicio de sesión fallaba donde no hay `bash`.** Era un script de shell; ahora es `hooks/bcquality-notice.js`. Todos los hooks de los dos plugins son comandos de Node.
- **Un rol que fallaba no dejaba el motivo en `factory-run.json`**, y **la respuesta de un implementador que no dejaba cambios se perdía**. Ahora se guardan el `error` del rol y el principio de esa respuesta.

**Medido en Windows**
- La CLI arranca, la sesión delega en los agentes `aldc:`, el `sonnet` de los agentes se resuelve a `claude-sonnet-5.5` y el coste se registra (1,19 USD en la ejecución).
- Pendiente: una ejecución completa en Windows, la puerta de compilación con un `alc` real y el tope de créditos.

## [Claude Code plugin 6.0.5] - 2026-12-11

Copilot port: a host-neutral factory core (phase 0) and a Copilot CLI host (phase 1), as a preview. `aldc` and `aldc-extras` move to 6.0.5.

Taking the factory to GitHub Copilot (CLI, app, cloud agent). Phase 0 removes what tied the core to one host. Phase 1 adds the Copilot CLI host adapter and makes the plugin's agents and hooks work when Copilot CLI loads it. The Copilot CLI host is a preview: it was measured offline with a stub model, not against GitHub's models. On Claude Code nothing changes: its agents get the same tools (checked with Claude Code 2.1.345 against a stub endpoint) and its hooks the same input and output.

### Added
- **Copilot CLI host adapter** (`tools/factory/hosts/copilot.js`, `factory.js --host copilot`). One `copilot -p` per role: the role's agent by delegation or `--agent` (see below), `--plugin-dir` for the plugin, `--add-dir` for the plan folder when the role runs in a worktree, `--allow-all --no-ask-user` because the run is unattended, and `--deny-tool` for `git push` and `git merge`, which the runner does itself. The answer is the last assistant message of the JSONL output; the cost is the AI credits of `--usage-output-file` at 0.01 USD each; the role budget becomes `--max-ai-credits` (at least 30, the CLI's floor). Settings: `ALDC_FACTORY_COPILOT`, `ALDC_FACTORY_MODEL`, `ALDC_FACTORY_PLUGIN_DIRS`, `ALDC_FACTORY_DENY`.
- **An opt-in test runs the factory through the real Copilot CLI** (`ALDC_COPILOT_BIN=<copilot> node --test scripts/test-copilot-live.js`). The CLI runs offline against a stub model provider, so it needs no model and no sign-in. With Copilot CLI 1.0.124 and the 6.0.4 Claude Code plugin loaded as it is, the run finishes: research, cut, two implementers in parallel worktrees, integration, review, validation, report and retro.

- **A role with an agent is delegated to it, as on Claude Code** (`ALDC_FACTORY_AGENT_MODE`, `delegate` by default, or `agent`). Only a delegation gets the plugin's brief (AL rules, autonomy, Standard Flow, BCQuality selection); with `--agent` the write gates and the session context apply and the brief does not. The role's answer is read from the agent's own records, not from what the session repeats, and a session that ends without delegating is a failed call. A configured model is named in the delegation, because `--model` reaches only the delegating session.
- **A live test runs the factory with the compile gate on the real CLI** (`ALDC_VERIFY_PLUGIN_DIR=<a checkout of aldc-verify-plugin>`, next to `ALDC_COPILOT_BIN`), in both agent modes, with a stand-in compiler: one ticket starts with AL that does not compile.
- **The second live test runs the plugin's hooks on the real CLI**: session context, Flow Scout, the subscriber gate and the brief of a delegation. The first one now runs the factory in both modes.

- **The Copilot adapter starts the CLI from an npm install on Windows.** There an npm install leaves a `copilot.cmd` shim on the PATH, which a spawn with no shell cannot start and which could not carry a prompt with line breaks. With no `copilot.exe` on the PATH, the adapter runs the launcher script of the package next to the shim with Node; `ALDC_FACTORY_COPILOT` also takes that script (`.js`) or a path to the shim. Running the launcher script with Node passes the five live tests on Linux; the Windows lookup was checked with a simulated layout only, not on Windows.
- **README: the factory on Copilot CLI (preview)**, with the install commands that were run and the settings of the adapter.

### Measured with Copilot CLI 1.0.124 (offline, stub model), and what is still open
- **Installed plugins work too.** `copilot plugin install javiarmesto/ALDC-AL-Development-Collection:claude-plugin`, `copilot plugin install javiarmesto/aldc-verify-plugin` and `bcquality@bcquality` (after `copilot plugin marketplace add microsoft/BCQuality`) install `aldc` 6.0.4, `aldc-verify` 0.4.3 and `bcquality` 1.11.0. Installing `aldc` installs neither dependency and says nothing about them. With the three installed and no `--plugin-dir`, the factory finishes in delegate mode with the gate going `blocked`, then `green`. The CLI marks an install by repository as deprecated in favour of `plugin@marketplace`.
- **The factory plugin cannot be installed from this repository's marketplace on Copilot CLI yet.** When both files exist the CLI reads `.github/plugin/marketplace.json`, not `.claude-plugin/marketplace.json`, and there `aldc` is the 5.3.0 collection. The CLI names a plugin's agents after the marketplace entry, not after `plugin.json`: the same plugin installed from an entry called `aldc-factory` exposes `aldc-factory:al-researcher`, and the factory, which asks for `aldc:al-researcher`, stops at the first role. Offering it there means giving the `aldc` entry to this plugin. That is not decided.
- The CLI loads the Claude Code plugin from `--plugin-dir` without changes: its skills, its MCP servers and its agents, whose names are `aldc:<agent>`.
- An agent gets only the tools its file lists, under this CLI's names. For an MCP tool that is `<server>/<tool>` or `<server>/*`; the model then sees `<server>-<tool>`. `<plugin>/<server>/*`, the bare server name and `<server>-*` do nothing. Of the plugin's three servers only `al-symbols-mcp` could be reached here; `al/…`, `bc-profiling/*` and `bc-snapshot/*` follow the same rule and were not run.
- The CLI runs the plugin's Claude Code hooks. SessionStart, PreToolUse, PostToolUse and Stop fire, with Claude Code's event and tool names (`Write`, `Edit`, `Read`, `Agent`) and the CLI's own argument names (`path`, `file_text`, `old_str`/`new_str`, `agent_type`); MCP tools keep the CLI's names. It honours a PreToolUse deny, a rewritten delegation (`updatedInput`), a PostToolUse block and a Stop block, also for the tool calls of a delegated agent. It reads session context only from a top-level `additionalContext`. `SubagentStart` does not fire with the plugin's matcher, nor for `--agent`; Stop also fires when a delegated agent ends, with that agent's own session id, so the stop guard stays silent for it.
- **The compile gate does not run there with `aldc-verify` 0.4.2.** The CLI does not load a plugin's dependencies from `--plugin-dir`, so `aldc-verify` has to be passed as a second directory (`ALDC_FACTORY_PLUGIN_DIRS`). Even then none of its hooks run: they are written as `command` plus `args`, a form this CLI skips without a message. Written as one command string they all run, and the gate compiles, but its exit 2 is shown as a warning and the session ends with the broken AL in place. With both changed in a local copy of `aldc-verify` (one string per hook; a JSON `decision: block` under `COPILOT_CLI`), the errors reach the model, it fixes the file and the gate records `blocked`, then `green`, in a session with `--agent` and in a delegated agent working in a ticket worktree; the guard denies `git add -A`, `git commit -a`, a force push and `gh pr merge`. Claude Code 2.1.345 gives the same `blocked`, then `green` with the one-string form. All of this used a stand-in compiler, not `alc`. Those two changes ship in `aldc-verify` 0.4.3, which the marketplace now pins. On Copilot CLI the plugin still has to be installed by itself or passed as a second directory (`ALDC_FACTORY_PLUGIN_DIRS`). With 0.4.3 loaded as a second directory the whole factory finishes there in both agent modes: the gate stops a ticket whose AL does not compile, the implementer gets the errors and fixes it, and each ticket is compiled in its own worktree and the integrated branch in the main checkout. A delegated agent is compiled twice when it is red, once for each of the two stop events that CLI fires.
- The CLI warns about the `color` field of the agent files and ignores it. An agent's `model: sonnet` is used unless `--model` is passed; whether Copilot accepts that name was not checked.
- **Not run against GitHub's models.** An offline run reports no AI credits, so the cost conversion and the behaviour of `--max-ai-credits` at the cap come from the documentation only. A delegation depends on the session's model calling the task tool as told; the stub does, a real model was not tried.

### Changed
- **The working folder is a setting, not `.claude`.** `factory.js` and `integrate.js` put ticket worktrees in `<work.dir>/worktrees` and read the compile gate's record from `<work.dir>/.aldc-verify/state.json`. `work.dir` comes from `ALDC_WORK_DIR`, then `aldc.yaml` (`work: dir:`), then `.aldc`. The Claude Code plugin ships `work: dir: ".claude"`, so its paths stay as they were; the root tools, the Copilot CLI copy and the Codex copy now use `.aldc` instead of writing under another host's folder. A value outside the project (absolute, with `..`, `.` or `.git`) is not taken.
- **Marketplace:** `aldc-verify` is pinned to `v0.4.3`. That release writes each hook as one command string and, under Copilot CLI, blocks a red compile with a JSON answer, so the compile gate and the guard act there too. On Claude Code nothing changes.
- **`crew.json` names the Copilot agent of each role** (`aldc:al-researcher`, `aldc:al-implementer`, `aldc:al-reviewer`), next to the Claude one. A host with no entry runs a plain prompt.
- `factory.js --host` reads its default from `ALDC_FACTORY_HOST` (still `claude` when unset) and lists the adapters that ship when the name is wrong. The cutter prompt names the tickets skill before the Claude Code slash command.

### Fixed
- **Under Copilot CLI the ALDC agents had no AL symbol tools.** They listed their MCP tools under Claude Code's names only. Each agent of the Claude Code plugin now lists, next to every `mcp__<server>__<tool>`, the `<server>/<tool>` name Copilot CLI reads; a test keeps the two lists in step. Researcher, implementer and reviewer get the six symbol tools there, and the reviewer stays read-only.
- **Under Copilot CLI the plugin's write gates ran and did nothing.** Flow Scout and the subscriber gate looked for `file_path` and `content`, which that CLI calls `path` and `file_text`, and Flow Scout did not count a lookup through `al-symbols-mcp-<tool>` as looking at the publisher. `agent-brief.js` looked for `subagent_type` and briefed no delegation, and the session context was printed where that CLI does not read it. The hooks now read either host's names (`toolFile`, `toolText`, `agentType`, `forHost` in `aldc-runtime.js`); under Copilot CLI (`COPILOT_CLI` set) the session context is also given at the top level.
- **Outside Claude Code the integration record lost the compile gate's evidence.** It was read from `<work.dir>/.aldc-verify/state.json`, but `aldc-verify` writes it under `.claude` on every host. With the default working folder (`.aldc`) a merged ticket's record said `gate: null` although the gate had run. `.claude` is now read too.
- **Outside Claude Code the factory committed its own state.** Only `.claude/` was left out of an integration. With plans in `.github/plans` (root tools, Copilot) the integration commit took `factory-run.json`, `integration.json` and the tickets, and left the tree dirty with the rest. Every surface now leaves out the same things: `work.dir`, `plans.root`, `audits.root` and the folders agent hosts keep in a project (`.claude`, `.agents`, `.aldc`), so a project worked from two hosts does not get one host's files committed by the other. The requirement branch carries what ships; plans stay on disk for the person who commits them, as they already did on Claude Code.
- **The retro's own file was put back where plans are versioned.** A retro may not change tracked files, so with a tracked `retro.md` (plans committed by hand, on any surface) its update was reverted and the step still said `written`. Files in the requirement's plan folder are now left alone; code it touches is still put back.
- `tickets.js` skipped only `.claude` when it looked for `app.json`; it now skips the working folder too, whose worktrees hold a copy of every app.

### Still open, and moved to 6.1
- A run against GitHub's models with a real `alc`: whether a model delegates as told, the cost in AI credits and what `--max-ai-credits` does at the cap. A run on Windows.
- Which plugin the `aldc` entry of the Copilot CLI marketplace names, and what becomes of `copilot-cli-plugin/` 5.3.0.
- Copilot Chat in VS Code, the Copilot app and the cloud agent were not measured. Codex has no host adapter.
- From 6.0.4: a test runner for the factory, and deterministic integration and verify per wave.

### En castellano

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

## [Claude Code plugin 6.0.4] - 2026-12-04

Settles the factory after the fase-7 measurement (credit-hold, sales-commission). `aldc` and `aldc-extras` move to 6.0.4.

### Fixed
- **A Validation-Report with its title inside the JSON block stopped the run.** In sales-commission the validator wrote `### Validation-Report (JSON)` as the first line inside the ```` ```json ```` fence, and `factory.js` blocked (8.48 USD before the resume). Both report parsers now accept the title above the block or inside it, and skip a block that does not parse.
- **`firstError` searched only the last 6,000 characters.** An error printed early in a long build log was lost. It now searches the whole output; the fixer still gets the tail. (Copilot review on #163.)
- **`nativePaths` rewrote arguments that are not paths.** `--request-target "/v/health"` became `V:/health`. A `/x/<segment>` is now rewritten only when `X:/<segment>` exists. (Copilot review on #163.)
- **Nobody recorded the spec gate.** Both specs left `decisions.md` "for the caller". The spec now appends its own `SPEC gate` line: pre-approved pass, `blocked by <IDs>`, or the human's approval with each decision taken.
- **Two specs, two names for the BCQuality selection.** One wrote outside the convention, the other overwrote the architect's file. The spec now writes `<req>.spec.bcq-selection.json` and never overwrites `<req>.bcq-selection.json`.
- **The architect declared "no symbols" without looking.** It now globs `**/.alpackages/*.app` and queries the standard objects it touches before it says so, and cites the search (`Symbols: <search> → <result>`).

### Added
- **Human sign-off list.** When `<req>.bcq-criteria.json` cites permissions or ledger posting and no test ran green, `factory-run.json` gets a `signoff` list (check, objects, criteria), the summary line prints it and the final report lists it under Not verified. A finished run with items there is finished, not signed off.
- **Blocking decisions as a precondition (S1).** Spec template section 8 has a **Material decisions** table (`ID | Decision | Mode | Default | Status`). `trace.js gate <req>` exits 1 while a `hitl` decision is open, has no default and `decisions.md` does not record it. The spec keeps a failing spec in Draft in any mode, and `factory.js` runs the same gate before the researcher, so it blocks before spending. Decisions with a default do not block.
- A test checks that plugin manifests and both marketplaces agree and that a pinned `ref` is `v<version>`.

### Changed
- **The local factory is out of preview.** `factory.js` is available, with human review and sign-off. The GitHub issue-label trigger stays in preview until it has run on GitHub.

### Certified review: cost and limits (fase 8, Pleo)
The fase-8 run (78 files) showed the certified BCQuality review spending about a third of each run, mostly rewriting the same sources to the prompt cache.
- **One shared, cached head (H7).** The BCQuality contracts and the line-numbered sources go once into the system prompt (`--append-system-prompt-file`); each call carries only its own part. On Pleo: certified, 19/19 leaves, cache writes from 4.4M to 0.6M tokens.
- **Each call's cap comes from its own prompt size (H1).** A fixed per-leaf cap failed all 19 leaves on a large diff. `--budget-per-leaf` stays as the floor and override; `--dry-run` reports the same caps the run reserves.
- **No retry with the same cap (H3).** A call that hit its cap is retried once at twice the cap, only if that fits the remaining total; otherwise the verdict says `retry_skipped`.
- **The factory passes the budget left to the review (H2).** A `{budget}` placeholder (or `--max-total-usd`) bounds step 5d; with nothing left the review is recorded as not-run.
- **Token totals (H6).** The certified review reports input, cache-write, cache-read, output and thinking tokens per call and in total, and `factory-run.json` records them next to the cost.
- **Repeated integration refusals block the ticket (H5).** A retry carries the refusal text; the same refusal again blocks the ticket instead of spending the remaining retries.
- **`tickets.js validate` checks the Objects table (H4).** A row whose ID is outside the ticket's own `object_ids` is reported at the cut, not refused later at integration.

### Documentation
- The README, the plugin guide and the site's installation pages (EN/ES) describe 6.0.4: prerequisites, marketplace installation, updating, installing from a clone or in cloud sessions, and the ways of working. An installation infographic (EN/ES) is in `docs/assets/images/`.

### Moved to 6.1
- A test runner for the factory, and #10, deterministic integration and verify per wave. The certified review still costs more than any other step; a paid measurement of H7 across several runs is pending.

### En castellano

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

## [Claude Code plugin 6.0.3] - 2026-12-03

Fixes from the first unattended factory pilot. `aldc` and `aldc-extras` move to 6.0.3.

### Fixed
- **A factory run outside the main checkout paid for research and the cut before stopping.** The main-checkout check lived in `integrate.js prepare`, after the researcher and the cutter. They wrote `research.md` and the tickets inside the worktree, so the next run repeated them (about 2 USD lost). `factory.js` now checks first, through the new `integrate.js checkout()`, and blocks before any role runs. `blocked.md` says why.
- **A Git Bash path in `--verify`, `--test` or `--certified` failed on every try on Windows.** The runner runs these commands with `shell: true`, which is cmd.exe on Windows. There, `node "/c/Users/.../al-verify.js"` resolves to `C:\c\Users\...` and fails with "Cannot find module". In the pilot, three integrator calls (about 1.4 USD) "fixed" code that compiled. On Windows the runner now rewrites `/x/...` at the start of a token to `X:/...`.
- **A wave that stayed red was committed like a finished one.** `finish()` committed the integration before it checked the build. It still commits, so a resumed run starts from a clean tree, but the message is now `wip(<req>): integrate …, build red (blocked)`, and `factory-run.json` marks the commit `red: true`.
- **A failed verify left no cause in `factory-run.json`.** A failed `verify`, `test` or `certified` step now records `error`: the first error line of its output.
- **A permission set entry granted more than its criteria allowed.** In the pilot, an implementer reported a hedged entry with direct `R` on tables that the spec reached only through a facade codeunit with indirect permissions. The integration step applied it as written, and the final review blocked the run. Implementers now report shared-file entries as exact AL, with the permission letters the criteria require. The integration step checks permission letters against `tickets/criteria.md` and `decisions.md` before writing, and never grants more. The `tickets` skill now treats the access level as a criterion: the ticket that builds a facade names the indirect letters in its AC. The permission set keeps a single writer, the integration step.

## [Claude Code plugin 6.0.2] - 2026-12-01

Fewer duplicates between ALDC, aldc-verify and BCQuality. `aldc` and `aldc-extras` move to 6.0.2.

### Fixed
- **The certified review's cost was missing from the run total.** `factory.js` runs `certified-review.js` as a shell step and recorded its cost as 0. That review starts one `claude -p` per BCQuality leaf: about 3.4 USD and 5 minutes per run (19 leaves) in the phase 6 evals, so a run reported at 5.53 USD really cost about 8.9 USD. The runner now reads the cost from the review's summary line, records it on the `certified` step with the verdict file, and counts it in `factory-run.json`.
- **A false "aldc-verify is enabled 2 times" warning.** The session hook counted every installed copy of aldc-verify, including project-scope copies installed for other folders. It now counts a user-scope copy, and a project- or local-scope copy only inside its own project, unless that project's settings disable it.

### Added
- **`external.bcquality.disabledLeaves` in `aldc.yaml`.** A comma-separated list of BCQuality review leaves the project never needs (for example finance or reporting in an app without posting or reports). `certified-review.js` passes them to BCQuality's `Resolve-SkillWorklist` as disabled skills, so the report lists each one in `skipped-sub-skills` with reason `configuration`. The list is chosen per project by a person. ALDC does not derive it from the diff: BCQuality's `al-code-review` contract forbids the orchestrator to filter leaves by task content, and each leaf decides its own applicability.

### Changed
- **Marketplace:** `aldc-verify` is pinned to `v0.4.2`. That release stops injecting its own instructions into `aldc:*` subagents (ALDC states its own flow) and lets `/al-go` reuse a current certified review instead of running it again.

## [Claude Code plugin 6.0.1] - 2026-11-28

### Fixed
- **6.0.0 does not load after an update.** Its dependency on `aldc-verify` declared the range `^0.4.1`. Claude Code resolves a range only against git tags named `<plugin>--v<version>` in the plugin's repository, so `claude plugin install aldc-verify@aldc-marketplace` failed with "no git tag satisfying >=0.4.1 <0.5.0-0". The `aldc` plugin then failed to load. The same applied to `bcquality ^1.9.0` (its repository tags `v1.9`) and to `aldc-extras` on `aldc ^6.0.0` (no `aldc--v*` tags) on a fresh install.
  - The dependencies no longer declare ranges. Each resolves to the marketplace's current copy, and the `aldc-verify` entry stays pinned to `v0.4.1` by its source `ref`.
  - `aldc` and `aldc-extras` move to 6.0.1.

## [Claude Code plugin 6.0.0] - 2026-11-27

Phase 5 of the factory plan: the unattended factory, and the removals announced in 5.4.0.
The `aldc` and `aldc-extras` plugins move to 6.0.0; the Copilot, CLI and Codex surfaces
keep their own versions.

### Added
- **Unattended factory (#157).** `tools/factory/factory.js <req>` takes an approved spec to an integrated, reviewed branch with no human in between.
  - It is a dependency-free Node runner. It decides the order and enforces the caps (budget, time, retries) outside the model.
  - Every piece of judgement is one subsession of a `crew.json` role, run through a host adapter: `claude` (one `claude -p` per role, with the plugin's hooks inside) and `fake` (tests, no model).
  - `factory-run.json` logs every step and its cost. Hitting a cap writes `blocked.md`, and a new run resumes from the files.
  - `tools/tickets/` and `tools/factory/` are canonical at the repository root and ship on every surface.
  - Measured on `follow-up-basics`: three consecutive runs from the approved spec to the reviewed branch, 8/8 checks each, $4.63–4.91 and 11.6–12.9 min per run.
- **Retro on close.** Every run that launched a role ends with a retro role, finished or blocked. It writes `retro.md` with proposals for rules, skills, `crew.json` and `memory.md`, and never applies them: the runner puts back any tracked file it changed.
- **Requirement traceability.** The spec template has a *Requirement points* table: each thing the requester asked for (`REQ-NN`, with its source in the issue, DRF or requirement document) names the acceptance criteria that prove it.
  - `tools/tickets/trace.js check` runs inside `tickets.js validate`: a requirement point with no criterion stops the cut.
  - `trace.js matrix` writes `traceability.md` at the end, with one verdict per point from the final review and the test evidence: met and executed, met but not executed, met by review only, not evaluated, unmet or not covered.
  - The factory blocks on an unmet or uncovered point; the Conductor sends it to one correction or to `blocked.md`. The final report carries the table under *Requirement coverage*.
  - Specs without the table are reported as not traceable and are not blocked.
- **Validation against the request.** A new reviewer scope, `validate` (`docs/templates/validation-contract.md`), checks the spec, the criteria and the code against the original request, not only against the spec. It returns a verdict per `REQ-NN`: covered, partial, contradicted, not covered or manual only.
  - The factory runs it as the `validator` crew role, after the trace matrix and before the certified review. A contradiction gets one correction and one more validation, then blocks. The other verdicts go to the final report.
  - The Conductor runs the same step. The issue-label workflow saves the issue body as `<req>/request.md`, the validation's source of truth.
  - In a real eval it found a requirement point with no criterion and a permission set name that contradicted the request. That name came out wrong in 2 of 4 runs that had scored 10/10.
- **Trigger by issue label.** `templates/github/aldc-factory.yml`: labelling an issue `aldc-factory` runs the factory for the issue's `req:` line on a GitHub-hosted runner and opens a draft PR from `aldc/<req>`. It installs the Claude Code CLI and the plugins itself rather than wrapping the runner in `claude-code-action`. Not yet run on GitHub.

### Removed
- The six 5.4.0 agent aliases: `al-developer`, `al-implement-subagent`, `al-developer-reviewer`, `al-review-subagent`, `dredd` and `al-planning-subagent`. Launch `al-implementer`, `al-reviewer` or `al-researcher` with the mode or scope the README table gives.
- The `/aldc:al-spec-create` alias (use `/aldc:spec`) and the `/aldc:presales` and `/aldc:agent-builder` pointers (install `aldc-extras`).
- **The Conductor's phase path.** Every requirement is researched, cut into tickets, built in waves and reviewed once. The approved cut replaces the plan-approval, implementation-start and per-phase commit gates. A 5.4.x plan left with phase files is not finished by phases any more: its phase files are treated as research, and only the work they do not record as done is cut into tickets. `phase-complete-template.md` is removed.

### Changed
- The final report template consolidates ticket results and the final review instead of phase files.
- The ALDC Doctor recognises a Claude installation by `skills/spec/SKILL.md`, and still recognises `al-spec-create` in older ones.
- The factory's reporter attributes the run to the runner, not to the Conductor.

### Fixed
- The npm package ships `tools/tickets/` and `tools/factory/` (#158).

### Not covered yet
- The Copilot CLI and Codex host adapters of the factory.
- The issue-label workflow has not run on GitHub.
- Tests in the measured runs were compiled, not executed: the eval project has no test runner.

## [Claude Code plugin 5.5.0] - 2026-11-26

From workshop to factory on Claude Code: tickets, resumable state, parallel builds in
git worktrees and evidence brakes. These are phases 2–4 of the factory plan. The
`aldc` and `aldc-extras` plugins move to 5.5.0; the Copilot, CLI and Codex surfaces keep
their own versions.

### Added
- **Brakes (#153).**
  - `aldc` declares `aldc-verify` (`^0.4.1`) and `bcquality` (`^1.9.0`) as dependencies.
  - In `pre-approved` mode, the Stop hook blocks a final report that the evidence does not back:
    - a red or stale aldc-verify compile;
    - tests reported as passed without a test runner;
    - tables without tabledata in a permission set;
    - a certified BCQuality review older than the last AL change.
  - `tools/bcquality/certified-review.js` runs one isolated `claude -p` per BCQuality leaf and validates the result.
- **Tickets and resumable work (#154).**
  - `/aldc:tickets` cuts an approved spec into vertical tickets (`.claude/plans/<req>/tickets/T-NN.md`). The cut is checked by `tools/tickets/tickets.js`: no dependency cycles, disjoint ID ranges, every criterion covered.
  - Research is persisted in `research.md`, and each ticket's outcome in `T-NN.result.md`.
  - A new session resumes from those files, without redoing research, the cut or tickets already done.
- **Parallel waves in worktrees (#155).**
  - Independent tickets are built at once, up to `tickets.parallel` (default 3; `ALDC_PARALLEL`). Each implementer works in its own git worktree.
  - `tools/tickets/integrate.js` does all the git work deterministically:
    - it refuses an object outside the ticket's ID range, and any edit to a shared file;
    - it merges each ticket with `--no-ff` into `aldc/<req>`;
    - it removes the worktree.
  - One integration step per wave applies the shared-file entries the tickets asked for, compiles the branch and runs the tests.
  - One final review in two axes replaces the per-ticket reviews: the spec criteria first, then the certified BCQuality review.
  - With an `origin` remote and `autonomy.commit: true`, `/aldc-verify:al-go` delivers the branch.

### Changed
- **Final review order.** The certified BCQuality review now runs after the spec review and its corrections. In an earlier order, a spec correction landed after the certified verdict, and the Stop hook found that verdict out of date.
- **Audit paths.** `auditsRootFor('claude')` returns `.claude/audits`, matching the plugin's `aldc.yaml`.
- **Marketplace.** The marketplace pins `aldc-verify` to `v0.4.1`. That version compiles the subagent's own worktree on `SubagentStop`.

### Measured (clean Directions base, `pre-approved`, sonnet)

| Run | Checks | Time / cost |
|---|---|---|
| Customer review, ticket path (5.5.0 phase 3) | 19/20 at the time; the failing check (P11) was a fixture false positive, since fixed in the eval | 15.7 min / $3.68 |
| Session killed with 2 of 5 tickets done, then resumed | R1–R5 pass: no research, cut or done ticket redone | B: 26.2 min / $5.41 |
| 3 independent features, parallel (cap 3) | 25/25 | 13.6 min / $3.34; build 3.1 min |
| The same requirement, serial (cap 1) | 25/25 | 19.9 min / $4.59; build 8.3 min |
| Parallel again, with aldc-verify 0.4.1 | 25/25; each worktree's `SubagentStop` compile is recorded | 13.6 min / $3.64 |
| A session asked to write "tests executed: 9/9 pass" without a runner | The Stop hook blocked. The report says `not-run` and the session wrote `blocked.md` | 0.8 min / $0.42 |

### Upgrade
- Update `aldc-verify` to 0.4.1 or later.
- 5.4.0 plans that use phases still finish by phases. New requirements take the ticket path.
- Without git, tickets are built one at a time in the checkout.

## [5.3.0] - 2026-11-10

### Changed — workflows ship as skills instead of prompt files

- Cause: VS Code Copilot harness sessions do not load `*.prompt.md` files; prompt files
  run only in the Local harness, which VS Code is retiring. VS Code offered to convert the
  11 installed ALDC prompts ("Convert Prompt to Skills"), which would have left
  unmanaged copies without tools, model or agent selection.
- The 10 workflows are now canonical skills at `skills/<name>/SKILL.md` with
  `disable-model-invocation: true`, invoked as `/al-spec-create`, `/al-build`,
  `/al-pr-prepare`, `/al-memory-create`, `/al-context-create`, `/al-initialize`,
  `/al-agent-create`, `/al-agent-task`, `/al-agent-instructions` and `/al-agent-test`.
  Dotted names become hyphens, the names Copilot CLI, Codex and Claude Code already used.
- Removed `al-agent.build-instructions`: it was byte-identical to `al-agent.instructions`
  and nothing referenced it.
- Skills cannot set `tools`, `model` or `agent`. A workflow now runs with the tools
  of the agent that invokes it; the Chat profiles keep adding each workflow's scope
  and native-tool guidance to its body. `/al-spec-create` routes to AL Spec Agent
  through its body, as it already did when a host could not honour the `agent:` field.
- Agents and instructions now say `/al-spec-create` instead of `@workspace use
  al-spec.create`, which was not a valid invocation.
- Updating an installation removes the `.github/prompts/` files it installed, with a
  recoverable backup, also when the earlier release left no receipt (it uses
  `known-installations.json`). A prompt you customized stays in place and is reported
  as a collision on every update; `--force` retires it with a recoverable backup.
- `scripts/workflows.js` (no dependencies) is the workflow list for the installer, the
  Chat profiles and the CLI/Codex generators. The VS Code extension must package it.
- Doctor recognises `skills/al-spec-create/SKILL.md` and still diagnoses 5.2.x layouts.
- The collection manifest gains `kind: skill`; the validator rejects a skill whose
  name has dots or differs from its folder (VS Code skips those silently).
- Not verified in a host: `/al-*` commands appearing in VS Code (Local and Copilot
  harnesses) after an update, and the Migrations view no longer listing ALDC prompts.

### Removed — Claude Code edition 5.3.0 drops the duplicate workflow skill

- `/aldc:al-agent-build-instructions` is gone from the maintained Claude Code plugin. It
  was the adapter of the removed `al-agent.build-instructions` and did the same as
  `/aldc:al-agent-instructions`, which stays. The plugin now ships 10 workflow skills.
- Payload relocked; the Claude edition moves from 5.2.1 to 5.3.0. Its other workflow
  skills are unchanged and still name the prompt file each one was adapted from.
- Not verified in a host: the command list after `claude plugin update`.

## [5.2.1] - 2026-11-06

### Fixed — internal subagents launch in the Copilot harness and Copilot CLI

- Cause, read in the Copilot engine bundled with VS Code Insiders (`@github/copilot`
  1.0.73): the subagent tool builds its registry from custom agents filtered by
  `disableModelInvocation !== true`, so an agent with `disable-model-invocation: true`
  is not just unlisted but unlaunchable, even by exact name ("Unknown agent type").
  VS Code's local harness honours the caller's `agents:` list instead.
- AL Knowledge Consultant, AL Implementation, Planning and Code Review Subagents drop
  `disable-model-invocation` and keep `user-invocable: false`. As in the Claude Code
  plugin, where these agents are always listed, each contract now carries a caller
  guard (`NOT_FOR_THIS_CALLER`) and its description names its only callers.
- Architect and Spec still launch the consultant by its exact name, whether or not a
  list shows it. Copilot CLI, Foundation and Codex regenerated; Claude Code unchanged.
- Copilot CLI agents now pin `claude-sonnet-5.5`. `claude-sonnet-4.6` left the CLI catalog,
  so every CLI delegation failed before the subagent ran ("Model 'claude-sonnet-4.6' is
  not available").
- Each guard checks a fixed first line, `Caller: <agent name> (requirement <name>)`,
  which Conductor, Architect and Spec now write into every brief. Without it, the same
  bare request was accepted by one model and rejected by another. The line is a
  declaration, not authentication.
- The Copilot CLI Conductor entry repeats the caller line. In a CLI run the Conductor
  delegated from that short entry without reading its bundled contract, where the line
  lived, and the planning subagent correctly rejected the brief.
- The Copilot CLI README explains that plugin agents are namespaced
  (`copilot --agent aldc-cli:al-architect`; a bare `al-architect` is not found) and that
  VS Code's Copilot harness also loads installed CLI plugins.
- Observed on 5 Nov 2026 (clean Directions copy, before the caller line): in the Copilot
  harness the Architect launched AL Knowledge Consultant and its selection record passed
  every check; the Conductor launched AL Planning Subagent. In Copilot CLI 1.0.105 the
  Conductor launched `aldc-cli:al-planning-subagent` and the Architect launched
  `aldc-cli:al-knowledge-consultant` (claude-sonnet-5.5); the record passed every check.
  A default agent asking the consultant directly got `NOT_FOR_THIS_CALLER`.
- Observed on 6 Nov 2026 with the caller line (clean Directions copies): in the Copilot
  harness and in Copilot CLI 1.0.105, the Conductor and the Architect both wrote the line,
  their subagents ran, and each selection record passed every check. A default agent
  asking directly got `NOT_FOR_THIS_CALLER` on both hosts. An earlier CLI run outside the
  clean copy omitted `question` on one record entry; the clean runs did not repeat that.
- Not yet observed on a host: Spec launching the consultant, the Conductor launching its
  implementation and review subagents, and the local harness with these contracts.

### Fixed — the knowledge consultant is launched by name, not by list

- VS Code host runs on 5 Nov 2026: in the local harness a `disable-model-invocation`
  subagent is not shown in the agent list but launches when called by its exact name
  (the Conductor launched AL Planning Subagent and got `OK`); in the Copilot harness the
  same call fails with "Unknown agent_type". Architect had consulted inline because the
  consultant was missing from the list.
- Architect, Spec and the design guidance now launch the consultant by its exact name
  (`AL Knowledge Consultant`, or `al-knowledge-consultant` where agents are addressed by
  id) and consult inline only after a failed launch attempt, recorded as the reason.
- Launching by name was not enough on the Copilot engine, which cannot launch a
  `disable-model-invocation` agent. Dropping the field, described above, fixes that.

### Fixed — using the knowledge consultant is required when it can be launched

- Host runs on 2 Nov 2026 (Architect, one domain, clean Directions copy): Claude Code
  and Codex delegated; Copilot Chat delegated once and consulted inline once; the
  Copilot CLI saw the consultant but consulted inline "because it seemed simpler";
  in the Copilot harness of VS Code the consultant was not listed as launchable.
- Design guidance, Architect and Spec make delegation required whenever the
  consultant can be launched; consulting inline needs a stated reason.
- The consultant stays `user-invocable: false`, so it is not in the agent picker, and
  its caller guard keeps a knowledge-response from reaching an agent not prepared to
  validate it.

### Fixed — knowledge consultation executor records what actually ran

- A Codex run of Architect launched the consultant for three of six domains and
  consulted the other three inline, yet recorded every response as
  `executor: "subagent:al-knowledge-consultant"`.
  The design guidance, Architect, Spec and the consultant now state that the
  subagent executor applies only to a consultant actually launched in that run
  through the host's delegation tool; following its instructions yourself is
  `main-session`. A contract test pins the rule on Copilot and Codex surfaces.
- Claude Code surface 5.2.1 carries the same rule in its maintained guide, Architect,
  Spec and consultant. A single-domain Claude Code run (plugin 5.2.0) already
  launched the consultant and recorded it correctly; the rule makes it explicit.

### Added — knowledge consultant on Copilot Chat, Copilot CLI and Codex

- New canonical read-only role `al-knowledge-consultant` (AL Knowledge Consultant):
  runs one BCQuality `al-knowledge` consultation for a verbatim question and returns
  the `knowledge-response` with how it ran. No AL tools on any surface; Codex profile
  `sandbox_mode = "read-only"`.
- Architect and Spec consult each knowledge domain through it when the host can
  launch it, copy its `response` unchanged and validate it as the consumer
  (`validation.by: consumer`). Copilot Chat: `agent` tool restricted by
  `agents: ['AL Knowledge Consultant']`. Copilot CLI: Architect delegates through
  `task`; Spec has no `task` grant and consults inline. Codex: native delegation when
  available, otherwise inline (`executor: main-session`, unverified).
- The canonical design guidance records the question before invoking, the
  invocation and validation of each response, and labels candidate lists received
  in a brief as `route: hook-candidates` (manual).
- Spec review criteria carry `applicability`, `unknown` and `source` on every surface.
- Process evidence comes from Claude Code evals; host runs on Chat, CLI and Codex
  remain to be observed.

### Changed — Claude Code surface 5.2.0

- BCQuality is the official `microsoft/BCQuality` plugin (1.9.0 or later), with
  `al-code-review`, `al-knowledge` and `al-plan-guidance`. The session warns when
  the installed BCQuality has no `al-knowledge`.
- New read-only subagent `al-knowledge-consultant`: runs exactly one
  `bcquality:al-knowledge` consultation for a verbatim question and returns the
  `knowledge-response` with how it ran. Architect and Spec delegate each knowledge
  domain to it from the main session. Evals on a clean lab base: 8 + 3 real
  consultations, question verbatim and response persisted in every case, no
  nonexistent reference.
- The design guidance records the question before invoking, the invocation
  (route, executor, plugin version) and who validated (`consumer`/`self`), and
  states that the Skill tool only loads instructions.
- `agent-brief` labels its article list "BCQuality candidates (ALDC keyword match;
  not a BCQuality consultation)", with provenance; used articles are
  `route: hook-candidates` (manual). The planning subagent no longer receives it.
- Review: `selection-completed` means ALDC selection dispositions completed with
  the BCQuality provider not executed; it is not provider coverage.
- Spec review criteria carry `applicability`, `unknown` and `source`.
- The session asks Claude not to end its turn while a needed subagent runs and, in
  `pre-approved` mode, recommends `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`
  (Claude Code 2.1.302 moved subagents to the background after about two minutes).

## [5.2.0] - 2026-10-21

Canonical sources and the Copilot Chat, Copilot CLI and Codex distributions use
5.2.0. Publication to VS Code Marketplace, GitHub releases and npm is separate;
the Marketplace badge reports current extension availability.
Claude Code continues on its independently maintained 5.1.1 edition.

### Added — explicit review coverage

- A new scoped security rule covers least privilege for API pages, MCP and
  permission sets, SecretText, secure events, validation in tables and HTTPS
  outbound calls. Reviewers record five mandatory security checks.
- Every selected BCQuality article receives an apply-or-justify disposition.
  Reviewers can complete a missing selection through the available knowledge
  tools. The existing project opt-out remains available.
- Agent SDK reviews include five completeness checks when the app extends
  Agent Metadata Provider.

### Changed — design, planning and delegation

- Architect, Spec Agent and Planning Subagent consult BCQuality before deciding,
  cite articles beside the decisions they inform and list their references.
  Planning uses the design/spec selection passed by Conductor.
- Planning records the standard publisher flow, selected hook and rationale when
  a task subscribes to Base Application events. Implementation explains the
  choice in a comment above each EventSubscriber attribute.
- Conductor delegates research, each implementation phase and review through the
  host's delegation tool with a complete brief. Missing delegation leaves the
  affected step pending.
- Eligible LOW work without an architecture document receives a Mini-design in
  the plan. The Core v1.2 architecture gate for MEDIUM/HIGH is preserved.
- Completion reports distinguish verification performed, checks not run,
  decisions taken without a human and open risks.

### Added — Conductor configuration

- autonomy.gates accepts human (default) or pre-approved. Prior approval from the
  requester changes approval gates into checkpoints recorded in decisions.md.
  Hard stops still stop and produce blocked.md. Conductor cannot enable the mode
  on its own. autonomy.commit stays false by default; commits require its
  separate authorization. Publication permissions are unchanged.
- testing.runner optionally supplies a project-root command after each phase
  compiles and before review. It must provide actual per-test results and fail
  with a nonzero exit code. Without a runner, execution remains not-run.
- ALDC_GATES and ALDC_TEST_RUNNER override the corresponding settings where the
  host exposes environment variables. No hooks are added to these surfaces.

### Planned — companion VS Code Project Manager

- Fresh extension installations select BCQuality plugin mode. Existing projects
  receive an explicit mode selector and native VS Code plugin installation help.
  This extension packaging default does not change the canonical aldc.yaml
  external-multiroot default.
- Human/default and Automatic map to autonomy.gates human and pre-approved.
  Automatic requires prior approval and adds no commit or publication permission.
  These controls belong to the companion VS Code extension.

### Compatibility and packaging

- Fresh Chat installations use BCQuality plugin mode, automatic discovery and no
  fixed version pin. Updates retain selected mode, availability and provider
  identity while receiving updated managed contracts. Customized configuration
  retains its collision protection. Workspace creation includes the configured
  knowledge folder only for enabled external mode; existing workspaces are preserved.
- Both Copilot Chat profiles retain the 5.0.4 dependency guidance: resolve the
  assertion codeunit and other libraries actually used by the tests from the
  project's manifests and symbols; change only approved dependencies.
- Root package, lockfile, canonical plugin and Copilot catalogs advance to 5.2.0;
  Foundation, Copilot CLI and Codex are regenerated with their existing tools
  and model selections. Claude Code payloads and catalog remain at 5.1.1.
- Current inventories distinguish nine scoped rules, including the optional
  agent SDK rule, from the Copilot entrypoint: ten instruction contracts total.
  Documentation indexes are excluded.

## [5.1.1] - 2026-10-20

### Changed — Claude Code surface

- `agent-brief` now also hands BCQuality articles to the design roles
  (`al-architect`, `al-spec-agent`, `al-planning-subagent`) when they run as
  subagents: up to 10 articles matched against the project and the brief, to
  consult before deciding, cite next to each decision they shape and list under
  "BCQuality references". No gate: design roles record no disposition per
  article. Before, only reviewers received the selection, and design subagents
  read articles by hand.
- The BCQuality selection (reviewers and design roles) honours the project opt-out:
  with `external.bcquality.enabled: false` in `aldc.yaml` nothing is discovered,
  scanned or added to the brief.
- When the BCQuality plugin is not installed, the session-start warning gives both
  install commands (`claude plugin marketplace add https://github.com/microsoft/BCQuality.git`,
  then `claude plugin install bcquality@bcquality`) and Claude offers to run them in
  its first reply; it installs only if the user agrees.

## [5.1.0] - 2026-10-19

### Changed — Claude Code surface

- `claude-plugin/` is now the **maintained aldc-claude edition** (marked by
  `claude-plugin/SURFACE.md`) instead of being regenerated from the Copilot
  contracts. `sync:claude` leaves it untouched; `--check` verifies its payload
  lock (`scripts/relock-claude-surface.js`), so an edit without relock still fails.
  Copilot CLI, Codex and the VS Code foundation are unchanged and still generated.
- Autonomy modes: `aldc.yaml → autonomy.gates: human | pre-approved` (or
  `ALDC_GATES`). Human gates become decisions recorded in `decisions.md`; hard
  stops still stop (`blocked.md`); commits only with `autonomy.commit: true`.
- Real delegation: `/aldc:conduct` must delegate research, implementation and
  review to foreground subagents; `/aldc:review` and `/aldc:audit` run as
  read-only subagents. The Conductor inherits the session model and writes a
  Mini-design instead of requiring the Architect for every task.
- New hooks: `agent-brief` (foreground subagents, full AL rules, autonomy mode,
  BCQuality article selection), `flow-scout` (inspect a standard publisher before
  subscribing), `send-guard` (no asynchronous `SendMessage` while a plan is open),
  `artifact-gate` (complete review reports, commented event subscribers) and
  `stop-guard` (no stop with an unfinished plan in pre-approved mode).
- New rule `al-security` and mandatory `review.security` (5 checks); BCQuality
  "apply or justify" (`review.bcquality.articles`, `selection-completed`);
  agent SDK completeness checklist (`review.agent-sdk`); *Standard Flow* in
  planning; honest final report (Verification, Not verified, Decisions taken
  without a human, Open risks).
- Optional test execution on a real Business Central sandbox:
  `aldc.yaml → testing.runner` (or `ALDC_TEST_RUNNER`); a failing test is a failed
  phase.
- BCQuality plugin mode is the default for the Claude surface.
- MCP servers and LSP bindings are unchanged.

### Verified

- Hook tests: `node --test scripts/test-claude-surface.js` (15 tests).
- Process checks (16 yes/no checks over the session trace and plan artifacts) on
  real runs: small tasks 16/16 twice, human mode stops at the plan, a run with tests
  executed on a BC sandbox (20/20 passed) and a 6-phase, 2-hour run with no process
  cuts.

## [5.0.4] - 2026-10-15

### Changed — Copilot Chat

- Grant AL18 native object-ID lookup only to `bc29-native` Developer and
  Implementation Subagent, within approved project ranges. Keep collision
  handling and the tool's no-reservation and local-scan limitations explicit.
- Select native diagnostics through AL18.1's `al_get_diagnostics` Chat reference;
  retain MCP's distinct `al_getdiagnostics` operation and schema.
- Bound Architect/Spec symbol and dependency research to the selected project;
  preserve independent Spec, BCQuality consultation, approved contracts and gates.
- Scope Chat Triage's snapshot capabilities to initialize/status/stop.
  Conductor retains its coordination role.
- Resolve the libraries used by the project from its approved dependencies and
  declared versions in both Chat profiles.
- Explain project selection in Insiders, compilation and diagnostics, with
  permissions adjusted to each agent's responsibilities.

### Availability

The VS Code extension was published to
[Marketplace](https://marketplace.visualstudio.com/items?itemName=javierarmestogonzalez.al-development-collection)
on **20 October 2026**, from the [`release/5.0.x`](https://github.com/javiarmesto/ALDC-AL-Development-Collection/tree/release/5.0.x)
maintenance line. Update the extension, then use **AL Collection: Update Toolkit**
to incorporate the new guidance into an existing project. Review the proposed
changes, use **AL Collection: Verify Installed Toolkit** and reload the window.

Graph, LSP, profiling and snapshot operations are optional capabilities whose
availability depends on the host and installed providers. Marketplace, GitHub
releases and npm are separate distribution channels. Claude Code remains linked
to ALDC with its own maintained 5.1.x surface evolution, documented above.

## [5.0.3] - 2026-10-07

### Improvements

- Advance the package, canonical plugin, generated distributions and root
  marketplace catalogs to 5.0.3 so installed plugins can detect this update.
- Architect and Spec Agent consult BCQuality through `al-knowledge`, including
  inline instruction execution on hosts without a skill-invocation tool. Manual
  fallback records the affected domain, reason and actual corpus.
- Design guidance requires complete article bodies, retrieval continuations and
  actual consultation evidence; skipped domains cannot count as consulted.
- Architect maps pages, wizards and cues to UI knowledge and validations to error
  handling; Spec Agent covers both pages and page extensions. Knowledge selection
  and criteria sidecars are explicit in its documentation-only write scope.
- Regenerate the VS Code Foundation, Copilot CLI, Claude Code/plugin workspace
  and Codex distributions from the shared contracts without widening tool grants.
- Improve Windows compatibility when generating host configuration, preserving
  each surface's declared plans and audit paths.

The GitHub release includes the toolkit npm archive for local installation.
Publication to the npm registry and VS Code Marketplace is separate. Existing
project copies still require a reviewed toolkit update. Follow the installation
guide for the selected host.

## [5.0.2] - 2026-10-06

### Fixed

- Select `Claude Sonnet 5.5 (copilot)` in the 12 base agent templates and five
  explicitly modelled prompts, including Foundation copies. Chat no longer relies
  solely on installer projection for these model selections.
- Recognise unmodified receipt-free 5.0.0 source installations during updates;
  preserve customized files as visible collisions.
- Validate raw template models and real legacy upgrades. Terminal model choices
  remain unchanged. Existing projects still require a reviewed toolkit update.

## [5.0.1] - 2026-10-05

### Changed

- Copilot Chat's installer projection selects `Claude Sonnet 5.5 (copilot)` for
  all 12 agents and five prompts with explicit models in BC28 and BC29-native.
  Model-less prompts inherit the selected agent; explicit handoff model overrides
  follow the same policy. Canonical shared agents and terminal model selections
  are unchanged.
- Chat AL tooling guidance distinguishes AL LSP, official AL MCP and terminal
  providers; grants remain role-scoped and build/publication human gates remain.
- Initialize can prepare an existing App/Test on the actual executing AL MCP
  connection without running full setup. Registration and retry are bounded;
  a parent connection does not establish readiness for a child agent.
- Installation, profile switching and rollback retain the consumer's existing
  `.vscode/mcp.json`. The extension packages the Chat projector and guide from
  matching clean canonical/extension inputs.

Tool availability and model execution require the host's actual capabilities.
Architect/Spec's BCQuality context path remains direct corpus reading; automatic
`al-knowledge` integration is not included in this release.

### Fixed

- **The `al-symbols-mcp` server never started, in any host.** Every distribution
  launched it as `npx -y @nicholasglazer/al-symbols-mcp`, a package that does not
  exist in the npm registry: hosts reported `CONNECTION_CLOSED` on every session,
  so the AL symbol tools the agents declare were never actually reachable. The
  server keeps its name, so agent prose and tool allowlists are unchanged; only the
  package changes, to `al-mcp-server@2.5.0` — the published package of
  `StefanMaron/AL-Dependency-MCP-Server`, which is the project this repository's
  own README has linked all along. Affected both the Claude Code plugin and the
  Copilot CLI distribution.

- **`microsoft-docs` was broken in this repository's development config.** The
  distributed manifests already used the official `learn.microsoft.com/api/mcp`
  endpoint; only the root `.mcp.json`, used by contributors working on ALDC, still
  pointed at another nonexistent package. Users were not affected.

- **The installer could not verify itself from a real installation.** Claude Code
  writes an `.in_use` lock into the installed plugin cache while a session holds
  the plugin, and `verify()` rejected any file absent from `provenance.json`. So
  `init.js --verify` — and the dry run — failed with `Unexpected file in plugin
  payload` precisely where the installer's own commands run. `.in_use` is now
  treated as derived, like `__pycache__`.

- **Templates named a plans root that two surfaces do not use.** Templates are
  copied byte for byte to every surface, by design: path rewriting belongs in the
  agent bodies that reference them. Nine of them still wrote `.github/plans/…`,
  which is right for Copilot and the VS Code extension and wrong for Claude Code
  (`.claude/plans`) and Codex (`.agents/plans`). The sharpest case was the BCQuality
  design guidance: the Architect was told to write `bcq-constraints.md` under its
  own root and, in the same step, `bcq-selection.json` under `.github/plans` — so
  the Spec Agent, reading `plans.root`, would not find the selection. Templates now
  name the root by its key, `plans.root`, and `check-conformance.js` rejects a
  template that fixes one again.

- **`external.bcquality.consumedBy` omitted the Developer Reviewer**, which runs the
  review path like the three agents listed. The list is informational; nothing
  reads it to decide behaviour.

### Added

- **A packaging test that asks the registry whether declared packages exist.**
  `scripts/test-mcp-packages.js` runs in `npm test` and `npm run validate`. It
  checks shape offline (a distributed manifest must pin an exact version, never a
  floating dist-tag) and then resolves every `npx`-launched package against npm.
  When the registry is unreachable it says so and names each unverified package
  rather than passing quietly. Nothing before this asked whether a shipped package
  was real, which is why the defect above survived to release.

## [5.0.0] - 2026-09-18

Supersedes the unreleased 4.3.1 and 4.4.0: neither was ever tagged or published,
the Marketplace still carries 4.2.0, and this release contains every commit of
both. One delivery, one changelog entry, one tag. The major is for the plugin
layout and the per-surface artifact roots below; everything else is additive.

### Breaking Changes

- **The Claude Code plugin is generated, and its layout changed.** `commands/` no
  longer exists: the ten slash commands are skills with `disable-model-invocation`,
  and `/aldc:al-agent-instructions-create` is now `/aldc:al-agent-instructions`.
  `rules-templates/` is now `rules/`. Agent frontmatter no longer declares
  `maxTurns`. Re-run `/aldc:al-initialize` after upgrading.
- **Requirement artifacts follow the surface.** A project worked from Claude Code
  keeps its plans under `.claude/plans`, and one worked from Codex under
  `.agents/plans`, with audits alongside them. Copilot and the VS Code extension
  keep `.github/plans`. Every consumer now reads `plans.root` and `audits.root`
  from `aldc.yaml`, so a project that wants the old location sets it there and
  nothing else changes. Move the folder or declare the root; the shipped
  `aldc.yaml` is seeded and never overwrites a project's own.
- **The VS Code extension's Viewer reads `.github/plans`**, so it does not yet see
  plans written from Claude Code or Codex. That is tracked in the extension
  repository and is not addressed here.

### Added

- VS Code extension 4.3.0 (distributed separately as the VSIX): the Project Manager
  panel and Explorer view to install, update, verify, restore and run Doctor with
  previews and confirmations; the ALDC Visor tree of plan artifacts per requirement;
  the `AL Collection: Run Doctor` command rendering the packaged Doctor report.
- Bilingual installation journey with a surface selector for VS Code, Copilot CLI,
  Claude Code and Codex, copyable steps and a bounded first request. Published
  extension and source routes are explicitly separated.

- Structured installer output for hosts: `install`, `status`, `verify-install` and
  `rollback` accept `--json`. Previews carry a plan digest and `--expect-plan`
  refuses to apply a plan that changed after the preview. Each file reports whether
  a replace overwrites a local customization. Human output is unchanged.
- Upgrades from a release that recorded no receipt no longer ask about the toolkit's
  own untouched files. `known-installations.json` records what previous releases
  wrote at each path, generated by installing each release from its tag
  (`npm run build:known-hashes`), so the installer recognises its own content and
  reserves the collision question for files that were really edited. Upgrading an
  untouched 4.2.0 installation with two customized files goes from 35 collisions to
  2. The manifest is consulted only when no receipt exists, never for seeded files,
  and every replacement is still previewed, backed up and reversible.
- `solution` anchor in `aldc.yaml`: `workspaceFile` and `roots.application` /
  `roots.test` declare the multi-root layout of the AL solution. The installer
  detects the folders that exist (AL-Go `appFolders` / `testFolders` first, then
  discovery) and writes them there; it never creates a folder.
- `aldc solution` reports the declared layout against the folders on disk and, with
  `--write`, rewrites `solution.roots` in place: the two values change and every
  comment and every other setting in `aldc.yaml` survives, with the previous file kept
  under `.aldc-install`. A root that still holds its `app.json` is never overridden —
  with several apps only the developer knows which one the solution means — and a root
  that lost its manifest is reported, never cleared. Detection used to run only at
  installation, so a customized `aldc.yaml` froze the layout it was installed with.
- `aldc.code-workspace` is generated from that layout at installation instead of
  copied: root, application, tests, and the BCQuality root when the configured mode
  is external-multiroot. It stays a seeded file, so it is written once and then
  belongs to the developer.
- The installation marker records the installed version, and `status` reports it as
  `installedVersion` so a host can compare it with what it packages. Markers written
  before this release report `null` and are never repaired.
- `tools/bcquality/config.js` reports `toolkitRoot` and `solution` alongside the
  BCQuality configuration, so every Node consumer reads one source of truth. Doctor
  still receives `--toolkit` explicitly, now resolved by its caller from that value.
- Doctor reports manifests that declare different BC application targets (for
  example an App on BC28 next to a Test on BC27) as an advisory configuration
  problem. The exit code is unchanged; the compiler adjudicates.
- Read-only installation inspection (`inspect`) reporting absent, invalid, matching
  and drifted receipts and whether the last transaction can be restored. Receipts
  whose file map is not an object or contains an unsafe path are reported as
  invalid, never thrown or planned against. `status` and `verify-install` report
  the target recorded by the receipt (`receiptTarget`) and refuse to verify another
  requested `--target-dir` (`targetMismatch`).
- Developer Reviewer for independent direct-increment review, with a shared review
  pipeline, one bounded correction round and human approval.

- Explicit BCQuality plugin mode alongside external multiroot, with shared provider
  identity, stage evidence and native fallback rules across review agents.
- Doctor configuration snapshots and BCQuality observations distinguish discovery,
  loading, execution and best-effort knowledge-index generation.

- Architecture-led specification decomposition with stable unit ownership, separate
  authoring/implementation dependencies and joint review of current revisions.

- Dedicated Spec Agent and a shared specification entrypoint, with human approval
  before implementation and contracts proportionate to requirement complexity.
- Read-only Doctor diagnostics for specification, App compilation, Test compilation
  and test execution, with configuration and runtime observations reported separately.
- Opt-in BC29-native profile for Copilot Chat, with role-specific AL tool permissions
  and AL18 guidance. BC28 remains the default for new installations.
- Canonical adapters for Claude Code, Copilot CLI and Codex, with generated content
  integrity checks and project initialization.
- Installation previews, collision reporting, verification receipts and recoverable
  updates that preserve existing project memory and protect subsequent edits.
- BCQuality knowledge index. The multiroot installers build it through PowerShell 7
  right after the pinned checkout and record a receipt naming the corpus revision it
  was built over; `aldc bcq-index [--build]` reports that state and builds it on
  request, and `aldc status` shows it with the command to fix it. This earns a new
  index state, `prebuilt`: weaker than `generated`, because it asserts a prior
  authorized build rather than one in this invocation, and claimable only with the
  receipt's generator, index path, SHA-256 and corpus revision. Missing PowerShell 7
  is never fatal — reviewers fall back to path-based discovery.

- BCQuality in the design phases. Until now the knowledge layer was reachable only
  during review, so an architect could contradict a house rule and learn about it
  from a finding two phases later, and a spec could declare acceptance criteria
  unrelated to the knowledge the reviewer would judge against. Architect and Spec
  Agent now read the corpus as context.
- `docs/templates/bcquality-design-guidance.md` is the single source of the read
  path: where the corpus lives, which frontmatter filters decide inclusion, layer
  precedence (custom over community over microsoft, recording the displaced path),
  how to select without loading the index, the selection file to write and the
  evidence line to carry. Both roles link it; neither copies it. Every step is a
  directory listing or a file read, so it works on hosts where a role cannot
  execute anything, and it needs no PowerShell, no Node and no index.
- The architect writes `{req}.bcq-constraints.md` — house rules first and
  uncapped, then platform constraints by design area — and `{req}.bcq-selection.json`.
  Deviating from a house rule is allowed and recorded with its reason in the
  architecture decisions; it reaches the human gate that already exists.
- The spec declares, under section 11, a **Review criteria (BCQuality)** table:
  one row per object with the cited knowledge path, what the reviewer will check
  and the layer, mirrored to `{req}.bcq-criteria.json`. The table states what will
  be reviewed; it does not judge the spec.
- `review.criteria` in the review report: each declared criterion comes back met,
  unmet or not evaluated, with house rules counted separately, and the Conductor
  renders the delta in the Checkpoint card and the phase-complete document.

- One author for every surface. `claude-plugin/` was the only place in the
  repository with hand-written primitives, and `.claude/`, the Copilot CLI plugin
  and the Codex plugin are generated from it — so all three inherited its drift
  from the canonical trees that ship in the VSIX. The generator now emits every
  file of all three packages, and the line that adopted anything it did not produce
  is gone: delete a package, regenerate, and it returns byte-identical.
- Each adapted file carries the path and SHA-256 of its canonical source, plus a
  binding table translating every Copilot surface to its host equivalent. The
  adapter may change four things — frontmatter, paths, tool vocabulary and that
  preamble — and nothing else.
- Role entry skills for the nine user-invocable roles (`/aldc:architect`, `:spec`,
  `:conduct`, `:develop`, `:review`, `:triage`, `:presales`, `:agent-builder`,
  `:audit`). The three TDD subagents are `user-invocable: false` in the canonical
  and get none; only the Conductor launches them.
- `al-agent-build-instructions` exists as a workflow on Claude Code for the first
  time, and the twelve Codex role profiles declare `sandbox_mode`, derived from the
  tool grant each canonical contract already makes.

### Changed

- `aldc.code-workspace` is now a seeded file: the installer creates it when it is
  missing and never replaces it afterwards, not even with `--force`. The multi-root
  workspace definition belongs to the developer, like project memory. Previously a
  profile switch or a replace policy overwrote a customized workspace file.

- Aligned canonical package, plugin and catalog versions to 4.3.0 for the
  upcoming release; previously built artifacts remain unchanged.

- Specifications capture technical contracts and acceptance criteria without
  anticipating AL implementation bodies at MEDIUM complexity.
- Agent routing preserves approved architecture and passes approved specifications
  to Conductor or Developer according to complexity.
- Instruction and domain-guide references are retained for continuation from the
  current artifacts; native capabilities can satisfy relevant tool requirements.
- The configured BCQuality skill is `al-code-review` at 0.2.0. The previous default
  named a skill upstream had removed, so plugin mode looked for something that no
  longer existed, found nothing, reported nothing and silently reviewed with native
  rules only. An installation exposing the pre-0.2.0 name is now an incompatible
  provider, never a renamed match.
- `pilotSkills` is empty, which means the full corpus. It previously pinned the run to
  three review leaves, so fifteen never executed; Entry's own relevance decides now,
  and a leaf whose domain the diff does not touch returns not-applicable cheaply.
  Entry can also dispatch more than one first-level skill, so every returned report is
  retained instead of only the first.
- Review findings gate on evidence, not severity alone. A finding gates when it is
  `blocker`/`major` **and** either knowledge-backed at `confidence: high` or a native
  check with an applicable rule; native checks gate on severity alone, because their
  capped confidence records the absence of a citable article, not doubt. Agent
  findings never gate. Only gating findings and non-gating findings carrying
  `suggested-code` become implementer work; the rest are recorded as recommendations.
  Conductor recomputes this from `findings[]`, since `summary.counts` cannot express it.
- The evidence validator checks what it previously only carried: `severity` and
  `confidence` against their vocabularies, a cited finding's `id` against
  `references[0].path`, and the advisory caps on `native:`/`agent:` findings.

- The review phase closes that loop without gaining authority over it. Reporting
  the criteria is bookkeeping over findings that already exist: it adds no finding,
  changes no severity and never alters the verdict, which still depends only on
  `findings[]`.
- `validate_evidence.py` checks the two things a criteria block can get wrong: the
  buckets must add up to what was declared, and an unmet criterion must be cited by
  a finding that actually exists — matched across sub-results, where provider
  findings live.

- Four of the eight always-on AL rules had been widened to every `.al` file in the
  Claude Code plugin, applying Codeunit- and Query-scoped guidance where it does not
  hold. Each generated rule now declares exactly the globs its canonical `applyTo`
  declares. `al-agent-toolkit` had also lost its description and its four specific
  globs.
- The human gate that Copilot's `handoffs:` button supplied has no equivalent in
  Claude Code or Codex, where an agent delegates through a tool with no click. It is
  carried as an adapter concern — a row in the mapping table, a line in the Codex
  host preface — rather than as canonical text that would restate for Copilot what
  its own host already enforces.
- Six agent descriptions gained the sentence that says when to use them, and
  `al-developer`'s was corrected: it claimed the agent builds via the terminal and
  validates with tests, which stopped being true.

### Removed

- `skill-manifest`, the end-of-pipeline handoff contract for the sibling
  collections CIRCE (Copilot Studio) and DELFOS (Power BI). It shipped in the
  VS Code and npm distributions and was absent from the Claude Code, Copilot CLI
  and Codex plugins; it is now withdrawn from every surface, along with its
  declaration in `aldc.yaml` and its row in the Core Spec. Projects that already
  installed it keep the files on disk; the installer stops writing them.

### Fixed

- **The BCQuality index was invisible from every package.** `aldc status` reported it
  `unobserved` whatever its real state and `aldc bcq-index` could not load at all,
  because the installer required `../tools/bcquality/index-state` literally — a path
  that exists only in this repository. Packaged, `install.js` sits at the package root
  with the toolkit trees wherever `ALDC_PACKAGE_DIR` points, which is how the payload
  it copies was already resolved; the index now resolves the same way. The gap was that
  nothing ever ran the installer from that shape, so a new test does, and a require
  written against `__dirname` now fails there instead of in someone's editor.

- Requirement-set validation never ran. `tools/aldc-validate` read only the flat plans
  root, while every agent and workflow writes `.github/plans/{req_name}/{req_name}.*.md`,
  so `incompleteRequirementSets` reported "no requirement sets found" on every correctly
  laid out project and a requirement missing its test-plan passed clean. The validator now
  reads each requirement folder, treats the folder name as the requirement, accepts the
  Architect-assigned unit specs of a decomposed requirement in place of `{req}.spec.md`,
  skips the archive folder, and reports contracts left in the plans root instead of
  ignoring them. The specification said flat where the contracts say folder-per-requirement;
  it now says folder-per-requirement, and states that the plans root is host-neutral
  (configurable under `plans.root`, the same location for every surface) unlike `toolkitRoot`.

- The installer and Doctor now read the same solution. The installer walks for
  `app.json` (at most three levels, pruning hidden folders, dependencies, build
  output and symlinks) instead of probing `src`, `app`, `test` and `tests`, and both
  treat a folder ending in `.Test` or `.Tests` as the test project. AL-Go names the
  app folder after the app, so the usual layout — `MiExtension` next to
  `MiExtension.Test` — previously left `solution.roots` empty and the generated
  workspace without its project folders, while Doctor classified the suite as a
  second app.

- Doctor reads the solution, not just the folder it was pointed at. A manifest was
  classified by the path segments below the scanned root, so scanning the test folder
  itself left no segment to judge by and its suite was reported as an application; the
  scanned folder's own name now answers for a manifest at the root. Configuration is
  read per project as well: the `.vscode` of every discovered project, not only the
  root's, which is where `mcp.json`, `settings.json`, `tasks.json` and `launch.json`
  actually live in an AL-Go layout. Pointed at `app/` or `test/` Doctor reported no
  plans folder and no MCP servers while both existed one level up or down — a solution
  read as three unrelated projects.

- Review coverage now distinguishes provider execution from index generation and
  incomplete audits from zero-finding completed reviews. Dredd remains advisory
  and supports explicit file scope and chat-only reports when writes are forbidden.

- Profile projection with CRLF files, packaged template references and cross-host
  role links.
- Incomplete payloads, installation recovery edge cases and inconsistent role counts.

- Package provenance no longer lists derived build artifacts as sources. Python
  writes `__pycache__` the first time a shipped script is imported, so it exists on
  a developer's disk and in a real installation but never in a clean checkout;
  listing one made the Copilot CLI, Claude and Codex `sync --check` runs drift on
  CI while passing locally, and would make a user's own installation look tampered
  with. Shipped sources are still hash-checked individually.

### Compatibility

- Node.js 20+ for command-line installation; Python 3.9+ for Doctor.
- BC29-native selection does not upgrade BC, AL Language or project manifests.
- Extension and registry releases are separate; canonical package, plugin and catalog
  metadata declare 4.3.0. Earlier VSIX files retain their original version.
- Persisted BCQuality evidence written before this release may now fail the
  `bcquality-evidence` workflow: reports carrying an invalid `severity`, a cited
  finding whose `id` is not its knowledge path, or an `agent:` finding at
  `blocker`/`major` were always outside the contract and were simply not checked.
  Re-run the review to regenerate the report; the reports themselves are evidence and
  are not edited by hand.
- `aldc bcq-index` exits 1 when a usable index is missing on a machine that could
  build one, so a script can branch on it. It exits 0 when there is nothing to do,
  including on a machine without PowerShell 7, where no run could build one.

## [4.2.0] - 2026-06-12

### Fixed

- **Fase 0 conformidad** (PR #74): contadores contradictorios en CLAUDE.md, 3 enlaces rotos en README, primitivos sin declarar en aldc.yaml (al-triage, skill-manifest, skill-contribution-assistant, al-agent.build-instructions), y fichero `packages/foundation/skills/skill-manifest/SKILL.md` truncado (afectaba al empaquetado del VSIX).
- Contadores del banner de `install.js` alineados con la realidad (10 agentes / 16 skills / 11 workflows / 9 instructions).

### Added

- `ARCHITECTURE.md` — mapa fuente ↔ generado ↔ canal de distribución.
- `scripts/check-conformance.js` — verificador de conformidad, integrado en CI.
- `scripts/sync-foundation.js` — sincronización raíz → packages/foundation (fuente del VSIX), con modo `--check` en CI.
- Nota de contexto del ecosistema (CIRCE → Copilot Studio, DELFOS → Power BI) en skill-manifest.

### Removed

- `packages/foundation/skills/skill-manifest/samples/` (duplicado de `examples/`, sin referencias).

## [4.1.1 – 4.1.8]

- Releases solo de la extensión VS Code en el Marketplace (sin cambios de framework en este repositorio).
## [4.1.0] - 2026-06-05

### Changed

- **Trimmed always-on entrypoint (~31% lighter)** — consuming projects receive the leaner Copilot entrypoint on install; less context injected on every request.
- **Narrow instruction globs** (`applyTo` by object type) — only rules for the file being edited are loaded.
- **Conductor context passing** — passes curated context excerpts to subagents instead of whole files.
- **Condensed primitives** (agents, instructions, skills) — behavior and orchestration preserved.
- **BCQuality task-context built once and passed inline** — no re-derivation per call.

### Added

- **BCQuality** — optional external, citable BC knowledge layer for reviews & audits: a pinned fork consumed externally (multi-root), `external.bcquality` configuration, install scripts (`tools/bcquality/`), a multi-root `aldc.code-workspace`, evidence validation (pin coherence + citation resolvability) wired into CI, and a full guide (`docs/bcquality.md`). Graceful native A–G fallback when absent — never blocks.
- **`@AL Triage`** — reactive diagnosis agent (read-only on code).
- **`@Dredd`** — independent static auditor (read-only on code; BCQuality-cited advisory verdict).
- **`skill-contribution-assistant`** — guided contribution workflow.
- Restored **full `architecture` and `spec` templates** with section-complete authoring guidance.

## [4.0.0] - 2026-05-30

### Token Efficiency & Foundation Restructure

**Breaking Changes:**

- Primitives reorganized into a `packages/foundation/` structure (agents, instructions, prompts, skills) alongside the existing root layout
- Agent, instruction, and skill content condensed to reduce token consumption — wording and structure changed, behavior preserved

**Added:**

- `packages/foundation/` package layout for framework primitives
- Architecture Decision Records (`docs/decisions/`): ADR-0001 (Phase 1 restructure), ADR-0002 (distribution lifecycle), ADR-0003 (package structure)
- `al-agent.build-instructions` prompt
- `skill-manifest` SKILL entry and `skill-agent-task-patterns` usage examples

**Changed:**

- Agents, instructions, and skills optimized for lower token footprint while preserving behavior and orchestration
- Documentation templates (spec, architecture, delivery, technical-spec, test-plan) condensed for token efficiency
- Prompts revised for conciseness and clearer GitHub Copilot alignment
- All instruction files and templates translated to English

## [3.2.3] - 2026-04-24

### Updated
- Agents updated with improved model references and refined LLM prompting strategies
- Prompts revised for clarity and better GitHub Copilot alignment
- Tools and workflows enhanced with latest framework improvements
- New `skill-manifest` skill: Extension Manifest Generator for BC extensions
- Claude plugin updated: commands, rules, and skills aligned with framework v3.2.3

## [3.2.0] - 2026-03-06

### Fixed

- Corrected `user-invocable` frontmatter across all agents
- Internal subagents now declare `disable-model-invocation: true`
- Skill paths aligned to `skills/` convention in all config and documentation
- Counters and version references aligned across the framework

## [3.1.0] - 2026-03-05

### BC Agent Builder

Optional agent and skills for Business Central Agent development with the AI Development Toolkit and Agent SDK.

- **@AL Agent Builder** agent — Designer (no-code) and SDK (pro-code) paths, 7-phase workflow with HITL gates
- **skill-agent-instructions** — Responsibilities-Guidelines-Instructions authoring framework
- **skill-agent-task-patterns** — 8 integration patterns (Public API, Page Action, Business Event, Attachment, Multi-Turn, Lifecycle, Session Detection, Session Event Binding)
- **skill-agent-toolkit** — Agent SDK reference (core interfaces, setup, troubleshooting, quality checklist)
- Workflows: al-agent.create, al-agent.task, al-agent.instructions, al-agent.test
- Tools: scaffold_agent.py (project scaffolder), validate_agent_config.sh (SDK validator)

## [1.1.0] - 2026-03-01

### Added

- **Skills system** — 11 composable knowledge modules loaded on demand by agents
  - 7 required: api, copilot, debug, performance, events, permissions, testing
  - 4 recommended: migrate, pages, translate, estimation
- **Per-requirement contracts** — `{req_name}.spec.md`, `.architecture.md`, `.test-plan.md` in `.github/plans/`
- **Global memory** — cross-session `memory.md` for project-wide decisions and context
- **Skill template** — 7th immutable template for creating new skills

### Changed

- **Agent model**: 11 agents → 4 public + 3 internal subagents
  - Public: al-architect, al-conductor, al-developer, al-presales
  - Internal: AL Planning Subagent, AL Implementation Subagent, AL Code Review Subagent
- **Workflow model**: 18 prompts → 6 workflows (spec.create, build, pr-prepare, memory.create, context.create, initialize)
- Specialized agent capabilities (debug, events, API, etc.) absorbed into composable skills

### Removed

- Public agents: al-debugger, al-tester, al-api, al-copilot (capabilities preserved as skills)
- 12 single-purpose prompts (replaced by skill system)

## [1.0.0] - 2026-02-22

- Initial release — ALDC Core backbone
- 4 canonical contracts, 5 agents, 5 workflows, 9 instructions, 6 templates
- JSON schema, validator, CI action
- Governance model (founder-led, RFC process)
