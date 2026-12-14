# Tu primer requisito

[English](first-steps.md) · [Aprende ALDC 6.0](index-es.md)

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

En **Claude Code**:

```bash
claude plugin marketplace add microsoft/BCQuality
claude plugin marketplace add javiarmesto/ALDC-AL-Development-Collection
claude plugin install aldc@aldc-marketplace
```

En **GitHub Copilot CLI**, que no instala las dependencias por su cuenta:

```bash
copilot plugin install javiarmesto/ALDC-AL-Development-Collection:claude-plugin
copilot plugin install javiarmesto/aldc-verify-plugin
copilot plugin marketplace add microsoft/BCQuality
copilot plugin install bcquality@bcquality
```

Abre el anfitrión en la carpeta del proyecto y ejecuta `/aldc:al-initialize`. Antes de escribir
nada te enseña lo que va a escribir: las reglas de AL que seguirán tus agentes, una memoria del
proyecto y un pequeño bloque en `CLAUDE.md`. Nunca borra nada. A partir de aquí, cada requisito
vive en su propia carpeta dentro de `.claude/plans/`, de modo que cualquier sesión, en cualquiera
de los dos anfitriones, puede retomar lo que dejó otra.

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

Aprueba la especificación y habrás asumido un compromiso que el resto del proceso tiene que cumplir.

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

```bash
node <carpeta del plugin>/tools/factory/factory.js credit-check --project . --host claude
```

En Copilot CLI, usa `--host copilot`. La fábrica ejecuta los mismos roles, uno tras otro, dentro de
un presupuesto, un límite de tiempo y un número de reintentos. Si algo la detiene, deja escrito el
motivo en `blocked.md`; vuelve a lanzar el mismo comando y seguirá desde donde se quedó.

En los dos casos terminas con la rama `aldc/credit-check` y un informe final. El informe incluye
una lista breve de las áreas que una persona debería revisar a mano. La última decisión, fusionar,
es tuya.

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
[Por qué la fábrica](why-the-factory-es.md). Si trabajas con los dos anfitriones, lee
[Using both hosts in one repository](../two-hosts.md).
