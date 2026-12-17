# Barista BRI-043 · Tres asistentes, un mismo cambio en AL

17 de diciembre de 2026 · ALDC 6.0.16 con el adaptador de Codex en pruebas · Windows

**Claude Code y Codex entregaron una extensión que compiló sin errores ni avisos.** Copilot CLI también compiló y añadió un aviso por el icono de la acción. Claude fue el más rápido. Codex fue el único que actualizó de forma explícita la disponibilidad de la acción cuando cambia la categoría. Faltan pruebas en un servidor de Business Central para confirmar el comportamiento de la ficha y las transacciones.

## Condiciones del ensayo

Usé el [requisito BRI-043](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/scripts/fixtures/barista/BRI-043.md) en tres copias de Barista Incidents, versión 1.0.0.0, extraídas del commit `5046d1397e8b5dcd26afdd8734d432d82a2402b2` de FactoriaBarista7. Las tres partieron de los mismos 26 archivos AL, el mismo `app.json` y los cinco paquetes de símbolos BC 28.0 de esa revisión. La exportación de Windows dejó las fuentes en CRLF. Verifiqué el mismo árbol Git inicial de `src` en las copias (`0387d266a60bf721edd697a1a7c9874ffeaa25a3`).

A cada cliente le pedí implementar el escalado a prioridad crítica y su registro de auditoría. El mismo texto limitó la edición a tres archivos. Cada cliente ejecutó el rol implementador en una sesión nueva con un modelo real. El evaluador reservó la compilación, CodeCop y las pruebas para después de la respuesta. Ningún modelo recibió la solución de otro. Se excluyeron la ejecución de BCQuality, la publicación y la delegación. Las instrucciones propias de cada cliente y el contexto de su cuenta pueden variar.

| Cliente | Modelo | Tiempo de la entrega | Tokens de salida | Líneas añadidas / retiradas | Errores / avisos |
| --- | --- | ---: | ---: | ---: | ---: |
| Claude Code 2.1.302 | Sonnet 5.5 | 52,36 s | 4.480 | 63 / 0 | 0 / 0 |
| Copilot CLI 1.0.127 | Sonnet 5.5 | 72,02 s | 3.322 | 61 / 0 | 0 / 1 |
| Codex CLI 0.160.0, primera entrega con acceso al proyecto | GPT‑6.1 Sol | 159,25 s | 5.953 | 92 / 19 | 0 / 0 |
| Codex CLI 0.160.0, repetición desde cero | GPT‑6.1 Sol | 103,78 s | 3.126 | 72 / 0 | 0 / 0 |

El tiempo de cada proceso incluye el arranque y el acceso a herramientas. Se excluyen la preparación, los intentos fallidos y la compilación externa. Es una muestra por condición. Influyen el modelo, la caché y el cliente. La repetición de Codex tardó 55,47 s menos y siguió siendo la más lenta. Los datos no permiten atribuir el ahorro a un cambio concreto ni generalizarlo a otros encargos.

Claude informó de 0,191742 USD a precio de lista. Copilot informó de 16,19548 créditos de IA y una solicitud premium. Codex informó de 268.711 tokens de entrada, incluidos 233.068 en caché, en la repetición. Su CLI no proporcionó un importe. Las unidades no permiten ordenar los tres por coste facturado.

## Qué cambió en cada solución

| Comprobación | Claude Code | Copilot CLI | Codex final |
| --- | --- | --- | --- |
| Solo el enum, el codeunit y la ficha solicitados | Sí | Sí | Sí |
| Lista cerrada de cuatro estados y tres prioridades, número obligatorio | Sí | Sí | Sí |
| Regla compartida, error antes de escribir, `Validate` y un `Modify(true)` | Sí | Sí | Sí |
| Un `InsertComment` con tipo 4 y ambas prioridades, sin `Commit` | Sí | Sí | Sí |
| Acción promovida, `Enabled` dinámico y `CurrPage.Update(false)` al escalar | Sí | Sí | Sí |
| Navegación y prioridad directa | `OnAfterGetRecord` y `OnValidate` | `OnAfterGetRecord` y `OnValidate` | `OnAfterGetCurrRecord` y `OnValidate` |
| Cambio indirecto de prioridad por categoría | Sin actualización explícita | Sin actualización explícita | `OnValidate` en categoría |
| Icono | `Warning` | `Priority` genera AL0482 | Sin icono explícito |
| Aplicación de pruebas independiente | Compila | Compila | Compila |

