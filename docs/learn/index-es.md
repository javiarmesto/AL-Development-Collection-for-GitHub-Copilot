# Aprende ALDC 6.0

[English](index.md)

Este recorrido explica el plugin `aldc` 6.0.16 a dos tipos de lector:

- **Llegas nuevo a ALDC.** Programas en AL para Business Central y quieres empezar con el plugin
  en Claude Code o en GitHub Copilot CLI.
- **Usas la colección 5.3.0** en VS Code Copilot Chat y tienes que decidir si das el paso, cuándo
  y cómo.

Las páginas de referencia ([instalación](../start-es.md), [paso desde la 5.3.0](../migrate-from-5.3.md),
[los dos anfitriones en un repositorio](../two-hosts.md), [BCQuality](../bcquality.md) y la
[guía del plugin](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/claude-plugin/README.md))
siguen siendo la fuente del detalle. Estas páginas las ordenan y explican el porqué.

## Elige tu camino

| Quiero… | Lee |
| --- | --- |
| Instalar el plugin y sacar mi primer requisito, por roles o con la fábrica | [Primeros pasos con el plugin](first-steps-es.md) |
| Pasar un proyecto 5.3.0 de Copilot Chat al plugin | [De Copilot Chat al plugin](from-copilot-chat-es.md) |
| Entender por qué el trabajo nuevo está en el plugin y dónde ha ido cada agente antiguo | [Por qué el plugin y por qué menos agentes](why-the-plugin-es.md) |
| Decidir entre la fábrica desatendida y los roles interactivos | [Por qué la fábrica](why-the-factory-es.md) |

## Dos anfitriones, dos modos

El mismo plugin funciona en dos anfitriones, y en cada uno hay dos formas de trabajar. Todas las
páginas cubren las cuatro combinaciones.

| | Roles interactivos (`/aldc:*`) | Fábrica desatendida (`factory.js`) |
| --- | --- | --- |
| **Claude Code** | `/aldc:architect`, `/aldc:spec`, `/aldc:tickets`, `/aldc:conduct`, `/aldc:develop`, `/aldc:review`, `/aldc:audit`, `/aldc:triage` | Un `claude -p` por rol; `--host claude` |
| **GitHub Copilot CLI** | Los mismos comandos | Una sesión de Copilot CLI por rol; `--host copilot` |

En los dos modos una persona aprueba antes la especificación y revisa al final la rama.

## Qué está medido y qué no

Estas páginas solo afirman lo que recoge el repositorio. En resumen:

- La 6.0.16 se comprobó con la batería de pruebas y con Copilot CLI 1.0.125 sin conexión, contra un
  modelo simulado. **No se ha ejecutado en Windows ni con un modelo real en ninguno de los dos
  anfitriones.**
- Versiones anteriores de la 6.0.x sí se ejecutaron de principio a fin con modelos reales: en
  Claude Code (6.0.0) y en Copilot CLI sobre Windows con los modelos de GitHub (de la 6.0.6 a la
  6.0.13). Las cifras, con su versión, están en el [registro de cambios](../CHANGELOG.md).
- **No se ha probado a cargar el plugin dentro de los plugins de agente de VS Code.** Mientras no
  se pruebe, la colección 5.3.0 sigue siendo la edición para VS Code Copilot Chat.
