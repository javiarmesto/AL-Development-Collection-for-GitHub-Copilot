# Primeros pasos con el plugin

[English](first-steps.md) · [Aprende ALDC 6.0](index-es.md)

Esta página te lleva desde cero hasta un primer requisito con el plugin `aldc` 6.0.16, en Claude
Code o en GitHub Copilot CLI, en modo interactivo y con la fábrica.

## Antes de empezar

ALDC aporta el método, los agentes y las comprobaciones. No aporta Business Central ni las
herramientas de AL. Necesitas:

- Un proyecto AL con `app.json` y sus símbolos en `.alpackages`, y un sandbox de Business Central
  para todo lo que publiques o pruebes.
- Node.js 20+ y Git en el `PATH`.
- Un compilador de AL: `alc.exe` de la extensión AL Language (Windows) o la herramienta `al` de
  dotnet.
- Claude Code 2.1.278 o posterior, o GitHub Copilot CLI (el repositorio recoge ejecuciones con la
  1.0.124 y la 1.0.125).
- Python 3.9+ solo si quieres Doctor.

## 1. Instala el plugin

El plugin depende de otros dos: **aldc-verify** (compilación y analizadores) y **bcquality**
(el conocimiento BCQuality de Microsoft).

**Claude Code** instala las dependencias por ti. Añade antes el marketplace de BCQuality:

```bash
claude plugin marketplace add microsoft/BCQuality
claude plugin marketplace add javiarmesto/ALDC-AL-Development-Collection
claude plugin install aldc@aldc-marketplace
```

Reinicia Claude Code. `/plugin` muestra `aldc` 6.0.16.

**GitHub Copilot CLI** no instala las dependencias de un plugin, así que instala los tres:

```bash
copilot plugin install javiarmesto/ALDC-AL-Development-Collection:claude-plugin
copilot plugin install javiarmesto/aldc-verify-plugin
copilot plugin marketplace add microsoft/BCQuality
copilot plugin install bcquality@bcquality
```

`copilot plugin list` muestra `aldc`, `aldc-verify` y `bcquality`. En una misma sesión instala
`aldc` y no `aldc-cli` (los roles de la 5.3.0 para Copilot CLI).

La estimación de preventa y la construcción de agentes de Business Central están en el plugin
opcional `aldc-extras`: `/plugin install aldc-extras@aldc-marketplace` en Claude Code.

## 2. Inicializa el proyecto

Abre el anfitrión en la carpeta del proyecto AL y ejecuta, en cualquiera de los dos:

```
/aldc:al-initialize
```

Primero enseña una vista previa. Después copia nueve reglas de AL por ruta a `.claude/rules/`, crea
`.claude/plans/memory.md` y añade un bloque gestionado al `CLAUDE.md` del proyecto. Nunca borra
nada. Lee sus avisos (`warnings`): señalan ficheros de instrucciones que otro anfitrión también
cargaría y un `plans.root` que no apunta a `.claude/plans`.

Escribe `/aldc:` para ver los comandos. En Claude Code deberías ver 8 agentes, 8 skills de entrada,
5 skills de flujo y 12 skills de conocimiento. La instalación demuestra que el plugin carga; no
demuestra que el proyecto compile ni que Business Central esté accesible.

## 3. Modo interactivo: un rol cada vez

Tú llevas el trabajo y apruebas cada paso. Por defecto, las puertas se detienen y te preguntan
(modo `human`).

| Paso | Comando | Lo que apruebas |
| --- | --- | --- |
| Diseño (complejidad media o alta) | `/aldc:architect` | `<req>.architecture.md` |
| Especificación | `/aldc:spec` | `<req>.spec.md`, con criterios de aceptación y puntos del requisito |
| Corte en tickets | `/aldc:tickets <req>` | Los tickets, comprobados por `tickets.js` (sin ciclos, rangos de ID separados, todos los criterios cubiertos) |
| Construcción | `/aldc:conduct <req>` | Investigación, oleadas de tickets en worktrees de git, integración y revisión final |

Para un cambio pequeño, sáltate la cadena: `/aldc:develop` implementa y compila, y `/aldc:review`
revisa el incremento en un contexto independiente antes de que lo aceptes.

Dos roles nunca tocan el código: `/aldc:audit` (auditoría estática contra BCQuality) y
`/aldc:triage` (de un síntoma a un diagnóstico y una propuesta de arreglo mínimo).

Todo se escribe en `.claude/plans/<req>/`. Una sesión nueva retoma el trabajo desde esos ficheros.

**En Copilot CLI** los comandos son los mismos. El Conductor interactivo, `/aldc:review` y
`/aldc:develop` llaman a los mismos `factory.js --step` que la fábrica y, desde la 6.0.13,
encuentran solos su anfitrión y la carpeta del plugin. Se midió sin conexión con Copilot CLI 1.0.124
en Linux; los roles interactivos no se han ejecutado con los modelos de GitHub.

## 4. Modo fábrica: de una especificación aprobada a una rama revisada

Con la especificación aprobada, la fábrica puede construirla sin nadie de por medio. Necesita git y
debe ejecutarse en la copia de trabajo principal del proyecto.

**Claude Code:**

```bash
node <carpeta del plugin>/tools/factory/factory.js <req> --project . --host claude --verify "<comando de compilación>"
```

**Copilot CLI:**

```bash
node <carpeta del plugin>/tools/factory/factory.js <req> --project . --host copilot
```

`<carpeta del plugin>` es la carpeta `claude-plugin/` de un clon o la copia instalada del plugin (en
Copilot CLI, dentro de `installed-plugins/_direct/`). Sin `--verify`, la fábrica compila con
`aldc-verify` si lo encuentra junto al plugin. El comando de compilación se prueba una vez antes de
lanzar ningún rol.

Lo que obtienes, todo en `.claude/plans/<req>/` y en la rama `aldc/<req>`:

- `factory-run.json`: cada paso, su resultado y su coste.
- `blocked.md` cuando un límite (presupuesto, tiempo, reintentos) o una comprobación detiene la
  ejecución. Vuelve a lanzar el mismo comando para retomarla desde los ficheros.
- El informe final con una lista `signoff`: las áreas de riesgo que una persona debe revisar cuando
  no se ha ejecutado ninguna prueba.
- `retro.md`: propuestas para reglas, skills y `crew.json`. La fábrica nunca las aplica.

Los límites por defecto son 15 USD, 2 horas y 2 reintentos por ticket (`crew.json`, o `--budget`,
`--hours`, `--parallel`). El código de salida 0 indica terminado; 1, bloqueado; 3, fallo de una
herramienta. Las pruebas solo se ejecutan si das `--test` o configuras un ejecutor de pruebas; si
no, se compilan y el informe dice que no se ejecutaron.

La rama la revisas y la fusionas tú. El disparador por etiqueta de incidencia en GitHub es una vista
previa que aún no se ha ejecutado en GitHub.

## 5. Si trabajas con los dos anfitriones

Los dos leen los mismos `.claude/plans/` y `.claude/rules/`. Una especificación aprobada en uno se
puede construir en el otro. Usa la misma versión del plugin en ambos, guarda tus reglas en
`CLAUDE.md` y `.claude/rules/` y no lances nunca un mismo requisito en los dos a la vez. El detalle
y la tabla medida de ficheros de instrucciones: [Using both hosts in one repository](../two-hosts.md).

## Sin medir

- La 6.0.16 en Windows, y la 6.0.16 con un modelo real en cualquiera de los dos anfitriones.
- Los roles interactivos en Copilot CLI con los modelos de GitHub.
- Doctor en Copilot CLI con este plugin.
