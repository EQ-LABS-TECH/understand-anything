---
id: UA-ARC-002
title: Arquitectura del explorador de diferencias y navegación relacional
version: 0.1.0
status: accepted
owner: Mantenedores de Understand Anything
created: 2026-12-15
updated: 2026-12-15
review_due: 2027-03-15
---

# Arquitectura del explorador de diferencias y navegación relacional

**Estado:** Arquitectura aceptada; implementación de la navegación relacional pendiente.  
**Alcance:** Dashboard de Understand Anything: filtros Changed y Affected, selección de nodos y visualización de sus relaciones en el grafo.  
**Decisión:** La navegación iniciada desde Diff debe tener semántica uniforme e independiente de Overview, Learn y Deep Dive. La selección presenta el nodo exacto y todas sus relaciones directas entrantes y salientes, sin expansión recursiva.

## 1. Contexto y problema

El dashboard permite comparar una revisión base con una revisión objetivo y clasificar nodos como modificados directamente (**Changed**) o afectados indirectamente (**Affected**). Los contadores y sus listados permiten localizar los elementos de cada conjunto.

La navegación general del dashboard resuelve la selección mediante reglas dependientes del tipo de nodo, la capa activa y el nivel de detalle. Esa navegación puede cambiar de proyección, ampliar una jerarquía o mostrar una rama distinta según el contexto. Como consecuencia, seleccionar el mismo elemento desde Diff no garantiza una representación equivalente en todos los modos de trabajo.

Diff necesita un contrato de navegación propio. Su propósito no es llevar al usuario a una vista jerárquica genérica, sino mostrar qué relaciones del grafo conectan el componente seleccionado con el resto del sistema.

## 2. Objetivos

- Mantener Changed y Affected como filtros navegables sobre sus conjuntos de nodos existentes.
- Hacer que la selección desde cualquiera de los dos filtros produzca el mismo comportamiento.
- Mantener idéntica la semántica de selección en Overview, Learn y Deep Dive.
- Mostrar el nodo seleccionado como foco principal.
- Mostrar todas las aristas directas incidentes al nodo: entrantes y salientes, cualquiera que sea su tipo.
- Incluir todos los nodos extremos de esas aristas, aunque pertenezcan a tipos distintos del nodo seleccionado.
- Conservar la identidad, dirección y tipo de cada relación original.
- Mantener el inspector contextual asociado al nodo seleccionado.
- Permitir explorar los nodos conectados sin convertir la selección inicial en una expansión recursiva.
- Restaurar la vista anterior al abandonar la selección Diff, sin alterar las preferencias de navegación del usuario.

## 3. Fuera de alcance

- Recalcular los conjuntos Changed o Affected o modificar el algoritmo de análisis de impacto.
- Cambiar el significado de los contadores o la clasificación de nodos.
- Mostrar automáticamente todas las relaciones transitivas o la clausura recursiva del vecindario.
- Expandir toda la jerarquía de archivos, clases o funciones por el solo hecho de seleccionar un nodo.
- Cambiar el modo de persona, la capa activa, el nivel de detalle o la proyección global elegida por el usuario.
- Crear o inferir relaciones que no existan en el grafo fuente.
- Sustituir el grafo interactivo por una tabla o un listado como representación principal.
- Modificar el comportamiento de la navegación general usada por búsqueda u otras funciones ajenas a Diff.

## 4. Responsabilidades arquitectónicas

La solución separa tres responsabilidades:

### 4.1. Diff Explorer

- Mantiene los conjuntos Changed y Affected proporcionados por el análisis Diff.
- Expone ambos conjuntos como filtros seleccionables.
- Presenta los nodos de cada conjunto en el listado navegable existente.
- Entrega el identificador estable del nodo seleccionado a la navegación Diff.
- No decide cómo Overview, Learn o Deep Dive organizan el grafo.

Los conjuntos Changed y Affected no se recalculan al seleccionar un elemento. La selección tampoco cambia de filtro por sí misma.

### 4.2. Diff Navigation

La navegación Diff es una operación específica, conceptualmente expuesta como `navigateToDiffNode(nodeId)`, separada de `navigateToNode(nodeId)`.

Sus responsabilidades son:

- Resolver el nodo exacto desde el grafo fuente.
- Construir el contexto relacional directo de ese nodo.
- Activar la representación relacional temporal del contexto Diff.
- Mantener el identificador del nodo como selección principal.
- Solicitar el ajuste del viewport para que el nodo y sus relaciones visibles puedan inspeccionarse.
- Abrir o actualizar el inspector para el nodo seleccionado.
- Restaurar la proyección anterior al limpiar o abandonar la selección Diff.

No debe delegar la selección a la navegación jerárquica general si eso modifica el alcance, la capa o el nivel de detalle.

### 4.3. Graph Presentation

