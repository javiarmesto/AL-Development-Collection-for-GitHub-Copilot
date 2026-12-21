---
hide:
  - navigation
  - toc
---

# ALDC

<div class="hero">
<a class="hero-banner" href="../preview-6-2-es/">
  <span class="hero-banner__badge">NUEVO</span>
  <span class="hero-banner__text">ALDC 6.2.0 Public Preview · Claude Code · GitHub Copilot CLI · Codex CLI</span>
  <span class="hero-banner__arrow">→</span>
</a>
<div class="hero-eyebrow">ALDC · Factoría de desarrollo AL · Business Central · <a href="../">English</a></div>
<h2 class="hero-title">Una factoría de AL, tres clientes</h2>
<p class="hero-tagline"><strong>«Muéstrame <span class="aldc-owner">mis</span> tickets abiertos».</strong> Dos usuarios, cada uno con sus propios tickets. ALDC comprueba que la especificación recoja esa condición antes de que la apruebes. Los agentes trabajan en paralelo. Tú revisas el código y las pruebas.</p>
<div class="hero-actions">
  <a class="md-button" href="../factory-demo-es/">▶ Probar la demo</a>
  <a class="md-button md-button--primary" href="https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/download/aldc-v6.2.0-preview.1/aldc-6.2.0-public-preview.zip">Descargar 6.2.0 (ZIP)</a>
  <a class="md-button" href="../proposal-assessment-es/">Evaluar una propuesta</a>
  <a class="md-button" href="../preview-6-2-es/">Guía de instalación</a>
  <a class="md-button" href="https://github.com/javiarmesto/ALDC-AL-Development-Collection/releases/download/aldc-v6.2.0-preview.1/aldc-6.2.0-public-preview.zip.sha256">SHA-256</a>
</div>
<p class="hero-subnote">Claude Code, Copilot CLI y Codex CLI comparten la factoría 6.2.0. Si usas Copilot Chat, la extensión de VS Code 5.4.x permite seguir los tickets y previsualizar la migración a Copilot CLI. El toolkit sigue en 5.3.0.</p>
<div class="hero-pills">
  <span class="pill">Architect → Spec → Conductor</span>
  <span class="pill pill--accent">Copilot Chat · CLI · Claude Code · Codex</span>
  <span class="pill pill--accent">AL18 · Tools · MCP</span>
  <span class="pill pill--version"><b>6.2.0 Public Preview</b> · MIT</span>
</div>
</div>

## Novedades { #novedades .section-title }

<div class="grid cards" markdown="1">

-   **Aprende ALDC 6.2 · Las personas deciden, los agentes trabajan, la evidencia lo demuestra**

    ---

    Un recorrido guiado para quien llega nuevo a ALDC y para los equipos que siguen en la 5.3.0. Sigue [tu primer requisito](learn/first-steps-es.md) desde una frase hasta una rama revisada, con la factoría compartida. Después, lee [pasar desde Copilot Chat](learn/from-copilot-chat-es.md), [por qué el plugin](learn/why-the-plugin-es.md) y [por qué la fábrica](learn/why-the-factory-es.md). Empieza en [Aprende ALDC 6.2](learn/index-es.md).

-   **Extensión 5.4.x · Sigue el trabajo del plugin en VS Code**

    ---

    Abre **ALDC Visor** para consultar tickets, ejecuciones de la fábrica y bloqueos. **Project Manager** identifica la edición y permite [previsualizar la migración al plugin (EN)](migrate-from-5.3.md). Si ya tienes el toolkit 5.3.0, actualiza solo la extensión. Para versiones anteriores, usa **AL Collection: Update Toolkit** y revisa los prompts modificados antes de reemplazarlos.

-   **5.3.0 · Los flujos de trabajo son comandos**

    ---

    Los diez flujos de trabajo se distribuyen como skills en lugar de archivos de prompt, porque el harness de Copilot de VS Code no carga archivos `.prompt.md`. Ejecuta `/al-spec-create`, `/al-build`, `/al-pr-prepare` y el resto desde el chat. Los nombres que tenían un punto llevan ahora un guion, y `@workspace use <nombre>` ya no es la forma de invocarlos.

-   **5.2.1 · Subagentes internos en Copilot**

    ---

    Architect, Spec y Conductor pueden lanzar sus subagentes internos en el harness de Copilot de VS Code y en Copilot CLI. Esos subagentes no aparecen en el selector de agentes y solo responden a un encargo que empiece con la línea `Caller:` de quien los llama.

-   **5.2.0 · Revisión de seguridad y autonomía**

    ---

    Las revisiones incluyen cinco comprobaciones de seguridad obligatorias y una decisión sobre cada artículo de BCQuality seleccionado. `aldc.yaml` añade `autonomy.gates` y `testing.runner`; la aprobación humana en cada punto de control sigue siendo la opción por defecto.

</div>

Un flujo de trabajo se ejecuta con las herramientas del agente que lo invoca. Graph,
LSP, profiling y las operaciones de snapshot siguen siendo opcionales y
dependen de las herramientas disponibles en el host. BC28 sigue siendo el
perfil por defecto. Consulta los [comandos de flujo de trabajo (EN)](prompts/index.md), el
[historial de cambios](CHANGELOG-es.md) con las notas disponibles en español y la
[guía de herramientas nativas (EN)](framework/native-al-tools.md).

## Del diseño a una implementación revisable { #que-es .section-title }

Architect determina cuántas especificaciones necesita la solución, qué comparte cada una y cuáles pueden redactarse de forma independiente. Las dependencias de redacción y de implementación se evalúan por separado. El paralelismo real depende del host y de su ejecución; una planificación no demuestra que varios agentes hayan trabajado a la vez.

