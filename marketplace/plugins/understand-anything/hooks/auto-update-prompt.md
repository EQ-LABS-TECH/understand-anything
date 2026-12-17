# Actualización automática del grafo de conocimiento (hook interno)

Actualiza incrementalmente el grafo de conocimiento después de un commit. No solicites confirmación a la persona usuaria.

**Regla de coste:** las actualizaciones que solo contienen eliminaciones, archivos ignorados, artefactos generados o cambios cosméticos no despachan agentes LLM. Las actualizaciones estructurales locales despachan file-analyzer únicamente para los archivos actuales que realmente cambiaron de estructura. Los agentes de arquitectura y tour para todo el grafo solo se ejecutan cuando el plan preparado los solicita.

## Fase 0: preparación y reconciliación determinista

1. Establece PROJECT_ROOT como el directorio de trabajo actual. Resuelve el directorio de datos una sola vez:

   ~~~bash
   UA_DIR="$PROJECT_ROOT/$([ -d "$PROJECT_ROOT/.understand-anything" ] && echo .understand-anything || echo .ua)"
   ~~~

2. Exige que existan UA_DIR/knowledge-graph.json y UA_DIR/meta.json. Si falta alguno, informa que /understand debe crear una línea base y DETENTE.
3. Lee gitCommitHash de meta.json como LAST_COMMIT_HASH y obtiene HEAD_COMMIT mediante git rev-parse HEAD. Si coinciden, informa que el grafo está actualizado y DETENTE.
4. Resuelve PLUGIN_ROOT en este orden: CLAUDE_PLUGIN_ROOT, DEVIN_PLUGIN_ROOT, directorio padre de hooks/ que contiene este archivo (la ruta indicada por el hook; cubre instalaciones Devin sin variable de raíz), y HOME/.understand-anything-plugin. Comprueba que contiene skills/understand/prepare-incremental.mjs. Si no se encuentra, informa el error y DETENTE sin cambiar metadatos.
5. Asegura que Core esté compilado y ejecuta el helper incluido con argumentos parametrizados:

   ~~~bash
   node "$PLUGIN_ROOT/skills/understand/prepare-incremental.mjs" \
     "$PROJECT_ROOT" \
     "$LAST_COMMIT_HASH"
   ~~~

   El helper es la fuente de verdad para git diff --name-status -z, renombrados, espacios, normalización POSIX, reglas actuales de exploración/exclusión, fingerprints estructurales, artefactos generados y actualización selectiva del mapa de imports. No reconstruyas ni filtres sus decisiones. Un commit compuesto únicamente por artefactos generados es un caso generated-artifact-only: no reescribas metadatos ni avances la línea base. Los commits que solo cambian artefactos generados: no reescribas meta.json ni avances la línea base.
6. Lee UA_DIR/intermediate/incremental-plan.json.

   | Acción | Comportamiento requerido |
   |---|---|
   | SKIP | Ejecuta el finalizador. Avanza scan/fingerprints/meta para cambios cosméticos o irrelevantes seguros. Si el commit solo cambia artefactos generados, no avances el commit de referencia, scan-result.json, fingerprints ni meta.json. Informa cero tokens consumidos y DETENTE. |
   | PARTIAL_UPDATE | Continúa con análisis dirigido. |
   | ARCHITECTURE_UPDATE | Continúa con análisis dirigido y después vuelve a ejecutar arquitectura y tour. |
   | FULL_UPDATE | Invoca inmediatamente /understand --full; no parches la línea base incremental. |

7. **Resuelve el idioma de salida guardado.** Lee UA_DIR/config.json. Si contiene outputLanguage, construye LANGUAGE_DIRECTIVE con la plantilla exacta del paso de configuración de idioma de /understand. Este hook no interactúa con el usuario; la preferencia guardada es la única fuente. Nunca vuelvas a detectar el idioma. Si config.json no existe o no contiene outputLanguage, deja LANGUAGE_DIRECTIVE sin definir y omítela del despacho de lecciones.

Finalizador para SKIP:

~~~bash
node "$PLUGIN_ROOT/skills/understand/finalize-incremental.mjs" "$PROJECT_ROOT"
~~~

## Fase 1: análisis dirigido de archivos

Lee filesToReanalyze del plan. Nunca incluye rutas eliminadas, ignoradas, cosméticas o de artefactos generados.