Overview, Learn y Deep Dive continúan definiendo la presentación habitual del grafo cuando no existe una selección relacional Diff activa.

Durante esa selección, los tres modos consumen el mismo contexto relacional Diff. Pueden conservar sus diferencias visuales de estilo o densidad, pero no pueden cambiar qué nodo se selecciona ni qué relaciones directas se muestran.

## 5. Contrato de selección relacional

### 5.1. Nodo principal

Al seleccionar un elemento desde Changed o Affected:

- El identificador seleccionado debe corresponder exactamente al elemento elegido en el listado.
- El nodo debe permanecer visualmente distinguible como foco principal.
- El inspector debe mostrar los datos del nodo seleccionado, no los de un vecino ni los de su contenedor.
- La selección no debe sustituirse por el archivo, clase, capa o ancestro del nodo.

### 5.2. Vecindario directo

Sea `v` el nodo seleccionado, `V` el conjunto de nodos del grafo y `E` el conjunto de aristas originales. El contexto visible inicial se define como:

```text
visibleNodes(v) = {v} ∪ {u | existe una arista e en E
                            donde e.source = v y e.target = u,
                            o e.target = v y e.source = u}

visibleEdges(v) = {e en E | e.source = v o e.target = v}
```

Reglas obligatorias:

1. Incluir todas las aristas entrantes y salientes cuyo extremo sea el nodo seleccionado.
2. Incluir el nodo del extremo opuesto de cada arista incluida.
3. Incluir todos los tipos de relación presentes en el grafo; no limitar el contexto a dependencias ni a relaciones de contención.
4. Preservar dirección, tipo e identidad de cada arista.
5. Conservar relaciones paralelas cuando representen tipos o identidades distintas.
6. No incluir aristas entre dos vecinos si ninguna de ellas incide directamente en el nodo seleccionado.
7. No recorrer los vecinos para añadir sus propios vecinos. El alcance inicial es de un salto.
8. No generar conexiones transitivas ni inferir relaciones ausentes del grafo.

La expresión «todas las conexiones» se refiere a todas las relaciones directas existentes en el grafo para el nodo seleccionado, no a todas las rutas posibles entre componentes.

### 5.3. Tipos de nodo

El contrato no depende de que el nodo seleccionado sea un archivo, una clase, una función u otro tipo admitido por el grafo. Los extremos de las relaciones deben mostrarse aunque pertenezcan a un tipo que la proyección habitual del modo de persona no presente.

### 5.4. Diferencia entre Affected y vecindario relacional

Affected representa el conjunto de elementos clasificados por el análisis de impacto. Ese conjunto puede incluir elementos alcanzados por relaciones indirectas, según las reglas del análisis Diff.

El vecindario que se representa al seleccionar un elemento de Changed o Affected es distinto: contiene exclusivamente las relaciones directas incidentes al elemento elegido. No debe confundirse el conjunto Affected con una instrucción para expandir recursivamente el grafo desde cada selección.

## 6. Independencia de Overview, Learn y Deep Dive

La selección iniciada desde Diff debe cumplir el mismo contrato en los tres modos:

| Comportamiento | Overview | Learn | Deep Dive |
| --- | --- | --- | --- |
| Seleccionar un nodo Changed | Igual | Igual | Igual |
| Seleccionar un nodo Affected | Igual | Igual | Igual |
| Nodo principal exacto | Sí | Sí | Sí |
| Relaciones entrantes y salientes | Todas las directas | Todas las directas | Todas las directas |
| Nodos conectados de cualquier tipo | Sí | Sí | Sí |
| Expansión recursiva inicial | No | No | No |
| Cambio automático de modo o nivel | No | No | No |
| Inspector del nodo principal | Sí | Sí | Sí |

La proyección relacional Diff debe ser temporal y explícita. No debe reescribir el modo de persona ni el estado de navegación que el usuario tenía antes de seleccionar el elemento.

La presentación puede adaptar tamaños, colores o tipografía al tema visual activo. Esas diferencias no pueden alterar el conjunto de nodos o relaciones del contrato.

## 7. Filtros y estado de navegación

- Changed y Affected conservan sus conjuntos originales durante la selección.
- La selección no debe modificar los filtros de arquitectura, tipos de nodo, capas ni relaciones guardados por el usuario.
- Los filtros de presentación no deben suprimir silenciosamente una relación directa del contexto relacional Diff. El contexto seleccionado tiene prioridad para mostrar el nodo principal, sus extremos y sus aristas incidentes.
- Los filtros continúan aplicándose al resto de la vista cuando no afectan a los elementos necesarios para completar ese contexto.
- La selección debe conservarse mientras el usuario explora el inspector o los nodos conectados.
- Limpiar la selección Diff debe retirar su contexto temporal y restaurar la proyección previa, sin reinicializar filtros ni cambiar Overview, Learn o Deep Dive.
- Si el nodo no existe en el grafo cargado, la operación no debe inventar un nodo ni cambiar el estado de navegación; debe manejarse como una selección no resoluble.

