---
id: UA-CON-001
title: Contrato de filtros y navegación del grafo
version: 0.1.0
status: proposed
owner: Mantenedores de Understand Anything
created: 2026-12-10
updated: 2026-12-16
---

# Contrato de filtros y navegación del grafo

## Estado

- Tipo: Contrato funcional.
- Alcance: filtros de categorías y navegación del grafo del dashboard.
- Estado: especificación propuesta para implementación y validación.
- Categoría de referencia para los ejemplos: `Code` (CODE).
- Aplicabilidad: todas las categorías disponibles, no únicamente CODE.

Este documento define el resultado observable esperado al habilitar o deshabilitar filtros, seleccionar vistas globales de símbolos, entrar en una capa del grafo y retroceder al overview. No describe una implementación concreta ni afirma que los escenarios hayan sido ejecutados.

## 1. Objetivo

Garantizar que el grafo visible sea siempre el resultado de la configuración de filtros vigente, independientemente del orden en que el usuario habilite o deshabilite categorías, navegue entre el overview y el detalle de una capa, o repita esas acciones.

La especificación utiliza CODE como ejemplo porque permite describir los casos reportados en la capa Scripts. Las mismas reglas deben aplicarse a DATA, INFRA y cualquier otra categoría disponible.

## 2. Terminología

| Término | Definición |
| --- | --- |
| Overview | Vista general del grafo en la que se representan las capas disponibles mediante sus clústeres; en navegación, identifica la raíz global del proyecto. |
| Raíz global de navegación | Estado navigationLevel igual a overview y sin una capa activa. No debe confundirse con el modo de persona Overview. |
| Detalle de capa | Vista que presenta los nodos pertenecientes a una capa seleccionada. |
| Vista global individual | Proyección de todos los nodos de un único tipo (Files, Classes o FN) en todas las capas del proyecto. |
| Vista global All | Proyección conjunta de Files, Classes y FN y sus relaciones originales compatibles, disponible solo en la raíz global de navegación. |
| Vista acumulativa por capa | Proyección dentro de una capa que conserva la composición jerárquica y el contexto acumulativo existente al cambiar entre Files, Classes y FN. |
| Filtro de categoría | Estado habilitado/deshabilitado de una categoría, por ejemplo CODE. |
| Nodo compatible | Nodo cuya clasificación pertenece a una categoría habilitada y que satisface los demás filtros activos. |
| Clúster vacío | Clúster de una capa que no contiene ningún nodo visible bajo la configuración actual. |
| Retroceder | Acción de navegación desde el detalle de una capa hacia el overview. |
| Configuración vigente | Conjunto de filtros activos en el momento de calcular y representar el grafo. |

## 3. Reglas funcionales

### 3.1. Aplicación de filtros

1. Cada filtro controla la visibilidad de los nodos de su categoría.
2. Los filtros son independientes y combinables. Habilitar una categoría no debe habilitar ni deshabilitar las demás.
3. El resultado visible se calcula utilizando la configuración completa de filtros vigente, no el resultado visual anterior.
4. Deshabilitar una categoría excluye sus nodos del resultado visible. No elimina ni modifica los datos originales del grafo.
5. Las relaciones visibles deben ser coherentes con los nodos visibles; no deben quedar relaciones colgantes hacia nodos excluidos.
6. Habilitar nuevamente una categoría debe recuperar todos sus nodos compatibles con los demás filtros activos, no solamente los que permanecían montados o visibles antes de deshabilitarla.

### 3.2. Overview y clústeres

1. El overview representa las capas que tienen al menos un nodo compatible con la configuración vigente.
2. Una capa sin nodos compatibles no debe representarse mediante un clúster vacío.
3. Al habilitar una categoría, deben aparecer las capas que vuelvan a tener contenido compatible.
4. Al deshabilitar una categoría, deben desaparecer únicamente los nodos y clústeres que queden sin contenido compatible.
5. Si una capa conserva nodos de otras categorías habilitadas, su clúster debe permanecer y representar ese contenido.

### 3.3. Detalle de capa

