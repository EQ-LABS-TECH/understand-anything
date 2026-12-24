# understand-anything-viewer

Viewer es un visor autónomo y de solo lectura para los grafos de conocimiento de [Understand Anything](https://github.com/EQ-LABS-TECH/understand-anything). Abre el dashboard interactivo completo para un grafo generado previamente mediante /understand. No requiere Claude Code, un modelo de lenguaje ni una clave de API. Requiere Node.js 26 o superior, según el manifiesto del paquete.

## Uso

Cuando se publique la primera versión npm:

~~~bash
npx --yes understand-anything-viewer /ruta/al/proyecto/analizado
~~~

El paquete está configurado para publicarse de forma independiente en el registro público npm. El tarball de GitHub Release se mantiene como canal alternativo planificado. **A 2026-12-16 el repositorio no tiene releases publicados**, por lo que la URL siguiente aún no está disponible y no debe utilizarse hasta que exista un release con ese asset:

~~~bash
npx https://github.com/EQ-LABS-TECH/understand-anything/releases/latest/download/understand-anything-viewer.tgz /ruta/al/proyecto/analizado
~~~

El directorio del proyecto (por defecto, el directorio actual) debe contener un directorio de datos .ua/ o el heredado .understand-anything/ con knowledge-graph.json. La terminal imprime una URL con token y la abre en el navegador.

Opciones: --port <n> (predeterminado 5173; aumenta automáticamente si el puerto está ocupado) y --no-open.

Todo se sirve en modo de solo lectura desde el disco local, enlazado a 127.0.0.1 y protegido mediante un token de acceso de un solo uso. Los datos no salen del equipo.

## Construir el tarball (mantenedores)

~~~bash
pnpm --filter understand-anything-viewer pack:release
gh release upload <tag> packages/viewer/understand-anything-viewer-*.tgz
~~~

El paso de empaquetado compila Dashboard e incorpora su dist/ al paquete. El paquete publicado es autónomo durante la ejecución; sus dependencias de runtime no proceden de un workspace pnpm.