- Si la lista está vacía, no despaches agentes ni crees archivos de lotes. Continúa directamente con la fusión; batch-existing.json ya contiene el grafo depurado. Este es el flujo de eliminaciones sin coste de tokens.
- Si hay archivos, calcula solo los lotes modificados:

  ~~~bash
  node "$PLUGIN_ROOT/skills/understand/compute-batches.mjs" "$PROJECT_ROOT" \
    --changed-files="$UA_DIR/intermediate/changed-files.json"
  ~~~

  Despacha file-analyzer solo para esos lotes, usando agents/file-analyzer.md y el contrato de prompt por lote de la Skill /understand. Incluye previousSymbols para los archivos de cada lote desde incremental-symbol-baseline.json: IDs antiguos, nombres, tipos, rutas, rangos de líneas y contención de clases. Los símbolos existentes que sigan presentes deben superar el filtro de relevancia. Conserva el índice original de cada lote en el nombre de salida. Reintenta una vez un despacho fallido; si vuelve a fallar, DETENTE sin ejecutar el finalizador ni avanzar la línea base.

## Fase 2: fusión

Ejecuta la fusión determinista tanto si hubo análisis como si la lista estaba vacía:

~~~bash
python "$PLUGIN_ROOT/skills/understand/merge-batch-graphs.py" "$PROJECT_ROOT"
~~~

Combina batch-existing.json con los lotes nuevos y recupera imports desde scan-result.json actualizado, incluidos config:, schema:, service: y otros nodos válidos de archivo completo. Exige una salida exitosa y la existencia de assembled-graph.json. Los candidatos fallidos permanecen en disco para diagnóstico.

La fusión ejecuta validate-incremental-symbols.mjs, que compara los símbolos anteriores preservados con el candidato y el código fuente base/actual. Lee incremental-symbol-report.json para obtener recuentos por archivo, IDs/nombres ausentes y clasificaciones still-present/deleted/unknown. Un conjunto de nodos con el mismo tamaño todavía puede haber perdido símbolos. Las eliminaciones confirmadas se permiten; las omisiones still-present o unknown bloquean la publicación.

La fusión también conserva candidatos de aristas normalizados con extremos pendientes de resolución en incremental-edge-candidates.json antes de descartarlos. Cada validación exitosa reconcilia ambos IDs de extremo, incluso en actualizaciones de primera pasada sin reintento y reparaciones donde reaparecen símbolos omitidos. Esta evidencia excluye batch-existing.json y se limpia en una preparación nueva.

Los descriptores actuales de extremos tienen prioridad sobre los alias de la línea base cuando se reutilizan IDs. Durante la reparación, las aristas entrantes se difieren fuera del lote retenido hasta que las identidades originales HEAD se relacionan con los nodos de reemplazo. Así se evita que un ID reutilizado conecte una referencia antigua con otro símbolo.

Si el informe contiene unresolvedFiles, permite como máximo un único reintento de reparación dirigida por ejecución. Una reparación dirigida como máximo por ejecución y prepara el reintento:

~~~bash
node "$PLUGIN_ROOT/skills/understand/prepare-symbol-retry.mjs" "$PROJECT_ROOT"
~~~

Despacha únicamente batches[] de incremental-symbol-retry.json, con files, batchIndex, batchImportData, neighborMap, previousSymbols y missingSymbols. Utiliza el prompt habitual de file-analyzer y vuelve a analizar completamente cada archivo afectado. El helper conserva los demás resultados fusionados en batch-0.json, elimina los nodos y aristas salientes afectados y limpia fragmentos numéricos anteriores. Las aristas entrantes actuales de otros archivos permanecen como candidatas hasta que la fusión reconcilie sus destinos de reemplazo y descarte referencias colgantes. Vuelve a ejecutar la fusión después de esta reparación única. Nunca pegues nodos o aristas semánticas antiguas en el candidato. El intento queda registrado para los commits base/head, incluso si se repite prepare.

Si falla el helper, el despacho de reparación o la segunda fusión, DETENTE con los diagnósticos y deja knowledge-graph.json, fingerprints.json y meta.json sin cambios. Los demás fallos de fusión sin archivos no resueltos elegibles también detienen el proceso.

Los lenguajes sin parser estructural determinista (incluidos .sh, .ps1 y .bat) no pueden confirmar automáticamente símbolos eliminados. Los callables sin contención explícita de clase también requieren verificación de identidad de código fuente cuando sus IDs/nombres no cambian, independientemente de que se hayan emitido nodos de clase. Estos casos permanecen unknown y requieren investigación manual o soporte del parser. No utilices inspección LLM suplementaria ni expresiones regulares para omitir esta puerta de validación.

No despaches assemble-reviewer ni graph-reviewer para actualizaciones automáticas.

## Fase 3: arquitectura y tour condicionales

