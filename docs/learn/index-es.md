# Aprende ALDC 6.2

[▶ Explora la factoría con dos usuarios y cuatro tickets](../factory-demo-es.md)

[English](index.md)

Un modelo de IA escribe AL más rápido que cualquiera de nosotros. Ese nunca fue el problema. Lo
difícil es saber que lo que ha escrito es lo que pedía el negocio, que respeta cómo funciona ya
Business Central y que alguien puede defenderlo en una revisión. ALDC nace para cubrir ese hueco.

La idea de fondo es sencilla y no ha cambiado desde la primera versión:

> **Las personas deciden. Los agentes trabajan. La evidencia demuestra que se ha hecho bien.**

Tú decides qué se construye y apruebas el diseño antes de que exista una sola línea de código.
Agentes especializados investigan, especifican, implementan y revisan, cada uno con un contrato
claro. Las compilaciones, las revisiones contra la especificación y contra las buenas prácticas de
Business Central, y el rastro escrito de cada paso, son lo que te permite confiar en el resultado
en lugar de cruzar los dedos.

La [versión 6.2.2](../preview-6-2-es.md) comparte la factoría entre Claude Code, GitHub Copilot CLI y Codex CLI. Esta guía está pensada para dos tipos de lector.

## Si llegas nuevo a ALDC

Programas en AL y quieres que la IA te ayude sin perder el control del proyecto. Empieza por
[Tu primer requisito](first-steps-es.md). Sigue un requisito con aspecto de real, un control de
crédito al lanzar un pedido de venta, desde la primera pregunta hasta una rama revisada. Verás el
método en marcha antes de leer sobre él.

## Si ya usas ALDC 5.3.0 en VS Code

Conoces los agentes y las puertas de aprobación. Quieres saber si te conviene dar el paso, qué
conservas y qué cambia. Lee primero [Pasar desde Copilot Chat](from-copilot-chat-es.md): tus planes
viajan contigo y tú decides cuándo. Después, [Por qué el plugin](why-the-plugin-es.md) explica por
qué el trabajo nuevo está allí y dónde ha ido cada agente que conoces.

## Dos formas de trabajar

Con la especificación aprobada, puedes construirla de dos maneras. Piensa en un taller y en una
fábrica.

En el **taller** trabajas codo con codo con los agentes. Llamas a cada rol (`/aldc:architect`,
`/aldc:spec`, `/aldc:conduct`…), lees lo que te devuelve y apruebas el paso siguiente. Es el mejor
sitio para aprender, para dar forma a un diseño que aún está abierto o para hacer un cambio
pequeño.

En la **fábrica** entregas una especificación aprobada y dejas que se construya sin nadie de por
medio, dentro del presupuesto y del límite de tiempo que tú fijes. Vuelves y te encuentras una rama
integrada y revisada, y el registro de todo lo que ha pasado. [Por qué la fábrica](why-the-factory-es.md)
explica cuándo merece la pena.

Los tres clientes comparten los planes. Detén la ejecución antes de cambiar de cliente. [Codex CLI](../codex-6-es.md) requiere aceptar un coste sin medición monetaria.

## El recorrido

| Página | Con qué te quedas |
| --- | --- |
| [Curso interactivo](https://javiarmesto.github.io/ALDC-AL-Development-Collection/course/?lang=es) | Diez módulos con ejercicios y una práctica, y una versión para agentes IA |
| [Tu primer requisito](first-steps-es.md) | El método de principio a fin, sobre un ejemplo, en el taller y en la fábrica |
| [Pasar desde Copilot Chat](from-copilot-chat-es.md) | Cómo traer un proyecto 5.3.0 sin perder su historia |
| [Por qué el plugin](why-the-plugin-es.md) | Por qué el trabajo nuevo está allí, y por qué menos agentes hacen mejor el mismo trabajo |
| [Por qué la fábrica](why-the-factory-es.md) | Qué cambia cuando el orden y los límites no dependen del modelo |

Cuando necesites cada opción con detalle, están las páginas de referencia:
[instalación](../start-es.md), [paso desde la 5.3.0 (EN)](../migrate-from-5.3.md),
[tres clientes en un repositorio (EN)](../two-hosts.md), [BCQuality (EN)](../bcquality.md) y la
[guía del plugin](../preview-6-2-es.md).