1. Al entrar en una capa, deben mostrarse todos los nodos de esa capa que satisfagan la configuración vigente.
2. Si se habilita una categoría dentro del detalle, deben incorporarse todos los nodos compatibles de esa categoría.
3. Si se deshabilita una categoría dentro del detalle, deben retirarse sus nodos y recalcularse los contenedores y relaciones.
4. Si la capa queda sin nodos compatibles, el detalle debe mostrar un estado vacío explícito; no debe conservar nodos obsoletos ni fabricar un clúster con contenido inexistente.
5. Si quedan nodos de otras categorías habilitadas, el detalle debe conservar únicamente esos nodos.
6. Las expansiones y agrupaciones deben representar todos los nodos compatibles, sin omisiones ni duplicados.

### 3.4. Navegación y retroceso

1. Retroceder desde el detalle vuelve al overview sin modificar los filtros.
2. El valor habilitado/deshabilitado de cada categoría debe conservarse al entrar y salir de una capa.
3. Al volver a entrar en una capa, su contenido debe corresponder a la configuración vigente en ese momento.
4. El retroceso no debe restaurar una fotografía obsoleta del grafo ni sobrescribir filtros modificados durante la navegación.
5. Si una operación de cálculo o expansión queda pendiente al retroceder, su resultado no debe contaminar la vista de destino.

### 3.5. Consistencia temporal

1. Si se producen varios cambios de filtros o navegación antes de terminar los cálculos, solo el resultado asociado a la configuración y vista vigentes puede actualizar la interfaz.
2. Un cálculo anterior no puede sobrescribir el resultado de un cambio posterior.
3. Repetir una misma secuencia de acciones debe producir el mismo conjunto de nodos, relaciones y clústeres.
4. Repetir habilitaciones, deshabilitaciones, entradas o retrocesos no debe duplicar nodos, contenedores ni relaciones.

### 3.6. Vistas globales de símbolos y All

1. Las vistas globales individuales Files, Classes y FN están disponibles en la raíz global de navegación según las reglas de disponibilidad del modo de persona definidas en UA-IMP-001.
2. Cada vista individual representa exclusivamente nodos del tipo seleccionado en todas las capas que satisfagan los filtros vigentes. Classes no incorpora archivos como nodos de contexto y FN no incorpora clases ni archivos como nodos de contexto.
3. La trazabilidad de clases y funciones hacia su archivo y capa se conserva mediante los metadatos del nodo y la navegación existente; no requiere añadir esos elementos como nodos a las vistas globales individuales.
4. All es una cuarta proyección global que representa conjuntamente Files, Classes y FN y las relaciones originales entre esos nodos cuando ambos extremos están incluidos y satisfacen los filtros vigentes.
5. All solo está disponible en la raíz global de navegación (navigationLevel igual a overview y sin capa activa). Debe ocultarse al entrar en cualquier capa y durante toda navegación profunda.
6. All está disponible en Learn y Deep Dive. En el modo de persona Overview permanece disponible únicamente Files; no se debe confundir el modo de persona Overview con la raíz global de navegación.
7. Dentro de una capa no existe All. Files, Classes y FN conservan el comportamiento acumulativo definido para esa capa y no amplían el alcance al proyecto completo.
8. Cambiar entre Files, Classes, FN y All no modifica el grafo fuente, la clasificación, los filtros ni los datos persistidos. Solo cambia la proyección visual.
9. All reutiliza el grafo fuente y no debe generar nodos o relaciones duplicados ni mantener una segunda copia del grafo.
10. Las relaciones de All deben respetar los filtros vigentes y no pueden quedar colgantes hacia nodos excluidos.
## 4. Escenarios funcionales

Los escenarios siguientes constituyen la cobertura funcional propuesta. CODE es la categoría de referencia; deben repetirse con otras categorías para verificar que el comportamiento no esté acoplado a una categoría concreta.

### 4.1. Cambios de filtro en el overview

| ID | Estado inicial / acción | Resultado esperado |
| --- | --- | --- |
| O1 | CODE deshabilitado | No aparecen nodos ni clústeres cuyo único contenido compatible sea CODE. |
| O2 | Habilitar CODE | Aparecen las capas con nodos CODE compatibles con los demás filtros. |
| O3 | Deshabilitar CODE después de habilitarlo | Se retiran los nodos CODE y se recalculan los clústeres. |
| O4 | Volver a habilitar CODE | Se recuperan todos los nodos y capas compatibles con la configuración vigente. |
| O5 | Habilitar y deshabilitar CODE repetidamente | El resultado final es idéntico al de aplicar una sola vez la configuración final. |
| O6 | CODE habilitado, pero sin nodos compatibles | No aparecen clústeres vacíos. |
| O7 | CODE deshabilitado y otras categorías habilitadas | Se conservan las capas que contienen nodos compatibles con esas otras categorías. |