- Para PARTIAL_UPDATE, no despaches ninguno de los dos agentes. El finalizador conserva asignaciones de capas y narrativa del tour, elimina referencias colgantes/capas vacías y asigna nodos nuevos de forma determinista por profundidad de directorio, conectividad del grafo y orden previo de capas.
- Para ARCHITECTURE_UPDATE, despacha architecture-analyzer sobre el conjunto completo de nodos/aristas fusionados e incluye las capas anteriores para mantener nombres estables. Escribe UA_DIR/intermediate/layers.json. Después despacha tour-builder y escribe UA_DIR/intermediate/tour.json. Normaliza el tour de forma determinista ejecutando:

  ~~~bash
  node "$PLUGIN_ROOT/skills/understand/normalize-tour.mjs" "$PROJECT_ROOT"
  ~~~

  Utiliza tour.normalized.json para el despacho de lecciones. Antes de despachar code-lesson-writer, elimina archivos temporales de lecciones obsoletos de una ejecución interrumpida: code-lessons.json, code-lessons.detailed.<N>.json y code-lessons.normalized.json dentro de intermediate. Nunca toques el archivo servido UA_DIR/code-lessons.json.

  Despacha code-lesson-writer según el contrato de la sección Code Lessons de SKILL.md: tour reconstruido, archivos detallados en lotes acotados y directiva de idioma. Añade LANGUAGE_DIRECTIVE a cada prompt cuando se haya resuelto en la fase 0; de lo contrario, un proyecto con outputLanguage no inglés podría generar lecciones en inglés junto a un grafo y tour en otro idioma. Las lecciones son best-effort: reintenta una vez cada lote fallido. Si vuelve a fallar, no dejes documento staged, registra la advertencia y continúa. La publicación de la fase 4 eliminará el sidecar servido obsoleto en lugar de conservar lecciones del tour anterior.

Reintenta una vez cada agente requerido. Si vuelve a fallar, DETENTE sin avanzar la línea base.

## Fase 4: guardado atómico y actualización de la línea base

Ejecuta:

~~~bash
node "$PLUGIN_ROOT/skills/understand/finalize-incremental.mjs" "$PROJECT_ROOT"
~~~

El finalizador valida determinísticamente el grafo, capas y tour, y vuelve a ejecutar de forma independiente la comprobación compartida de símbolos sobre el grafo exacto que se guardará. Guarda knowledge-graph.json de forma atómica, actualiza los fingerprints modificados conservando los demás, elimina los fingerprints borrados y solo entonces escribe meta.json. Un fallo al guardar el grafo nunca debe avanzar la línea base de fingerprints o commit. Si aquí se detecta pérdida de símbolos, sigue el mismo procedimiento de un reintento, vuelve a ejecutar la fusión y las fases de arquitectura/tour necesarias, y finaliza de nuevo. Si la reparación ya se utilizó o sigue sin resolverse, DETENTE con el grafo y las líneas base anteriores intactos.

Después de que el finalizador termine correctamente, publica las lecciones con las reglas de Lesson publication de la Skill /understand: solo lecciones staged por esta invocación. Mueve atómicamente code-lessons.normalized.json sobre code-lessons.json si esta ejecución lo generó; si se intentaron lecciones y se omitieron o fallaron, elimina el sidecar servido para evitar contenido obsoleto; si el finalizador falló, no toques nada. PARTIAL_UPDATE no genera lecciones, pero puede eliminar o ignorar archivos mientras sobreviven lecciones derivadas de su código. Por eso, para toda acción excepto SKIP, ejecuta después del guardado exitoso:

~~~bash
node "$PLUGIN_ROOT/skills/understand/prune-code-lessons.mjs" "$PROJECT_ROOT"
~~~

El helper elimina solo entradas cuya ruta ya no tiene un nodo en el grafo guardado y conserva el contenido de las lecciones restantes. Si falla, informa la advertencia y continúa: el grafo ya es definitivo y el helper es idempotente.

Informa:

- acción ejecutada;
- archivos analizados estructuralmente;
- recuentos de eliminados/ignorados/cosméticos/generados del plan;
- si se ejecutaron arquitectura y tour;
- ruta de salida.

## Gestión de errores

- Nunca sustituyas el helper por fingerprints mediante expresiones regulares ni por filtros de archivos basados solo en extensiones.
- Nunca envíes rutas eliminadas o ignoradas a file-analyzer.
- Nunca actualices meta.json después de una fase fallida de agente o de guardado del grafo.
- Nunca actualices meta.json para un commit que solo contiene artefactos generados.
- Expón todas las advertencias y fallos. Una ejecución posterior puede reintentarse con seguridad porque el helper reconstruye el inventario anterior desde scan results, filePath de nodos y fingerprints.