La tabla resume inspección de los cambios y resultados del compilador. La tabla `BRI Incident` asigna la prioridad por defecto de la categoría durante su validación. En Claude y Copilot la actualización de la acción en ese caso depende del ciclo de refresco de la página. El ensayo no demuestra un fallo en ejecución. La solución de Codex añade un control directo para ese caso.

El compilador AL 18.0.43.1464 con CodeCop produjo 26 mensajes informativos AA0247 sobre espacios de nombres ya presentes en la semilla. Las tres entregas conservaron los 26. El único aviso nuevo fue AL0482 en la línea 260 de la ficha de Copilot. El control local `check-codex.js --base HEAD` y la comprobación de espacios con Git configurado para CRLF pasaron en las tres.

## Incidencias de arranque y correcciones

- Claude no encontró el rol hasta resolver la dependencia del plugin BCQuality. Se habilitó su carga solo para esa invocación. La opción de proyecto mantuvo desactivada la consulta de conocimiento. Claude y Copilot cargaron `aldc:al-implementer` con `--plugin-dir`.
- El modelo configurado `gpt-6.3-astra` fue rechazado por la cuenta de Codex. Elegí explícitamente `gpt-6.1-sol` del catálogo disponible para las ejecuciones posteriores. El adaptador ahora conserva el motivo del rechazo frente a mensajes de otros servicios. No cambia de modelo automáticamente. Se puede seleccionar uno por proceso con `ALDC_FACTORY_MODEL`.
- El primer turno válido de GPT terminó con código 0 y sin cambios. PowerShell había fallado dos veces al iniciar el entorno de ejecución de Desktop desde la CLI independiente. El adaptador separa el entorno hijo, conserva la política de aislamiento y detecta si queda sin resolver el error de arranque. Reproduje ambos fallos originales con sus eventos JSONL. Ahora ambos devuelven un resultado fallido.
- Codex ejecutó el contrato, las reglas y el adaptador de la rama mediante `codex exec --ephemeral --sandbox workspace-write`. Desactivé la copia 5.0.3 solo para ese proceso. Se probó la vía de la fábrica para un rol, sin ejercitar el catálogo interactivo ni los hooks de confianza.
- La primera entrega de Codex corrigió por sí misma la sangría antes de acabar, pero dejó los tres archivos con saltos mezclados. Al repetir el parche sobre una copia de la semilla, el nuevo corrector conservó todo el contenido y eliminó 19 bajas ficticias del diff. Solo normaliza archivos AL registrados, limpios al inicio, con estilo uniforme y una actualización confirmada por la CLI. El segundo modelo conservó CRLF directamente. El corrector no tuvo que reescribir los archivos.
- Se añadieron pruebas de regresión para el entorno de Windows, errores de CLI y conservación de finales de línea. Pasaron 88 pruebas de superficie, fábrica e integración, con compilación AL activada.

## Cómo comprobar los parches

En el paquete de evidencias cada parche se aplica por separado a una copia limpia de la semilla indicada. Usa los archivos `src` y `app.json` del proyecto y sus propios símbolos. El script [Verify.ps1](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/scripts/fixtures/barista/Verify.ps1) compila la aplicación con CodeCop y una aplicación de pruebas independiente. Requiere PowerShell, el compilador AL y los cinco paquetes de Microsoft. El directorio de resultados debe ser nuevo.

```powershell
git -C $proyecto apply --check --ignore-space-change $parche
git -C $proyecto apply --ignore-space-change $parche
& ./scripts/fixtures/barista/Verify.ps1 -Project $proyecto -Alc $compilador
```

El proyecto [Test](https://github.com/javiarmesto/ALDC-AL-Development-Collection/tree/main/scripts/fixtures/barista/Test/) incluye cuatro pruebas. Cubren las 28 combinaciones de estados y prioridades, el número vacío y dos valores de extensiones, el escalado y su repetición, el rechazo de una incidencia cerrada y la activación de la acción desde la ficha. Las pruebas se compilaron contra cada paquete. **No se ejecutaron en Business Central**. No había un servidor local ni un ejecutor de pruebas configurado para la semilla. No se conectó ni publicó nada en un tenant.

La evidencia acredita este cambio en modo directo. La fábrica completa con modelos reales, la revisión certificada y el comportamiento en una sesión interactiva de cada cliente quedan fuera de la comparación.