### 4.2. Cambios de filtro dentro del detalle de una capa

| ID | Estado inicial / acción | Resultado esperado |
| --- | --- | --- |
| L1 | CODE habilitado; entrar en Scripts | Se muestran todos los archivos de Scripts compatibles con los filtros activos. |
| L2 | Dentro de Scripts, deshabilitar CODE | Se retiran los nodos CODE y se recalculan nodos, contenedores y relaciones. |
| L3 | Dentro de Scripts, habilitar CODE | Se recuperan todos los nodos CODE compatibles de Scripts. |
| L4 | Deshabilitar CODE y dejar la capa sin nodos compatibles | Se muestra el estado vacío del detalle; no se muestran nodos obsoletos. |
| L5 | Deshabilitar CODE y conservar nodos de otras categorías | Se muestran únicamente los nodos que siguen siendo compatibles. |
| L6 | Habilitar CODE repetidamente | No se duplican archivos, contenedores ni relaciones. |
| L7 | Cambiar filtros mientras se calcula o expande la capa | Solo se representa el resultado de la configuración más reciente. |

### 4.3. Retroceso con CODE habilitado

| ID | Estado inicial / acción | Resultado esperado |
| --- | --- | --- |
| N1 | Entrar en Scripts con CODE habilitado y retroceder | Se vuelve al overview con CODE habilitado. |
| N2 | Cambiar otros filtros dentro de Scripts y retroceder | El overview conserva todos los filtros vigentes. |
| N3 | Volver a entrar en Scripts | Se muestran todos los nodos compatibles con los filtros vigentes. |
| N4 | Entrar y retroceder varias veces | No se pierden nodos ni aparecen duplicados. |
| N5 | Retroceder mientras se expande o calcula la capa | El cálculo pendiente no contamina el overview. |

### 4.4. Retroceso con CODE deshabilitado

| ID | Estado inicial / acción | Resultado esperado |
| --- | --- | --- |
| N6 | Entrar en Scripts, deshabilitar CODE y retroceder | Se vuelve al overview con CODE deshabilitado. |
| N7 | Retroceder con CODE deshabilitado y otras categorías habilitadas | Se muestran solo las capas con contenido compatible. |
| N8 | En el overview, habilitar nuevamente CODE | Se reconstruyen las capas y el contenido que vuelve a ser compatible. |
| N9 | Entrar nuevamente en Scripts después de habilitar CODE | Se muestran todos los nodos compatibles de Scripts. |
| N10 | Entrar en Scripts con CODE deshabilitado | No aparecen nodos CODE mientras el filtro permanezca deshabilitado. |

### 4.5. Transiciones combinadas

| ID | Secuencia | Resultado esperado |
| --- | --- | --- |
| C1 | Overview → CODE ON → Scripts → Back | Overview con CODE habilitado. |
| C2 | Overview → CODE OFF → Scripts → Back | Overview con CODE deshabilitado. |
| C3 | CODE ON → Scripts → CODE OFF → Back | Overview sin contenido exclusivo de CODE. |
| C4 | CODE OFF → Scripts → CODE ON → Back | Overview actualizado con el contenido CODE compatible. |
| C5 | CODE ON → Scripts → CODE OFF → CODE ON | Scripts recupera todos los nodos compatibles. |
| C6 | CODE ON → Scripts → Back → CODE OFF → CODE ON | Se obtiene el resultado correspondiente a CODE habilitado, sin residuos de estados anteriores. |
| C7 | CODE ON → Scripts → CODE OFF → Back → CODE ON → Scripts | Scripts muestra todos los nodos compatibles. |
| C8 | CODE ON → Scripts → Back → CODE OFF → Scripts | Scripts no muestra nodos CODE. |
| C9 | CODE OFF → Scripts → CODE ON → Back → Scripts | Scripts muestra todos los nodos compatibles. |
| C10 | CODE ON → Scripts → CODE OFF → Back → CODE ON → Back | Overview refleja la configuración final y no contiene nodos obsoletos. |

### 4.6. Vistas globales y All

