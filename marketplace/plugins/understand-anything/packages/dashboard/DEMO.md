# Datos de demostración estáticos

El Dashboard público es un sitio estático. Su compilación empaqueta recursos JSON; no ejecuta Skills de Understand Anything ni consulta Git durante la ejecución.

## Flujo de compilación

El workflow de la homepage ejecuta build:demo y luego prepare:demo-data sobre el directorio dist/ generado por Dashboard, antes de copiarlo a homepage/dist/demo.

El paso de preparación:

- Requiere knowledge-graph.json y deriva meta.json de los metadatos del proyecto y de los nodos de tipo archivo. Si ya existe un tema en meta.json, lo conserva.
- Crea config.json con los valores predeterminados documentados (autoUpdate: false, outputLanguage: "en") y conserva los ajustes proporcionados.
- Incluye domain-graph.json y diff-overlay.json solo cuando hay archivos válidos en packages/dashboard/public/. Nunca inventa análisis de dominio ni de diferencias.

## Proporcionar recursos opcionales

1. Ejecuta /understand en el proyecto fuente y utiliza su grafo publicado como knowledge-graph.json de la demo.
2. Ejecuta /understand-domain y coloca el domain-graph.json resultante en packages/dashboard/public/ para publicar la vista de dominio.
3. Ejecuta /understand-diff contra la rama base prevista y coloca el diff-overlay.json resultante en packages/dashboard/public/ para publicar la superposición de cambios.
4. Versiona los recursos JSON generados. El workflow de homepage observa el paquete Dashboard, por lo que los cambios activan un nuevo despliegue al integrarse en main.

Las Skills requieren un agente capaz de ejecutar análisis y, deliberadamente, no se ejecutan dentro de GitHub Actions. El workflow solo valida y empaqueta sus resultados.

## Endpoints remotos opcionales

Configura estas variables como variables de Actions del repositorio u organización, no como variables asociadas a un environment, porque el job de compilación no entra en un GitHub Environment:

| Variable de Actions | Variable de Vite | Recurso |
| --- | --- | --- |
| DEMO_GRAPH_URL | VITE_GRAPH_URL | knowledge-graph.json |
| DEMO_DOMAIN_GRAPH_URL | VITE_DOMAIN_GRAPH_URL | domain-graph.json |
| DEMO_META_URL | VITE_META_URL | meta.json |
| DEMO_DIFF_OVERLAY_URL | VITE_DIFF_OVERLAY_URL | diff-overlay.json |
| DEMO_CONFIG_URL | VITE_CONFIG_URL | config.json |
| DEMO_STALENESS_URL | VITE_STALENESS_URL | Endpoint dinámico de vigencia |

Cuando una variable URL está vacía, Dashboard utiliza el archivo local correspondiente bajo /demo/. staleness.json no es un archivo estático generado por este workflow; configura DEMO_STALENESS_URL solo cuando exista un endpoint de vigencia compatible.
