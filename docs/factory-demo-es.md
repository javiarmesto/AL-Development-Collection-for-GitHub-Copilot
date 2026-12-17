---
hide:
  - navigation
  - toc
title: Del requisito a la revisión de la entrega
---

<div class="fd" data-factory-demo lang="es" hidden>
<div class="fd-top"><span>ALDC 6.1.0 / Demo interactiva</span><a data-language-link href="../factory-demo/" hreflang="en">English ↗</a></div>
<h1>Del requisito a la revisión de la entrega</h1>
<p class="fd-note">Simulación de una extensión de Business Central. Sin llamadas a modelos, compilación AL ni datos reales.</p>
<div class="fd-player">
<nav aria-label="Etapas de la demo">
<button type="button" data-jump="0"><b>01</b>Requisito</button>
<button type="button" data-jump="1"><b>02</b>Control</button>
<button type="button" data-jump="3"><b>03</b>Aprobación</button>
<button type="button" data-jump="4"><b>04</b>Desarrollo</button>
<button type="button" data-jump="5"><b>05</b>Pruebas</button>
<button type="button" data-jump="7"><b>06</b>Revisión</button>
</nav>
<progress data-progress aria-label="Progreso de la demo"></progress>
<div class="fd-sr" data-live role="status" aria-live="polite" aria-atomic="true"></div>
<section data-scene="1" data-action="Comprobar el borrador" hidden>
<div class="fd-text">
<span class="fd-kicker">Solicitante y arquitecto</span>
<h2>«Muéstrame <em>mis</em> tickets abiertos».</h2>
<p>Cuatro tickets y dos responsables. Cambia de usuario para ver qué ticket debe aparecer. El arquitecto confirma que la asignación depende del usuario de la sesión.</p>
<span class="fd-file">request.md</span>
</div>
<div class="fd-board"><div class="fd-users" role="group" aria-label="Usuario de la sesión"><span>Sesión de</span><button type="button" data-user="Ana">Ana</button><button type="button" data-user="Leo">Leo</button></div><div class="fd-tickets"><div data-ticket="101"><span>#101</span><strong>Ana</strong><span>Abierto</span></div><div data-ticket="102"><span>#102</span><strong>Ana</strong><span>Cerrado</span></div><div data-ticket="103"><span>#103</span><strong>Leo</strong><span>Abierto</span></div><div data-ticket="104"><span>#104</span><strong>Leo</strong><span>Cerrado</span></div></div><div class="fd-row fd-emphasis"><span>Lista esperada</span><strong><span data-expected></span></strong></div></div>
</section>
<section data-scene="2" data-action="Añadir la condición" hidden>
<div class="fd-text">
<span class="fd-kicker">Agente de especificación y revisor independiente</span>
<h2>El borrador pierde una palabra.</h2>
<p>El borrador excluye los tickets cerrados, pero Ana aún vería los de Leo. El control previo (P2) detecta la omisión antes de escribir AL.</p>
<span class="fd-file">demo-preflight.json</span>
</div>
<div class="fd-board"><div class="fd-quote">«Muéstrame <em>mis</em> tickets abiertos».</div><div class="fd-row "><span>AC-01</span><strong>Mostrar todos los tickets abiertos.</strong></div><div class="fd-row fd-error"><span>AC-02</span><strong>Falta filtrar por usuario</strong></div><div class="fd-flag fd-bad">× Aprobación bloqueada</div></div>
</section>
<section data-scene="2" data-action="Revisar el alcance" hidden>
<div class="fd-text">
<span class="fd-kicker">Agente de especificación y revisor independiente</span>
<h2>Ya se pueden probar ambas condiciones.</h2>
<p>El agente añade un criterio de asignación. P2 compara ambos criterios con el requisito original, que se conserva intacto. Ya se puede solicitar la aprobación.</p>
<span class="fd-file">demo-preflight.json</span>
</div>
<div class="fd-board"><div class="fd-quote">«Muéstrame <em>mis</em> tickets abiertos».</div><div class="fd-row "><span>AC-01</span><strong>Excluir los tickets cerrados.</strong></div><div class="fd-row fd-ok"><span>AC-02</span><strong>Solo tickets del usuario de la sesión.</strong></div><div class="fd-flag">✓ Listo para aprobar</div></div>
</section>
<section data-scene="3" data-action="Aprobar en la demo" data-decision hidden>
<div class="fd-text">
<span class="fd-kicker">Decisión humana</span>
<h2>¿Aprobarías esta prueba?</h2>
<p>Cada persona tiene un ticket abierto y otro cerrado. Revisa las listas esperadas. Al aprobar, fijas el alcance del desarrollo.</p>
<span class="fd-file">demo.spec.md</span>
</div>
<div class="fd-board"><div class="fd-caption">Prueba de aceptación · dos sesiones</div><div class="fd-row fd-emphasis"><span>Ana</span><strong>Solo #101</strong></div><div class="fd-row fd-emphasis"><span>Leo</span><strong>Solo #103</strong></div><div class="fd-row "><span>Siempre ocultos</span><strong>#102 · #104</strong></div></div>
</section>
<section data-scene="4" data-action="Probar las dos sesiones" hidden>
<div class="fd-text">
<span class="fd-kicker">Director e implementadores</span>
<h2>Dos tareas, una rama.</h2>
<p>El director divide el trabajo aprobado. Cada agente usa su propio directorio de trabajo Git. El integrador reúne los cambios. Un error de compilación registrado impediría integrarlos.</p>
<span class="fd-file">factory-run.json</span>
</div>
<div class="fd-board"><div class="fd-graph"><div class="fd-node">demo.spec.md</div>
<div class="fd-split"><div><b>T-01</b>Filtrar la lista</div><div><b>T-02</b>Probar dos sesiones</div></div>
<div class="fd-node">aldc/demo</div></div><div class="fd-flag">✓ Compilación simulada correcta</div></div>
</section>
<section data-scene="5" data-action="Corregir y repetir" data-bug hidden>
<div class="fd-text">
<span class="fd-kicker">Integrador y revisor</span>
<h2>Compila, pero falla la prueba.</h2>
<p>El código AL solo filtra por estado. Cada usuario ve los dos tickets abiertos. El revisor devuelve el cambio con un ejemplo del fallo.</p>
<span class="fd-file">blocked.md</span>
</div>
<div class="fd-board"><div class="fd-users" role="group" aria-label="Usuario de la sesión"><span>Sesión de</span><button type="button" data-user="Ana">Ana</button><button type="button" data-user="Leo">Leo</button></div><div class="fd-code"><small>AL / Fragmento ilustrativo</small><pre>Ticket.SetRange(Status, Ticket.Status::Open);</pre></div><div class="fd-row "><span>Esperado</span><strong><span data-expected></span></strong></div><div class="fd-row fd-error"><span>Obtenido</span><strong><span data-result></span></strong></div><div class="fd-flag fd-bad">× Falla AC-02 · entrega bloqueada</div></div>
</section>
<section data-scene="5" data-action="Revisar la entrega"  hidden>
<div class="fd-text">
<span class="fd-kicker">Integrador y revisor</span>
<h2>Cada persona ve un ticket.</h2>
<p>El agente añade el filtro de usuario. El integrador vuelve a compilar y repite las pruebas. Cambia de usuario para comprobar el criterio AC-02.</p>
<span class="fd-file">traceability.md</span>
</div>
<div class="fd-board"><div class="fd-users" role="group" aria-label="Usuario de la sesión"><span>Sesión de</span><button type="button" data-user="Ana">Ana</button><button type="button" data-user="Leo">Leo</button></div><div class="fd-code"><small>AL / Fragmento ilustrativo</small><pre>Ticket.SetRange(Status, Ticket.Status::Open);
<span>Ticket.SetRange("Assigned User ID", UserId());</span></pre></div><div class="fd-row "><span>Esperado</span><strong><span data-expected></span></strong></div><div class="fd-row fd-ok"><span>Obtenido</span><strong><span data-result></span></strong></div><div class="fd-flag">✓ AC-01 y AC-02 correctos</div></div>
</section>
<section data-scene="6" data-action="Aceptar en la demo" data-decision hidden>
<div class="fd-text">
<span class="fd-kicker">Validador y responsable de la rama</span>
<h2>¿Se cumple el requisito?</h2>
<p>El validador compara la petición original, los criterios aprobados y el código integrado. Examina las evidencias del ejemplo y decide si aceptas la rama o devuelves el cambio.</p>
<span class="fd-file">demo-coherence.json</span>
</div>
<div class="fd-board"><div class="fd-caption">Revisión de entrega · simulación</div><div class="fd-row fd-ok"><span>AC-01</span><strong>Cerrados excluidos</strong></div><div class="fd-row fd-ok"><span>AC-02</span><strong>Ana → #101 · Leo → #103</strong></div><div class="fd-row "><span>Revisión de código</span><strong>Usuario y estado verificados</strong></div><div class="fd-row "><span>BCQuality</span><strong>Sin ejecutar en esta demo</strong></div><button type="button" data-return>Devolver para corregir ↩</button></div>
</section>
<section data-scene="6" data-action="Reiniciar demo" hidden>
<div class="fd-text">
<span class="fd-kicker">Decisión humana</span>
<h2>Has aceptado la rama del ejemplo.</h2>
<p>Aquí termina la demo. En un proyecto real, revisa el informe y las pruebas manuales pendientes antes de fusionar. Esta demo no cambia el repositorio ni Business Central.</p>
<span class="fd-file">demo-complete.md</span>
</div>
<div class="fd-board"><div class="fd-quote">«Muéstrame <em>mis</em> tickets abiertos».</div><div class="fd-row fd-emphasis"><span>Ana</span><strong>#101</strong></div><div class="fd-row fd-emphasis"><span>Leo</span><strong>#103</strong></div><div class="fd-flag">✓ Demo completada · sin despliegue</div></div>
</section>
<div class="fd-controls">
<button type="button" data-play="▶ Reproducir" data-pause="Ⅱ Pausar"></button>
<span data-count></span>
<button type="button" data-back>← Atrás</button>
<button type="button" data-next></button>
</div>
</div>
<p class="fd-note">La reproducción se detiene en cada decisión humana. Puedes elegir cualquier etapa. <b>Claude Code · GitHub Copilot CLI · Codex CLI</b></p>
</div>

