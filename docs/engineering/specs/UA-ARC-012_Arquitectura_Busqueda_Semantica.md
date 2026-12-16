---
id: UA-ARC-012
title: Arquitectura de búsqueda semántica
version: 1.0.0
status: accepted
owner: Mantenedores de Understand Anything
created: 2026-12-16
updated: 2026-12-16
---

# Arquitectura de búsqueda semántica

## 1. Propósito

Definir el contrato del motor opcional de búsqueda semántica basado en embeddings y distinguirlo de la búsqueda difusa basada en texto.

## 2. Separación de motores

Understand Anything dispone de búsqueda difusa mediante SearchEngine y de un motor semántico independiente, SemanticSearchEngine.

La búsqueda difusa compara campos textuales del grafo. La búsqueda semántica compara vectores numéricos asociados a los IDs de nodos. Ninguna de las dos debe presentarse como generadora automática de embeddings.

## 3. Entrada y responsabilidades

SemanticSearchEngine recibe:

- la colección de GraphNode;
- un mapa externo de nodeId a vector numérico.

El motor no genera embeddings, no llama a servicios externos y no persiste vectores. La generación, almacenamiento y recuperación de embeddings corresponden a la capa que los proporciona.

El motor permite consultar si existen embeddings, añadir un embedding, actualizar los nodos y ejecutar búsquedas con un vector de consulta.

## 4. Cálculo y filtros

La similitud se calcula mediante coseno. Se admiten opciones:

- limit: máximo de resultados, predeterminado 10;
- threshold: similitud mínima, predeterminado 0;
- types: lista opcional de tipos de nodo permitidos.

Los nodos sin embedding se omiten. Los vectores de magnitud cero producen similitud cero. El motor convierte la similitud a score = 1 - similarity y ordena de menor a mayor; por tanto, una puntuación menor representa mayor similitud.

## 5. Integración y fallback

El motor semántico es una capacidad opcional. Si el grafo o el cliente no dispone de embeddings, la interfaz debe conservar la búsqueda difusa disponible. La presencia de SemanticSearchEngine en Core no demuestra que todos los grafos incluyan embeddings ni que exista un proveedor de generación configurado.

La interfaz debe indicar claramente qué modalidad está activa y no etiquetar una búsqueda difusa como semántica.

## 6. Límites y seguridad

- Los embeddings se asocian a IDs de nodos del grafo activo.
- Los cambios de grafo requieren actualizar la colección de nodos y validar que los embeddings correspondan a la generación utilizada.
- No se debe reutilizar un vector de un nodo eliminado o con identidad distinta.
- La dimensión de los vectores debe ser coherente entre consulta y candidatos.
- No se incluyen claves API ni credenciales en los embeddings o resultados de búsqueda.

## 7. Fuentes de implementación y pruebas

- Motor: packages/core/src/embedding-search.ts.
- Búsqueda textual: packages/core/src/search.ts.
- Pruebas: packages/core/src/__tests__/embedding-search.test.ts.

El módulo implementa cálculo y ordenamiento; la generación de embeddings y su persistencia quedan fuera de su alcance actual.
