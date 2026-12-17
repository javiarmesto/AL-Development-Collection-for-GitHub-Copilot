# Revisión de artículos de BCQuality en ALDC

La fábrica de ALDC utiliza el mismo control para Claude Code, Copilot CLI y Codex. Se aplica a la selección de artículos de ALDC durante la revisión de los cambios en AL. Los informes que emite BCQuality por dominio se conservan por separado. La revisión certificada tiene su propio procedimiento.

## Qué se comprueba

1. **Selección.** ALDC elige los artículos relevantes para los archivos modificados. Los agrupa por dominio y divide cada dominio en lotes independientes. Ningún lote mezcla dominios. La selección puede incluir dominios fuera del límite de consultas al proveedor.
2. **Contenido.** El ejecutor lee los bytes UTF-8 de cada artículo desde la instalación resuelta. Comprueba la ruta, conserva versión, tamaño y SHA-256 e incorpora el texto completo a la petición del lote. Un artículo ausente, repetido o demasiado grande detiene el control.
3. **Código.** El ejecutor identifica líneas del cambio y declaraciones de los archivos afectados. Cada referencia incluye la ruta, el número de línea y el texto real, y queda asociada al commit y a la huella de la entrega. El revisor de cada lote recibe esas referencias junto al texto de los artículos. La revisión técnica del conjunto sigue a cargo del revisor independiente.
4. **Decisión.** Cada artículo requiere un estado, una cita literal del cuerpo, una referencia de código y una justificación técnica. Los estados permitidos son `applied`, `not-applicable` y `dismissed`. El último indica que el revisor considera aplicable la regla y justifica una excepción. El título del artículo y los metadatos de cabecera quedan fuera de la comprobación de citas. Se normalizan los espacios. El modelo recibe un objetivo de 24 a 150 caracteres. El validador admite de 18 a 200 para tolerar diferencias en el recuento.
5. **Reintento.** Si un lote incumple el contrato se devuelve el error y se permite un segundo intento con el texto completo. Un segundo fallo impide el cierre. Los límites de gasto y tiempo de la fábrica se siguen aplicando.
6. **Cierre.** El ejecutor añade al informe técnico las decisiones comprobadas. Los hallazgos graves pasan al control de revisión. Una corrección que cambie el commit o el contenido de la entrega requiere evidencia nueva. La validación funcional contra el encargo original sigue siendo obligatoria en los planes trazables.

## Archivos de evidencia

En la carpeta del plan, `<req>-article-review.json` identifica la selección y sus huellas, la versión del proveedor, las referencias de código, los lotes, los intentos y las decisiones aceptadas. Solo se guardan las citas y las huellas en el informe. La versión 2 también sella las decisiones aceptadas por lote y conserva la evidencia sustituida en `article-history/<sha256>.json`. La versión 1 permite verificar el ensayo inicial en el que un lote podía reunir artículos de dominios contiguos. El campo `ok` indica que la selección se ha documentado y verificado. Un resultado positivo es compatible con hallazgos graves o con el cierre bloqueado por el requisito original.

El informe `<req>-review-final.json` contiene las decisiones en `review.bcquality.articles` y el enlace por huella en `review.bcquality.selectionEvidence`. El archivo `<req>-bcquality-review.json` contiene la ejecución del proveedor por dominios. La existencia de ese archivo por sí sola no acredita que se hayan suministrado los artículos seleccionados.

## Uso

El control se ejecuta dentro de la fábrica con BCQuality disponible y una selección activa. El comando de revisión aislada `factory.js <req> --step review` también devuelve `articleReview` al obtener evidencias. La configuración `bcquality.articleParallel` en `crew.json` permite ajustar las sesiones simultáneas. El valor predeterminado es tres y el máximo es seis. Un lote contiene hasta ocho artículos completos del mismo dominio. El presupuesto es de 17 600 caracteres por lote contando rutas, comillas adicionales y separadores estimados. Las referencias de código tienen un límite independiente de 5 700 caracteres. Si la evidencia supera el límite, el ejecutor detiene la revisión de ese alcance en lugar de recortar un artículo.

Para una revisión interactiva, después de guardar el informe técnico y antes de validar el requisito, el conductor vincula las decisiones verificadas. En una ejecución completa el propio ejecutor realiza esta operación.

```powershell
$control = Join-Path $aldc 'tools/factory/articles.js'
node $control bind cronus-042 .
```

Para verificar la evidencia existente sin llamar a un modelo, utiliza la misma instalación de BCQuality y la copia original del proyecto.

```powershell
node $control verify cronus-042 .
```

## Interpretación y límites

[Resultados y prueba por dominios de CRONUS-042](cronus-042-articulos.md)

Las huellas locales permiten detectar cambios de contenido. La cita demuestra correspondencia textual con la regla y la referencia corresponde a una línea de AL. Estos controles no miden la atención del modelo, no garantizan la pertinencia semántica de la explicación y no sustituyen la aceptación en Business Central.

La ejecución envía los artículos y las referencias de AL al modelo del anfitrión elegido. Los lotes añaden llamadas y consumo. En entornos con límites estrictos conviene tener en cuenta el coste y el tiempo de una segunda revisión después de corregir código. ALDC no necesita modificar los artículos de BCQuality.