## Guía paso a paso

[English](factory-demo.md) · **Español** · [Instalar ALDC 6.1.0](preview-6-1-es.md)

La factoría comparte el mismo flujo en Claude Code, GitHub Copilot CLI y Codex CLI. Este ejemplo usa datos ficticios. El resultado simulado no acredita una prueba en Business Central.

1. **Requisito.** «Muéstrame mis tickets abiertos». Guarda el texto original en `.claude/plans/demo/request.md`. Ana tiene los tickets 101 y 102. Leo tiene el 103 y el 104. El 102 y el 104 están cerrados.
2. **Control previo.** «Mostrar todos los tickets abiertos» pierde el filtro de usuario. [P2](control-previo-especificacion-es.md) bloquea la aprobación. Añade a `demo.spec.md` los criterios AC-01 (estado abierto) y AC-02 (asignado al usuario de la sesión). Repite el control.
3. **Aprobación.** Comprueba que Ana solo verá el 101 y Leo solo el 103. La persona responsable aprueba el alcance. Si el diseño necesita orientación, BCQuality puede aportar referencias.
4. **Trabajo en paralelo.** El director coordina el análisis y reparte dos tareas. T-01 modifica la lista y T-02 prepara las pruebas. Los agentes trabajan por separado. El integrador reúne los cambios en `aldc/demo`. Una compilación fallida impide integrar la tarea hasta que una nueva compilación sea correcta.
5. **Pruebas y corrección.** Con solo el filtro de estado, ambos usuarios ven 101 y 103. El revisor detecta el incumplimiento de AC-02. El agente corrige el filtro y se repiten la compilación, las pruebas y la revisión.
6. **[Revisión de entrega](control-coherencia-es.md).** Contrasta la petición, la especificación, el código y los resultados en `traceability.md` y `demo-coherence.json`. Si hay un bloqueo, lee `blocked.md`. Examina los controles pendientes antes de aceptar la rama. La factoría no despliega automáticamente.

En el ejemplo, la asignación coincide con el identificador de sesión. En tu extensión, comprueba el modelo de identidad, los permisos y las pruebas ejecutadas. Un filtro de lista por sí solo no controla el acceso a los datos.

[Ver los resultados reales de CRONUS-042 con ALDC 6.0.16](cronus-042-regenerado-es.md)
