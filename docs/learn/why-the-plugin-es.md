# Por qué el plugin

[English](why-the-plugin.md) · [Aprende ALDC 6.0](index-es.md)

Toda herramienta se apoya en el terreno que pisa. Para ALDC 5.x ese terreno era VS Code Copilot
Chat, y empezó a moverse.

## El terreno se movió

La colección se diseñó en torno a los traspasos: el arquitecto pasa el trabajo al agente de
especificación, este al director de orquesta, con un botón entre uno y otro. Esos traspasos
funcionan en un harness de agentes que VS Code dejó obsoleto en la versión 1.146 y prevé retirar en
febrero de 2027. Podríamos haber reconstruido el mismo flujo sobre lo que venga después, y volver a
reconstruirlo más tarde.

En lugar de eso, el trabajo nuevo fue a un sitio donde el método se sostiene por sí mismo: un plugin
que el anfitrión carga tal cual. Hoy lo cargan dos anfitriones, Claude Code y GitHub Copilot CLI, y
los dos leen los mismos planes de tu repositorio. La colección 5.3.0 sigue ahí, recibe correcciones
y continúa siendo la edición para VS Code Copilot Chat.

## De las buenas intenciones a lo que se cumple

En un chat, una regla es una petición. Le pides al modelo que compile antes de informar, que no se
salga del rango de objetos de cada cambio, que nunca diga que las pruebas pasaron si no se
ejecutó ninguna. Casi siempre lo hace. «Casi siempre» no basta para código que registra pedidos de
venta.

Un plugin puede hacer algo más que pedir. Puede comprobar:

- No se acepta un informe final con la compilación en rojo o que presume de pruebas que no se
  ejecutaron.
- Los tickets los fusiona un script que rechaza cualquier objeto fuera del rango del ticket.
- Las buenas prácticas de Business Central se consultan antes de repartir el trabajo y otra vez
  antes de la revisión final, empezando por la seguridad y la privacidad.
- Los pequeños descuidos de estilo en las líneas cambiadas se corrigen por código, sin otra vuelta
  con un modelo.

Nada de esto sustituye tu criterio. Significa que lo dedicas al diseño y al negocio, no a cazar lo
que un programa puede cazar.

## Menos agentes, cada uno con una sola tarea

La colección tenía 13 agentes. El plugin tiene 10: ocho en el núcleo y dos en el opcional
`aldc-extras`. No se ha perdido ningún papel. Lo que cambia es que cada tarea tiene ahora un único
responsable.

En la 5.3.0 había dos agentes que escribían AL a partir de una especificación (el desarrollador
directo y el subagente de implementación del director de orquesta) y tres que revisaban código (el
revisor de fase, el revisor del desarrollador y Dredd). Hacían el mismo trabajo en situaciones
distintas, con reglas copiadas de uno a otro. En el plugin hay un implementador con dos modos y un
revisor con cuatro ámbitos. Cada regla vive en un solo sitio. El revisor no recibe nunca una
herramienta de escritura, en ningún ámbito, para que una revisión independiente siga siéndolo.

El subagente de planificación pasó a llamarse `al-researcher`, porque lo que hace es investigar. La
preventa y la construcción de agentes, que no intervienen en la construcción de un requisito, se
trasladaron a `aldc-extras`, y el núcleo se mantiene centrado.

| Colección 5.3.0 | Grupo | Plugin 6.0 |
| --- | --- | --- |
| `al-architect` | Principal | `al-architect` |
| `al-spec-agent` | Principal | `al-spec-agent` |
| `al-conductor` | Principal | `al-conductor` |
| `al-developer` | Principal | `al-implementer`, modo `direct` (`/aldc:develop`) |
| `al-presales` | Principal | `al-presales` en `aldc-extras` |
| `al-triage` | Bajo demanda | `al-triage` |
| `dredd` | Bajo demanda | `al-reviewer`, ámbito `audit` (`/aldc:audit`) |
| `al-developer-reviewer` | Bajo demanda | `al-reviewer`, ámbito `increment` (`/aldc:review`) |
| `al-planning-subagent` | Subagente | `al-researcher` |
| `al-implement-subagent` | Subagente | `al-implementer`, modo `phase` |
| `al-review-subagent` | Subagente | `al-reviewer`, ámbito `phase` |
| `al-knowledge-consultant` | Subagente | `al-knowledge-consultant` |
| `al-agent-builder` | Extensión | `al-agent-builder` en `aldc-extras` |

El revisor aprendió además algo nuevo: un ámbito `validate` que contrasta el trabajo entregado con
la petición original, no solo con la especificación. Una especificación puede cumplirse al pie de
la letra y, aun así, no dar al negocio lo que pidió; aquí es donde se detecta.

## Lo que no ha cambiado

El método. Sigues aprobando el diseño y la especificación antes de que se escriba código. Los
agentes siguen trabajando bajo contrato. Las revisiones siguen citando sus fuentes. El plugin es
una casa mejor para la misma forma de trabajar.

Lo siguiente: [Por qué la fábrica](why-the-factory-es.md).