Spec concreta contratos técnicos y criterios de aceptación dentro del diseño aprobado. La revisión conjunta comprueba las versiones actuales antes de pasar a Conductor o Developer. Conductor coordina planificación, implementación con pruebas y revisión. Las skills aportan conocimiento de dominio cuando la tarea lo necesita.

[Conoce Spec Agent (EN)](spec-agent.md) · [Perfiles BC28 / BC29-native (EN)](native-bc29.md)

## Revisión con BCQuality { #bcquality .section-title }

BCQuality es opcional y se instala por separado. Elige modo plugin o workspace externo en `aldc.yaml`, con la identidad exacta del proveedor. La revisión distingue descubrimiento, carga, ejecución y generación del índice; mantiene la cobertura nativa cuando no hay resultados externos suficientes.

[Configurar BCQuality (EN)](bcquality.md)

## Tu entorno. Tu punto de partida. { #install .section-title }

<p class="section-lead">Elige dónde trabajas. Accede a los pasos de instalación, las comprobaciones y una primera petición para esa superficie.</p>
<div class="aldc-install-grid">
<a class="aldc-install-card" href="../start-es/?surface=vscode"><span class="resource-kicker">Extensión publicada</span><h3>GitHub Copilot</h3><p>VS Code</p><span class="resource-arrow">→</span></a>
<a class="aldc-install-card" href="../start-es/?surface=copilot-cli"><span class="resource-kicker">Public Preview · 6.2.0</span><h3>GitHub Copilot</h3><p>CLI · Plugin</p><span class="resource-arrow">→</span></a>
<a class="aldc-install-card" href="../start-es/?surface=claude"><span class="resource-kicker">Public Preview · 6.2.0</span><h3>Claude Code</h3><p>Plugin</p><span class="resource-arrow">→</span></a>
<a class="aldc-install-card" href="../start-es/?surface=codex"><span class="resource-kicker">Public Preview · 6.2.0</span><h3>Codex</h3><p>Plugin</p><span class="resource-arrow">→</span></a>
</div>
<p class="hero-subnote">El VSIX actualiza la extensión de VS Code. El toolkit de cada proyecto y cada plugin de terminal tienen su propio paso de actualización.</p>

---

## Recursos { #recursos .section-title }

Todo lo de ALDC está aquí. Elige tu camino.

<div class="resource-grid">

  <a class="resource-card" href="../learn/first-steps-es/">
    <span class="resource-kicker">Empieza aquí</span>
    <h3>Primeros pasos</h3>
    <p>Prepara tu primer requisito con la factoría.</p>
    <span class="resource-arrow">→</span>
  </a>

  <a class="resource-card" href="../al-development/">
    <span class="resource-kicker">Guía</span>
    <h3>Guía de la colección (EN)</h3>
    <p>La guía pública de ALDC: arquitectura, primitivas, flujo, validación y adopción.</p>
    <span class="resource-arrow">→</span>
  </a>

  <a class="resource-card" href="../bcquality/">
    <span class="resource-kicker">Calidad</span>
    <h3>BCQuality (EN)</h3>
    <p>Revisiones y auditorías con referencias de Business Central. Opcional y configurable.</p>
    <span class="resource-arrow">→</span>
  </a>

  <a class="resource-card" href="../agents/">
    <span class="resource-kicker">Roles</span>
    <h3>Agentes (EN)</h3>
    <p>Architect, Spec, Developer, Conductor, Pre-Sales — y bajo demanda Triage y Dredd.</p>
    <span class="resource-arrow">→</span>
  </a>

  <a class="resource-card" href="../prompts/">
    <span class="resource-kicker">Automatización</span>
    <h3>Flujos de trabajo (EN)</h3>
    <p>Flujos de trabajo, de la inicialización a la preparación del PR. Se ejecutan como comandos, por ejemplo <code>/al-spec-create</code>.</p>
    <span class="resource-arrow">→</span>
  </a>

  <a class="resource-card" href="../instructions/">
    <span class="resource-kicker">Estándares</span>
    <h3>Instrucciones (EN)</h3>
    <p>Instrucciones de AL acotadas por tipo de archivo. Estilo, rendimiento, nombres, errores, eventos.</p>
    <span class="resource-arrow">→</span>
  </a>

  <a class="resource-card" href="https://github.com/javiarmesto/ALDC-AL-Development-Collection">
    <span class="resource-kicker">Código abierto</span>
    <h3>Código fuente</h3>
    <p>Agentes, habilidades y flujos de trabajo bajo licencia MIT.</p>
    <span class="resource-arrow">→</span>
  </a>

  <a class="resource-card" href="../CHANGELOG-es/">
    <span class="resource-kicker">Historial</span>
    <h3>Historial de cambios</h3>
    <p>Versiones y correcciones de la colección.</p>
    <span class="resource-arrow">→</span>
  </a>

</div>

---

<div class="footer-cta" markdown="1">

### ¿Quieres empezar con la factoría? { .footer-cta-title }

[Instalar ALDC :material-download:](start-es.md){ .md-button .md-button--primary }
[Abrir la guía de la colección :material-book-open-page-variant: (EN)](al-development.md){ .md-button }
[:material-star: &nbsp; Destacar en GitHub](https://github.com/javiarmesto/ALDC-AL-Development-Collection){ .md-button }

</div>

<div class="status-footer" markdown="1">

`✓ ALDC Core v1.2 COMPLIANT` &nbsp;·&nbsp; `6.2.0 Public Preview` · `Toolkit 5.3.0` &nbsp;·&nbsp; `MIT` &nbsp;·&nbsp; Hecho por [Javier Armesto](https://www.linkedin.com/in/jarmesto/) &nbsp;·&nbsp; [English](index.md)

</div>
