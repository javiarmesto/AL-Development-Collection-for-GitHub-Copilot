# CRONUS-042 · Comparación de las fábricas ALDC

17 de diciembre de 2026 · Windows · ALDC 6.0.16, piloto local · Barista Incidents 1.0.0.0

**Copilot CLI completó la fábrica en 16 min 02 s y Claude Code en 24 min 34 s. Codex detectó una condición que impide dar por resuelto el caso de Alice.** El contador excluye los estados correctos, pero la página no fija el técnico del usuario conectado. Las tres soluciones necesitan comprobar ese vínculo antes de una entrega a producción.

La diferencia en la lectura de BCQuality quedó corregida, de un dominio verificable a cinco. La variante final de Codex vuelve a los seis archivos previstos y pasa los nueve controles técnicos, igual que Claude y Copilot. La validación del ticket mantiene bloqueado REQ-01. El informe de bloqueo se generó aparte con el rol reporter de GPT-6.1 Sol, ya que el flujo normal omite el informe de éxito al bloquearse. Esa llamada adicional queda fuera de las duraciones de fábrica y se registra en informe-bloqueo.json.

**Recomendación.** Mantener los permisos directos de la especificación, añadir una decisión de diseño para el vínculo usuario–técnico y repetir la aceptación en dos sesiones. Incluir en la verificación de comentarios el autor, la fecha y la incidencia. No presentar el cierre de Claude o Copilot como prueba de que el contador funciona en Business Central.

## Qué se midió

| Ejecución | Cierre | Tiempo | Llamadas | Roles | Tokens de salida | Dominios | Controles |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Claude Code | Finalizada | 24 min 34 s | 32 | 10 | 121.770 | 5/5 | 9/9 |
| Copilot CLI | Finalizada | 16 min 02 s | 19 | 10 | 51.263 | 5/5 | 9/9 |
| Codex inicial | Bloqueada | 20 min 59 s | 16 | 9 | 32.307 | 1/5 | 9/9 |
| Codex tras corregir la lectura | Bloqueada | 32 min 30 s | 21 | 9 | 58.615 | 5/5 | 8/9 |
| Codex desde la integración | Bloqueada | 13 min 35 s | 11 | 5 | 32.039 | 5/5 | 9/9 |

Se cuenta cada invocación aislada de un rol, incluidos los reintentos. Un rol puede hacer varias peticiones al modelo. El tiempo transcurre desde el arranque hasta el fin de la retrospectiva, con las pausas para reanudar. Las ejecuciones compartieron equipo y se solaparon. Es un caso por configuración, con modelos distintos. Los tiempos orientan sobre esta prueba y no predicen el rendimiento general.

La última fila repite la revisión y el cierre en otra copia del commit `5110cfa` de la segunda ejecución de Codex, antes de la refactorización de permisos. Reutiliza investigación, consultas, decisiones y tickets integrados. Se mide aparte para evitar contar dos veces el mismo trabajo. Cada fila conserva su propio historial. Se usa el último dictamen de cada ejecución.

Claude Code 2.1.302 ejecutó Sonnet 5.5 y registró 6,02 USD a tarifa de lista. Copilot CLI 1.0.127 ejecutó Sonnet 5.5 y registró 282,41 créditos de IA. Codex CLI 0.160.0 ejecutó GPT-6.1 Sol con esfuerzo medio y sin importe en USD informado. Estas unidades no permiten ordenar los tres por precio.

## Revisión de la especificación y validación del ticket

| Ejecución | Revisión final | REQ-01 · contador | REQ-02 · comentarios | Puntos fuera de los REQ |
| --- | --- | --- | --- | ---: |
| Claude Code | APPROVED | parcial | parcial | 3 |
| Copilot CLI | APPROVED | cubierto | cubierto | 1 |
| Codex inicial | FAILED | Sin informe válido | Sin informe válido | — |
| Codex tras corregir la lectura | APPROVED | contradicho | parcial | 5 |
| Codex desde la integración | APPROVED | contradicho | parcial | 5 |

