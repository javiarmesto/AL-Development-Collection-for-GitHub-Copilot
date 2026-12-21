# Tu primer requisito

[English](first-steps.md) · [Aprende ALDC 6.2](index-es.md)

La mejor forma de entender ALDC es verlo trabajar sobre algo concreto. En esta página llevamos un
requisito desde una frase hasta una rama revisada:

> *Ventas pide que no se pueda lanzar un pedido de venta si el cliente supera su límite de crédito,
> salvo que lo apruebe un responsable.*

Parece poca cosa. Toca el registro estándar, los datos del cliente, los permisos y la pantalla del
usuario. Justo el tipo de cambio en el que una respuesta rápida de un modelo puede fallar sin que
nadie lo note.

## Prepara el terreno

ALDC aporta el método y los agentes. Tu proyecto aporta el resto: un proyecto AL con `app.json` y
sus símbolos, un sandbox de Business Central, Node.js 20+, Git y un compilador de AL. Después,
instala el plugin en el anfitrión que uses.

Sigue la [instalación de la versión 6.1](../preview-6-2-es.md) para tu cliente. En Claude Code o Copilot CLI, revisa los cambios de `/aldc:al-initialize`. En [Codex CLI](../codex-6-es.md), revisa la inicialización y los permisos. Los comandos de rol que aparecen a continuación son ejemplos de Claude Code y Copilot CLI. En Codex, solicita la misma tarea al perfil correspondiente. Los tres comparten `.claude/plans/`.

## Primer paso: entender antes de construir

Empieza por el arquitecto.

```
/aldc:architect
```

Pega el requisito. El arquitecto no escribe código. Se pregunta qué hace ya Business Central: hay
un control de límite de crédito estándar, hay eventos al lanzar un pedido a los que suscribirse,
hay patrones de aprobación. Propone un diseño que los amplía en lugar de pelearse con ellos y lo
deja en `credit-check.architecture.md`.

Es el primer momento que te pertenece. Léelo. Discútelo. Apruébalo solo cuando sea el diseño que
defenderías.

## Segundo paso: convertir el diseño en un compromiso

```
/aldc:spec
```

La especificación es donde lo difuso se vuelve comprobable. «No se puede lanzar» pasa a ser una
serie de criterios de aceptación que se pueden verificar uno a uno: qué error ve el usuario, quién
cuenta como responsable, qué pasa con los pedidos ya lanzados. Cada cosa que pidió el solicitante
queda enlazada con los criterios que la demuestran, para que nada de lo que pidió el negocio se
pierda por el camino.

Guarda el original junto al borrador. [Comprueba la cobertura](../control-previo-especificacion-es.md) y resuelve las omisiones antes de aprobar.

## Tercer paso: repartir el trabajo

```
/aldc:tickets credit-check
```

La especificación aprobada se reparte en tickets pequeños y completos: uno para el control al
lanzar, otro para la aprobación del responsable, otro para los permisos. Cada ticket recibe su
propio rango de identificadores de objeto, y una comprobación confirma que todos los criterios
están cubiertos y que ningún ticket pisa a otro. Así, los tickets independientes se pueden
construir a la vez.

## Cuarto paso: construir, en el taller o en la fábrica

**En el taller**, el director de orquesta guía la construcción y se detiene contigo en cada punto de
control:

```
/aldc:conduct credit-check
```

Investiga el código, construye los tickets en paralelo, cada uno en su propia copia del
repositorio, los integra, compila y lanza una revisión independiente contra tu especificación y
contra las buenas prácticas de Business Central. Ves cada resultado y apruebas el paso siguiente.

**En la fábrica**, entregas la especificación aprobada y la dejas trabajar:

En Bash, apunta `ALDC_ROOT` a la carpeta `claude-plugin` extraída y ejecuta el comando desde tu proyecto de prueba.

```bash
node "$ALDC_ROOT/tools/factory/factory.js" credit-check --project . --host claude
```

En Copilot CLI usa `--host copilot`. Para [Codex CLI](../codex-6-es.md), revisa el aviso de coste antes de usar `--host codex --budget unmetered`. Resuelve la causa del bloqueo en `blocked.md` antes de reanudar.

Antes de aceptar la rama, [comprueba la entrega](../control-coherencia-es.md) y revisa las pruebas manuales pendientes. Tú decides si fusionas los cambios.

## Cuando el cambio es pequeño

No todos los cambios necesitan el viaje completo. Para corregir un texto o añadir un campo:

```
/aldc:develop
/aldc:review
```

El primero implementa y compila; el segundo revisa el cambio en un contexto aparte, como lo haría
un compañero, antes de que lo des por bueno. Cuando solo quieres mirar, `/aldc:audit` revisa código
existente y `/aldc:triage` va de un síntoma a un diagnóstico. Ninguno de los dos toca el código.

## Lo que acabas de aprender

No has escrito AL y en ningún momento te has quedado fuera. Aprobaste un diseño, una especificación
y un reparto. Los agentes hicieron la investigación, el código y las revisiones. Los ficheros de
`.claude/plans/` cuentan la historia completa a quien la pida más adelante, incluido tú dentro de
seis meses.

Lo siguiente: si tu equipo ya trabaja con ALDC en VS Code, lee
[Pasar desde Copilot Chat](from-copilot-chat-es.md). Si quieres saber cuándo elegir la fábrica, lee
[Por qué la fábrica](why-the-factory-es.md). Si trabajas con varios clientes, lee
[Usar tres clientes en un repositorio (EN)](../two-hosts.md).