| ID | Estado inicial / acción | Resultado esperado |
| --- | --- | --- |
| A1 | Learn, raíz global; abrir Files | Se representan exclusivamente todos los archivos compatibles de todas las capas. |
| A2 | Learn, raíz global; abrir Classes | Se representan exclusivamente todas las clases compatibles; no se añaden archivos como nodos de contexto. |
| A3 | Learn, raíz global; abrir FN | Se representan exclusivamente todas las funciones compatibles; no se añaden clases ni archivos como nodos de contexto. |
| A4 | Learn, raíz global; abrir All | Se representan conjuntamente Files, Classes y FN y sus relaciones originales compatibles. |
| A5 | Deep Dive, raíz global; alternar Files, Classes, FN y All | Cada vista muestra su proyección definida y no conserva nodos residuales de la vista anterior. |
| A6 | Entrar en cualquier capa | All deja de estar visible; Files, Classes y FN mantienen el comportamiento acumulativo de la capa. |
| A7 | Navegar desde una capa a un nodo o detalle profundo | All continúa oculto. |
| A8 | Retroceder hasta la raíz global | All vuelve a estar disponible en Learn o Deep Dive, si hay contenido compatible. |
| A9 | Abrir All con filtros de categoría activos | Solo se representan los nodos y relaciones compatibles con la configuración vigente. |
| A10 | Alternar All repetidamente | No se duplican nodos ni relaciones y el resultado final es determinista. |
## 5. Invariantes de aceptación

Las siguientes invariantes deben cumplirse en todos los escenarios y para todas las categorías:

1. **Consistencia de filtros:** una misma configuración produce el mismo conjunto de nodos visibles.
2. **Navegación independiente:** retroceder no modifica los filtros.
3. **Persistencia de estado:** los filtros conservan sus valores al entrar y salir de una capa.
4. **Reconstrucción completa:** habilitar una categoría recupera todos sus nodos compatibles.
5. **Filtrado efectivo:** deshabilitar una categoría excluye sus nodos y las relaciones que dejan de ser válidas.
6. **Clústeres consistentes:** no existen clústeres vacíos en el overview.
7. **Ausencia de duplicados:** las transiciones no duplican nodos, contenedores ni relaciones.
8. **Ausencia de resultados obsoletos:** un cálculo anterior no sobrescribe un resultado más reciente.
9. **Integridad de datos:** filtrar la visualización no elimina ni altera los datos originales del grafo.
10. **Estabilidad visual:** los cambios de filtros y navegación no producen pantalla negra, nodos sin posición, geometría incoherente ni ajustes de viewport obsoletos.

## 6. Criterios de validación

La validación debe cubrir:

- Los 34 escenarios de las secciones 4.1 a 4.5 y los 10 escenarios A1–A10 de la sección 4.6 (44 escenarios en total).
- Las 10 invariantes de la sección 5.
- La repetición de la matriz con categorías distintas de CODE, al menos DATA e INFRA.
- La comparación del conjunto de IDs de nodos y relaciones con el resultado esperado para cada configuración.
- La verificación de que los nodos reconstruidos no están duplicados y de que los contenedores incluyen todos sus hijos compatibles.
- La ejecución de transiciones rápidas para comprobar que los resultados tardíos no sustituyen el estado vigente.
- La comprobación visual de overview, detalle, estado vacío, retroceso y viewport.
- La verificación de Files, Classes y FN como proyecciones globales individuales, sin nodos de contexto de otros tipos.
- La verificación de All en la raíz global y su ausencia en detalle de capa y navegación profunda.
- La comprobación del comportamiento acumulativo de Files, Classes y FN dentro de las capas.

Esta especificación no registra resultados de ejecución. Cada escenario deberá marcarse como aprobado o fallido únicamente después de ejecutar la prueba correspondiente y conservar su evidencia.

## 7. Criterio global de aceptación

Para cualquier secuencia válida de habilitación, deshabilitación, selección de vista global, entrada en una capa y retroceso, el dashboard debe representar exactamente los nodos, relaciones y clústeres compatibles con los filtros vigentes. Las vistas globales individuales Files, Classes y FN no son acumulativas entre sí; All reúne los tres tipos únicamente en la raíz global. Dentro de cada capa, Files, Classes y FN mantienen su comportamiento acumulativo. All no aparece fuera de la raíz global. El resultado no puede depender del orden de las acciones ni de contenido que haya quedado montado en una vista anterior.

La implementación se considera conforme cuando todos los escenarios e invariantes aplicables pasan y existe evidencia verificable de su ejecución.