Los puntos adicionales del validador dependen de cómo agrupe la documentación, las pruebas manuales, el registro de cambios y otros compromisos del ticket. El dictamen de revisión comprueba la especificación. La validación también vuelve al texto original. Ninguno acredita que se hayan ejecutado pruebas en un servidor.

- **Claude Code.** La protección de escritura de la carpeta de planes bloqueó el corte y después la persistencia del informe. Dos reanudaciones conservaron el trabajo anterior. Un lector de bloques guardó únicamente las rutas permitidas con el texto devuelto por el modelo. Claude usó CurrPage.Update() y consideró parciales ambos requisitos por falta de prueba ejecutada.
- **Copilot CLI.** El corte necesitó un reintento. Los dos requisitos recibieron el dictamen de cubiertos a partir del código. Usó CurrPage.Update(false), igual que Codex. Claude y Copilot comprobaron el texto vacío con DelChr en los extremos. Codex eliminó espacios en la expresión de comprobación. Los tres pasan el texto original al procedimiento.
- **Codex inicial.** El adaptador heredaba instrucciones que prohibían usar el único lector local disponible para algunos roles. La consulta de seguridad falló. Solo se pudo verificar un dominio. La revisión falló por evidencia insuficiente y el validador indicó que no podía leer el proyecto. El proceso se detuvo antes del informe final pese a haber compilado y superado los nueve controles.
- **Codex tras corregir la lectura.** Una nueva ejecución desde la semilla recuperó la consulta de seguridad y los cinco dominios. La revisión de seguridad propuso extraer permisos compartidos. El integrador añadió BRI-EXECUTE 50926, no asignable, y lo incluyó en BRI-USER y BRI-ADMIN. El revisor aceptó la equivalencia y confirmó la recomendación como resuelta. La comparación estricta da 8/9 porque la sección 6 pide agregar la línea directamente a ambos conjuntos. La comprobación complementaria de permisos expandidos coincide. El validador detectó además el problema de identidad. La corrección intentó modificar AC-01, pero no aportó el vínculo entre usuario y técnico. Esos cambios de criterio quedan fuera del parche AL y se documentan aparte.
- **Codex desde la integración.** La revisión se repitió sobre los seis archivos originales con los límites de alcance y las reglas de lectura actualizados. Se conserva el hallazgo de la ejecución intermedia como propuesta de diseño independiente.

## Correcciones en el plugin

1. El adaptador traduce las instrucciones de lectura de Claude al terminal de Codex. Mantiene el aislamiento de solo lectura y prohíbe ejecutar código del proyecto, herramientas de recuperación, red y escrituras en esos roles.
2. La fábrica distingue entre ausencia de información aplicable, fallo de consulta y respuesta sin referencias. Conserva el motivo del proveedor o validador fallido. El control de cierre reconoce la aprobación con recomendaciones del contrato compartido y sigue bloqueando hallazgos mayores, revisiones fallidas y validaciones contradictorias.
3. En Codex, el integrador recibe la especificación y los límites de la corrección. La fábrica detiene una corrección que afecte rutas AL ajenas a las integradas antes de confirmarla en Git. También bloquea cambios del integrador en la especificación y los criterios. Deja los archivos disponibles para inspección. El control de integridad de los criterios se añadió después de iniciar las dos repeticiones que intentaron modificar AC-01 y se comprobó mediante regresión local.
4. Se corrige la trazabilidad cuando el modelo devuelve un total y una fila por criterio. Solo se recuperan los identificadores si la revisión está aprobada y completa, los totales cuadran y cada fila tiene evidencia distinta por identificador. Se conservan las matrices originales y la relectura independiente. Las dos ejecuciones posteriores al primer fallo propusieron alterar el alcance de AC-01 después de la revisión. Esas propuestas no equivalen a una nueva aprobación.
5. Se probaron un objeto de permisos adicional, la alteración de criterios, las lecturas sin herramienta Read, la falta de despacho del proveedor y los dictámenes con recomendaciones y hallazgos mayores.