## 8. Presentación e interacción

- El nodo principal debe tener el énfasis visual más alto.
- Los nodos vecinos deben permanecer visibles y distinguibles del nodo principal.
- Todas las aristas directas deben ser visibles y conservar una indicación legible de su tipo y dirección.
- La disposición debe permitir inspeccionar el conjunto completo sin recortar conexiones por el modo de persona.
- Seleccionar un vecino para inspeccionarlo debe ser una acción explícita; no debe iniciar una expansión recursiva automática del contexto original.
- La navegación posterior desde un vecino debe conservar el contrato Diff mientras siga activa la exploración relacional.
- El inspector debe permanecer vinculado al nodo actualmente seleccionado y no al contenedor visual.

La solución debe reutilizar los componentes y mecanismos de grafo existentes siempre que sea compatible con este contrato. La reutilización no justifica invocar una transición de navegación general que cambie el contexto semántico.

## 9. Criterios de aceptación y validación

| ID | Escenario | Resultado esperado |
| --- | --- | --- |
| DFX-01 | Seleccionar un archivo en Changed | El archivo queda seleccionado y se muestran todas sus relaciones directas entrantes y salientes. |
| DFX-02 | Seleccionar una clase en Changed | La clase queda seleccionada; se muestran todos los extremos y aristas incidentes. |
| DFX-03 | Seleccionar una función en Affected | La función queda seleccionada; se muestran todos los extremos y aristas incidentes. |
| DFX-04 | Seleccionar el mismo nodo desde Changed y Affected | La representación relacional y la selección son equivalentes. |
| DFX-05 | Seleccionar desde Overview, Learn y Deep Dive | El conjunto de nodos y aristas es idéntico en los tres modos. |
| DFX-06 | Nodo con relaciones entrantes y salientes | Se muestran ambos sentidos, sin omitir aristas. |
| DFX-07 | Nodo conectado con distintos tipos de nodo | Se incluyen todos los extremos aunque la proyección habitual no los muestre. |
| DFX-08 | Nodo con varios tipos de relación o aristas paralelas | Se conserva cada relación original, su tipo y dirección. |
| DFX-09 | Vecino conectado a otros nodos no conectados al principal | Esos nodos y sus aristas no se incorporan por expansión recursiva. |
| DFX-10 | Filtros de persona o tipos activos | No se ocultan las relaciones directas necesarias para completar el contexto seleccionado. |
| DFX-11 | Selección de nodo | El inspector presenta el nodo exacto seleccionado. |
| DFX-12 | Limpiar selección Diff | Se restaura la vista previa y se conservan modo, filtros y nivel de navegación anteriores. |
| DFX-13 | Nodo inexistente en el grafo cargado | No se crea contenido ficticio ni se cambia silenciosamente el modo de navegación. |
| DFX-14 | Nodo sin relaciones | Se muestra el nodo principal y un estado vacío de relaciones, sin expandir su jerarquía. |

La validación automatizada debe cubrir la matriz de modos Overview/Learn/Deep Dive, filtros Changed/Affected y tipos de nodo archivo/clase/función. Los fixtures deben incluir relaciones entrantes, salientes, múltiples tipos de arista, vecinos con conexiones secundarias y nodos sin relaciones.

## 10. Límites de implementación

La implementación debe:

- Añadir una operación de navegación Diff independiente de la navegación general.
- Derivar el vecindario a partir de las aristas originales del grafo, sin recalcular la clasificación Changed/Affected.
- Mantener separadas la selección principal y la colección de nodos/aristas de contexto.
- Hacer que GraphView represente el contexto Diff con independencia de la proyección de Overview, Learn o Deep Dive.
- Mantener el inspector enlazado al nodo principal.
- Añadir pruebas unitarias para la derivación del vecindario y pruebas de integración para el comportamiento común de los tres modos.
- Evitar cambios en el análisis de impacto, el esquema del grafo y la navegación general fuera de lo necesario para integrar la nueva ruta Diff.

La implementación y sus pruebas son la fuente de verdad del comportamiento ejecutable. Si el código contradice este contrato, la discrepancia debe resolverse actualizando el código o revisando formalmente esta especificación.

## 11. Referencias internas

- `docs/engineering/README.md`: catálogo y criterios de clasificación documental.
- `marketplace/plugins/understand-anything/packages/dashboard/src/components/DiffToggle.tsx`: controles y listado de Changed/Affected.
- `marketplace/plugins/understand-anything/packages/dashboard/src/components/GraphView.tsx`: composición de las proyecciones y presentación del grafo.
- `marketplace/plugins/understand-anything/packages/dashboard/src/store.ts`: estado y operaciones de navegación del dashboard.