El commit de código 6fa1f83 contiene las correcciones. Se ejecutaron 107 pruebas de regresión de fábrica, integración, tickets y superficies de Claude y Codex sobre la versión final. Las 107 pasaron. También pasaron seis comprobaciones específicas de BCQuality y dos pruebas con el cliente real y un servidor local de respuestas simuladas. Se verificó la instalación del paquete en un perfil temporal de Codex. Los modelos reales se ejecutaron por etapas durante el diagnóstico. La última protección de criterios y la recuperación de trazabilidad se validaron localmente, sin volver a facturar una fábrica completa.

## Control independiente y riesgos

Se compararon los archivos con la semilla y se compiló cada variante con alc y CodeCop. Los controles cubren fórmula, texto de ayuda, contadores que deben conservarse, diálogo 50925, acción, guardas de cancelación y blanco, retirada del mensaje, permisos y compilación con identificadores válidos y la codeunit sin modificar. El verificador es específico de esta versión de Barista. La semilla obtuvo 2/9 y una advertencia AA0137. Todas las variantes compilaron con cero errores y cero advertencias. Persisten mensajes informativos sobre espacios de nombres.

Los tres cambios de aplicación parten del mismo commit de FactoriaBarista7. La copia de trabajo habitual no participó en las ejecuciones. Los dos tickets se implementaron en paralelo y se integraron localmente. La evidencia incluye trazas de los roles, parches de aplicación y la propuesta de modificación del criterio por separado. El campo Tests de las matrices originales cuenta casos listados. La ejecución figura como not-run.

**El riesgo más importante es el filtro por agente.** Assigned To contiene el código de BRI Support Technician. Alice figura como DEMO-T001. El OnOpenPage original calcula los contadores sin inicializar User ID Filter. No se encontró una relación unívoca aprobada entre la cuenta de Business Central y ese código. Copiar UserId() o deducirlo de un nombre podría mezclar incidencias. Se necesita una correspondencia verificable y una regla para cuentas sin correspondencia o con duplicados.

La rutina de comentarios existente asigna número de incidencia, tipo, fecha, hora y usuario. Hay que comprobar en una empresa de prueba el contador con dos técnicos, el guardado con refresco del FactBox y la cancelación o entrada en blanco. La decisión DEC-01 excluye tests AL automatizados. La revisión de BCQuality fue por dominios. Quedan fuera la certificación completa, una auditoría separada del pipeline y el despliegue.

## Cómo repetir la comparación

- Usar copias independientes de FactoriaBarista7 en dd51c4fcd7868f10fb3000c419e6efa50afdf38c, rama base main, símbolos BC 28 y el mismo ticket Requerimientos/TICKET-CRONUS-2026-042.md con su especificación aprobada. Inicializar ALDC en cada proyecto y preparar el directorio tickets del plan.
- Configurar el paquete compartido en ALDC_ROOT, BCQUALITY_HOME 1.9.0, ALDC_VERIFY_ROOT 0.4.2, ALDC_VERIFY_ALC y los ejecutables CLAUDEBIN, COPILOTBIN y CODEXBIN. Se usaron dos implementadores concurrentes, una hora por ejecución, revisión de cinco dominios y tres consultas. Para Claude y Copilot se limitaron las herramientas. En Codex se inhabilitaron las versiones globales de ALDC y BCQuality solo en los hijos y se cargaron los contratos de la distribución evaluada.
- El paquete de evidencias incluye run.cjs para lanzar los roles reales en carpetas claude, copilot y codex junto al script. Requiere perfiles autenticados y consume cuota. Usar copias limpias en un directorio diferente del de las evidencias. La versión incluida contiene la corrección de persistencia del informe de Claude. El resultado de cada modelo puede variar.
- Dentro de las carpetas de cada variante, cada cambios.patch se aplica por separado a la semilla. Comprobar primero con git apply --check y después ejecutar git apply en la copia de prueba. Los archivos .app son alternativas con la misma identidad. Instalar solo en un entorno de prueba y de uno en uno. Para verificar las copias sin inferencia, usar node build.cjs seguido de sus nombres de carpeta. El registro de cambios y los pasos manuales se incluyen fuera de la aplicación porque la especificación los excluye del parche.
