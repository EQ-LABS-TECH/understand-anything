---
id: UA-RFC-001
title: Protección de ownership e integridad de enlaces en los instaladores
version: 0.1.9
status: proposed
owner: Mantenedores de Understand Anything
created: 2026-12-30
updated: 2027-01-01
---

# Protección de ownership e integridad de enlaces en los instaladores

**Estado:** Propuesto; pendiente de revisión técnica y validación experimental.  
**Hallazgos relacionados:** #447 (destinos compartidos personalizados), #448 (limpieza de enlaces huérfanos) y #489 (ownership inferido por destino), con causas raíz y criterios de aceptación independientes.  
**Remediación relacionada:** UA-REM-489 en UA-IMP-005; UA-REM-447 conserva su alcance específico de destinos compartidos.  
**Componentes afectados:** \`install.sh\`, \`install.ps1\` y el harness de instaladores.  
**Objetivo:** establecer un mecanismo verificable y conservador para que los instaladores solo actualicen o eliminen enlaces que ellos mismos hayan creado y cuya identidad siga siendo la registrada.

## 1. Propósito

Este RFC propone un diseño común para gestionar la propiedad de enlaces creados por los instaladores Bash y PowerShell. Busca evitar que una instalación, actualización o desinstalación elimine, sustituya o adopte enlaces creados por el usuario u otros programas.

La coincidencia entre la ruta o el destino esperado y los valores del proyecto no demuestra que un enlace pertenezca al instalador. La propiedad debe derivarse de un registro creado por el propio instalador después de crear el enlace y de verificar la identidad del objeto creado.

El documento separa:

- requisitos de seguridad que el diseño debe satisfacer;
- mecanismos candidatos para cumplirlos;
- limitaciones conocidas de los sistemas de archivos y plataformas;
- decisiones pendientes de prototipos y pruebas.

No declara implementado ni validado ningún mecanismo descrito aquí.

## 2. Contexto y alcance del problema

Durante validaciones adicionales de los instaladores se reprodujo que podían retirar enlaces ajenos cuando sus destinos estaban dentro del árbol del plugin. Se observaron casos con symlinks POSIX, incluido un enlace colgante, y junctions de Windows. La coincidencia del destino con una ruta del repositorio se utilizaba como indicio de propiedad, aunque el instalador no había creado necesariamente el enlace. Estas reproducciones son evidencia técnica complementaria y no deben atribuirse retrospectivamente al hallazgo #447 sin ampliar y verificar su registro en UA-VAL-005.

La inspección del código también identificó los siguientes puntos de riesgo:

| Plataforma | Función | Riesgo observado |
| --- | --- | --- |
| Bash | \`safe_link\` | Acepta un enlace con destino esperado sin comprobar quién lo creó. |
| Bash | \`remove_managed_link\` | Puede inferir propiedad por la ubicación o destino del enlace. |
| Bash | \`link_plugin_root\` | Conserva enlaces preexistentes sin registrar su procedencia. |
| PowerShell | \`New-Junction\` | Puede aceptar o reemplazar un reparse point sin acreditar ownership. |
| PowerShell | \`Remove-Reparse\` | Puede inferir propiedad a partir del destino. |
| PowerShell | \`New-PluginRootLink\` | Conserva enlaces preexistentes sin registrar su procedencia. |

La coincidencia de destino, nombre, categoría o ubicación no es una prueba de ownership. Tampoco debe adoptarse automáticamente un enlace preexistente que coincida con el destino que el instalador habría creado.

### 2.1 Distinción respecto del hallazgo #447

UA-VAL-005 identifica el #447 específicamente como un defecto de detección de directorios compartidos configurados mediante `UA_SKILLS_DIR`: al desinstalar una plataforma, la detección no reconoce que otras plataformas utilizan el mismo destino personalizado. Su escenario, impacto y acciones propuestas se refieren a la compartición entre plataformas, no a la atribución de propiedad de cada enlace.

Las reproducciones adicionales de enlaces ajenos descritas en este RFC tratan una condición diferente: el instalador puede inferir que un enlace le pertenece por su destino, aunque otro actor lo haya creado. Ambos problemas afectan al ciclo de vida de enlaces y pueden interactuar, pero sus causas raíz y criterios de aceptación no son intercambiables.

Por tanto:

- #447 conserva su definición vigente en UA-VAL-005 y su remediación específica UA-REM-447.
- #448 conserva el defecto de limpieza de enlaces huérfanos y sus criterios propios.
- Las reproducciones de eliminación/sustitución de enlaces ajenos se registran separadamente como #489 en UA-VAL-005 y UA-REM-489 en UA-IMP-005.
- Este RFC es la propuesta técnica de UA-REM-489. Sus mecanismos candidatos no sustituyen la corrección de #447 ni la de #448.
- No se debe declarar ninguno de esos tres hallazgos corregido por implementar una solución que atienda únicamente a los otros.


### 2.2 Relación con el registro existente de la remediación

La entrada §6.41 de UA-IMP-005 consultada durante la elaboración de este RFC describe una causa raíz y una solución relacionadas con la detección de destinos personalizados mediante \`UA_SKILLS_DIR\`. Esa descripción no cubre por sí sola los escenarios de enlaces ajenos reproducidos durante el análisis de ownership.

La reconciliación queda establecida en UA-IMP-005: §6.41/UA-REM-447 conserva el alcance de destinos compartidos y §6.71/UA-REM-489 sigue el defecto independiente de ownership. No se debe asumir que la corrección de la resolución de destinos personalizados resuelve también la atribución de propiedad de cada enlace.

Este RFC no sustituye UA-VAL-005 como fuente de hallazgos ni UA-IMP-005 como documento de seguimiento.

## 3. Objetivos

- Distinguir enlaces creados por el instalador de enlaces preexistentes o sustituidos por terceros.
- Aplicar el mismo contrato lógico desde Bash y PowerShell.
- Proteger los enlaces individuales de Skills, los enlaces de carpetas completas y el enlace de raíz universal del plugin.
- Conservar de forma predeterminada cualquier enlace cuya propiedad no pueda demostrarse.
- Impedir que \`UA_FORCE_UNINSTALL_SHARED=1\` autorice la eliminación de enlaces sin ownership válido.
- Detectar sustituciones del objeto, no solo coincidencias de ruta o destino.
- Gestionar fallos parciales, concurrencia y registros huérfanos de forma conservadora.
- Hacer verificables las decisiones mediante pruebas reproducibles en las plataformas soportadas.

## 4. Fuera de alcance

- Inferir o reconstruir automáticamente la propiedad de enlaces creados por versiones antiguas del instalador.
- Adoptar enlaces preexistentes, aunque apunten al destino esperado.
- Eliminar archivos o directorios reales que no sean el enlace registrado.
- Resolver automáticamente bloqueos abandonados.
- Garantizar protección absoluta frente a un administrador local, un proceso privilegiado o un atacante que pueda modificar simultáneamente el directorio y los metadatos del usuario.
- Declarar soporte para sistemas de archivos de red o sincronizados sin pruebas específicas de sus primitivas de atomicidad e identidad.

## 5. Superficie protegida

El mecanismo debe cubrir todas las clases siguientes:

| Categoría | Bash | PowerShell | Ejemplo de alcance |
| --- | --- | --- | --- |
| Skill individual por plataforma | \`safe_link\`, \`unlink_skills\` | creación de enlace y \`Remove-SkillLink\` | Un enlace por Skill y plataforma. |
| Carpeta completa de Skills | \`safe_link\`, \`unlink_skills\`, estilo folder | creación de enlace y \`Remove-SkillLink\` | Enlace de una carpeta de Skills completa. |
| Raíz universal del plugin | \`link_plugin_root\`, \`remove_managed_link\` | \`New-PluginRootLink\`, \`Remove-Reparse\` | \`.understand-anything-plugin\`. |

La clasificación del registro debe diferenciar al menos estas categorías: \`per-skill\`, \`skills-folder\` y \`plugin-root\`. El tipo físico debe diferenciar \`symlink\` y \`junction\`, cuando aplique.

La lista es una obligación de cobertura, no una afirmación de que todas las funciones actuales tengan ya un comportamiento uniforme.

## 6. Modelo de ownership

Cada ruta candidata se clasifica en uno de estos estados:

| Estado | Condición | Acción permitida |
| --- | --- | --- |
| \`ABSENT\` | No existe un enlace en la ruta. | Crear el enlace y registrar su identidad. |
| \`OWNED\` | Existe un registro válido y la ruta, categoría, tipo, destino e identidad coinciden con el objeto actual. | Actualizar o eliminar mediante el procedimiento seguro aprobado. |
| \`FOREIGN\` | Existe un objeto sin registro válido, con registro ausente, corrupto o incompatible, o con identidad distinta. | Conservarlo y advertir; no adoptarlo, sustituirlo ni eliminarlo. |

Un registro huérfano —registro existente sin enlace en la ruta— es un caso de mantenimiento independiente. Solo puede limpiarse después de comprobar, bajo el bloqueo correspondiente, que la ruta sigue ausente y que el registro corresponde exactamente a ella.

Las transiciones automáticas de \`FOREIGN\` a \`OWNED\` están prohibidas. La coincidencia del destino esperado nunca basta para adoptar un enlace.

## 7. Registro persistente común

### 7.1 Ubicación

Se propone almacenar los registros fuera de \`UA_DIR\` y \`UA_SKILLS_DIR\`, para que sobrevivan a cambios de checkout, destinos personalizados y desinstalaciones:

~~~text
~/.understand-anything/
  ownership/
    v1/
      <sha256-de-ruta-normalizada>/
        <record-id>.owner
  transactions/
    v1/
      <transaction-id>/
        <sequence>-<event-id>.evt
~~~

La ubicación definitiva debe resolverse de forma coherente en cada plataforma y respetar el directorio de datos del usuario. La propuesta anterior es una ubicación conceptual; todavía debe decidirse si se incorpora una variable de entorno o una convención específica para Windows y XDG.

El directorio de ownership debe tener permisos restrictivos para el usuario que ejecuta el instalador. En POSIX se evaluará modo equivalente a \`0700\` para el directorio y \`0600\` para los registros. En Windows se debe definir y probar una ACL que limite la modificación a la identidad de usuario correspondiente. No basta con asumir que los permisos heredados son adecuados.

### 7.2 Registros inmutables por generación

Se propone un directorio por ruta normalizada, localizado mediante SHA-256, y uno o más registros inmutables identificados por un ID de generación/transacción. El hash sirve para localizar el directorio; no acredita ownership. Cada registro incluye la ruta original normalizada y debe validarse contra la ruta solicitada para detectar colisiones, registros copiados o manipulados.

La publicación de una generación nueva se realiza con creación exclusiva y publicación atómica sin reemplazo. No se sobrescribe el registro anterior. Durante una actualización pueden coexistir el registro anterior y el candidato nuevo: el registro vigente se determina validando cuál coincide con el objeto que ocupa la ruta final, no por orden lexicográfico, fecha de creación ni un puntero mutable. Si ninguno o más de uno coincide de forma inequívoca, el estado es INCONSISTENT y se aborta.

El registro candidato incluye la identidad del objeto nuevo y su ruta de staging; después de la publicación final, esa ruta debe estar ausente. La existencia de un registro candidato no autoriza a tratarlo como ownership confirmado mientras el objeto final no coincida. Los registros antiguos se conservan hasta que la transacción esté confirmada y la limpieza de sus objetos se haya resuelto de forma segura. La política de retención/archivo y la detección de identidades reutilizadas siguen pendientes de validación.

### 7.3 Formato interoperable propuesto

Se propone un formato de texto UTF-8 sin BOM, versionado, con una clave por línea y valores codificados en porcentaje sobre bytes UTF-8. Es una alternativa candidata para evitar dependencias de \`jq\`, módulos externos o variantes de Base64.

Ejemplo ilustrativo; los identificadores y rutas no son evidencia de una ejecución:

~~~ini
format=1
link_path=%2Fhome%2Fuser%2F.agents%2Fskills%2Fexample
staging_path=%2Fhome%2Fuser%2F.agents%2Fskills%2F.ua-stage-7f3a%2Flink
link_kind=symlink
link_category=per-skill
target_path=%2Fhome%2Fuser%2F.understand-anything%2Frepo%2Fskills%2Fexample
target_normalized=%2Fhome%2Fuser%2F.understand-anything%2Frepo%2Fskills%2Fexample
platform=linux
identity_scheme=posix-dev-ino
identity_device=2049
identity_inode=1234567
created_utc=2026-12-30T00%3A00%3A00.0000000Z
~~~

El esquema final debe especificar formalmente:

- semántica y obligatoriedad de `staging_path` para registros creados por el protocolo de staging, incluida su ausencia esperada después de una publicación final satisfactoria;

- conjunto cerrado de claves permitidas;
- claves obligatorias y opcionales por versión y plataforma;
- rechazo de claves duplicadas, desconocidas o ausentes;
- rechazo de líneas truncadas, codificación inválida y valores fuera de límites;
- reglas exactas de escape, mayúsculas/minúsculas de dígitos hexadecimales y tratamiento de bytes reservados;
- terminadores de línea aceptados;
- comparación ordinal de nombres de campo;
- comportamiento ante versiones futuras o desconocidas.

No se debe parsear el archivo como código shell ni evaluarlo con \`source\`. Los datos nunca deben ejecutarse.

### 7.4 Normalización y hash de rutas

El hash debe calcularse sobre una representación canónica definida por plataforma:

- POSIX: ruta absoluta con separadores POSIX, sin convertir mayúsculas a minúsculas.
- Windows: ruta absoluta con reglas explícitas para letras de unidad, separadores, prefijos extendidos, rutas UNC y comparación de nombres.

No se debe aplicar una normalización que resuelva el destino del symlink cuando lo que se identifica es la ruta del propio enlace. La normalización léxica de ruta y la resolución física son operaciones distintas.

Debe probarse que Bash y PowerShell calculan el mismo hash para una misma ruta Windows representada de forma equivalente. Las diferencias de normalización que no puedan resolverse inequívocamente deben provocar rechazo seguro, no la selección de otro registro.

Herramientas candidatas para SHA-256:

- Bash: \`sha256sum\` o \`shasum -a 256\`, detectando disponibilidad y formato de salida.
- PowerShell 5.1 y 7: API .NET \`SHA256\`.

La implementación deberá probar rutas con espacios, Unicode, caracteres reservados, rutas UNC y prefijos extendidos.

## 8. Identidad del objeto

La identidad se obtiene del propio enlace o reparse point, no del destino al que conduce.

### 8.1 POSIX

La propuesta utiliza \`lstat\` y la combinación:

- \`st_dev\`: dispositivo que contiene la entrada.
- \`st_ino\`: inode del propio symlink.

No debe utilizarse una operación que siga el enlace, como \`stat\` sin una modalidad equivalente a \`lstat\`, para identificar el objeto.

La combinación dispositivo/inode puede reutilizarse después de eliminar un objeto. Por tanto, no es un identificador histórico infalible. Se pueden registrar metadatos adicionales, como tiempos de creación o cambio con la mayor resolución disponible, únicamente como corroboración.

Deben prototiparse las diferencias entre GNU/Linux y macOS/BSD, incluidas las herramientas disponibles y sus formatos. Si no puede obtenerse o verificarse la identidad con semántica conocida, la operación destructiva debe rechazarse.

### 8.2 Windows

La propuesta es abrir el reparse point sin seguirlo mediante \`CreateFileW\` y las banderas adecuadas:

- \`FILE_FLAG_OPEN_REPARSE_POINT\`;
- \`FILE_FLAG_BACKUP_SEMANTICS\` para directorios cuando sea necesario.

A partir del handle, obtener \`FILE_ID_INFO\` mediante \`GetFileInformationByHandleEx(FileIdInfo)\`, conservando:

- \`VolumeSerialNumber\`;
- \`FileId\` de 128 bits.

La lectura de identidad debe operar sobre el enlace o junction, no sobre su destino. La documentación de Windows advierte que los identificadores pueden reutilizarse; deben tratarse como identidad del objeto observado, no como prueba histórica absoluta.

En PowerShell 5.1 y 7 se evaluará un helper .NET con P/Invoke para \`CreateFileW\`, \`GetFileInformationByHandleEx\` y \`CloseHandle\`. El diseño no se considerará compatible hasta probar symlinks y junctions reales en ambas versiones.

### 8.3 Metadatos de corroboración

El registro puede incluir plataforma creadora, fecha UTC y tiempos del objeto disponibles. Estos valores sirven para diagnóstico y corroboración, no sustituyen la identidad física ni autorizan por sí solos una eliminación.

## 9. Ciclo de vida del registro y del enlace

### 9.1 Instalación

Bajo el bloqueo común:

1. Resolver la ruta absoluta del enlace y su categoría.
2. Inspeccionar la entrada sin seguir el enlace.
3. Si existe, localizar y validar el registro correspondiente. Si no existe un registro válido o no coincide la identidad, clasificar como \`FOREIGN\`, conservar y advertir.
4. Si el registro y el objeto coinciden, clasificar como \`OWNED\` y permitir la actualización mediante el procedimiento seguro.
5. Si la entrada no existe, clasificarla como \`ABSENT\`. No crear el enlace directamente en la ruta final y consultar su identidad después: esa secuencia deja una ventana en la que otro proceso puede sustituirlo antes de que se publique el registro.
6. Evaluar el protocolo candidato de preparación en staging descrito a continuación. La implementación solo podrá usarlo si demuestra creación del enlace, captura de identidad, publicación del registro y movimiento final sin reemplazo en cada plataforma objetivo.
7. Si no puede garantizarse el movimiento final sin reemplazo, conservar el estado y fallar de forma segura; no degradar a creación o sustitución por ruta.

No se debe crear un registro para un enlace preexistente, aunque su destino sea idéntico al esperado.

**Protocolo candidato para creación:** preparar el symlink o reparse point en un directorio temporal privado situado en el mismo sistema de archivos/volumen que la ruta final; obtener la identidad del objeto preparado; publicar atómicamente un registro que contenga la ruta final y esa identidad; y, finalmente, mover el objeto preparado a la ruta final mediante una operación atómica que falle si ya existe cualquier entrada. El movimiento debe preservar la identidad capturada. Si la operación no está disponible o no se puede demostrar que cumple esas condiciones, la plataforma no puede usar este protocolo. La publicación anticipada del registro puede dejar un registro huérfano si el proceso se interrumpe antes del movimiento. El registro debe incluir la ruta absoluta del objeto de staging (`staging_path`) además de la ruta final e identidad esperada. La recuperación debe seguir §9.1.3 y §9.3; la existencia de ese registro nunca autoriza eliminar un objeto distinto que aparezca después en la ruta final.

#### 9.1.1 Preparación de staging en Windows

La creación del objeto de staging debe ser exclusiva y no debe reutilizar una ruta preexistente:

- **Symlink:** evaluar `CreateSymbolicLinkW` directamente sobre un nombre aleatorio dentro del directorio privado de staging. La creación debe fallar ante una colisión; no se debe borrar ni reutilizar el objeto que ya ocupe esa ruta. Deben probarse las modalidades de creación disponibles en Windows PowerShell 5.1 y 7, incluidos los requisitos de privilegio y la creación de enlaces colgantes.
- **Junction:** evaluar la creación exclusiva de un directorio vacío de staging y la aplicación del reparse point mediante `FSCTL_SET_REPARSE_POINT` sobre un handle de ese directorio. La operación requiere validar que el handle corresponde al directorio vacío creado por esta ejecución, que el volumen admite reparse points y que el tag y los datos usados son los de un junction. No debe aplicarse el control a una ruta reabierta sin verificar su identidad.
- **Ambos tipos:** después de crear el objeto, abrir el propio reparse point con `CreateFileW` y `FILE_FLAG_OPEN_REPARSE_POINT`; para el junction, incluir `FILE_FLAG_BACKUP_SEMANTICS`. Obtener la identidad desde ese handle y mantenerlo abierto durante el renombrado por handle. El handle de origen debe disponer del acceso requerido para renombrar (incluido `DELETE`) y los modos de compartición deben probarse explícitamente: pueden bloquear o permitir operaciones concurrentes de apertura, renombrado y eliminación.
- **Publicación:** usar `SetFileInformationByHandle(FileRenameInfo)` con `ReplaceIfExists = FALSE` y un `RootDirectory` anclado al directorio padre final. Probar que la operación mueve el reparse point, no el destino, y que conserva su identidad. La documentación de la API no sustituye estas pruebas.

La secuencia «crear por ruta, cerrar, reabrir más tarde y asumir que sigue siendo el mismo objeto» no se considera suficiente frente a sustitución concurrente. El directorio privado reduce la superficie de interferencia, pero no constituye una defensa frente a procesos del mismo usuario que puedan modificarlo deliberadamente.

#### 9.1.2 Preparación y publicación de staging POSIX

El protocolo candidato para Linux y macOS debe anclar las operaciones a descriptores de directorio y evitar la resolución repetida de rutas absolutas:

1. Abrir el directorio padre final y conservar su descriptor durante toda la operación. La resolución de sus componentes debe rechazar symlinks donde el contrato requiera directorios reales; no basta con aplicar `O_NOFOLLOW` únicamente al último componente si los directorios antecesores también pueden ser sustituidos. Se debe definir y probar el recorrido componente a componente mediante descriptores.
2. Crear dentro del directorio padre un subdirectorio temporal de nombre impredecible mediante creación exclusiva (por ejemplo, `mkdirat` con reintento ante `EEXIST`) y permisos restrictivos equivalentes a `0700`. Al ser hijo del directorio final, el staging queda en el mismo sistema de archivos que el destino. No se debe aceptar un staging ubicado en otro montaje ni recurrir a copiar y borrar ante `EXDEV`.
3. Abrir el subdirectorio creado y conservar su descriptor. Crear el symlink mediante `symlinkat(target, staging_dirfd, stage_name)`. La operación no valida ni sigue el destino; por tanto, permite enlaces colgantes. Si el nombre ya existe, debe fallar sin sobrescribirlo. No reutilizar una entrada preexistente.
4. Obtener tipo, destino e identidad del propio symlink mediante `fstatat(staging_dirfd, stage_name, ..., AT_SYMLINK_NOFOLLOW)` y `readlinkat`. No usar `stat` ni una lectura que siga el enlace.
5. Publicar el registro de ownership mediante la operación exclusiva definida en §10.1. Si la publicación falla, no mover el symlink a su ubicación final.
6. Publicar el enlace con `renameat2(staging_dirfd, stage_name, final_parent_dirfd, final_name, RENAME_NOREPLACE)` en Linux, o `renameatx_np(..., RENAME_EXCL)` en macOS. La operación debe fallar si el destino ya existe. No usar `renameat` ordinario como fallback, porque puede reemplazar la entrada de destino.
7. Tras el éxito, volver a inspeccionar la entrada final sin seguirla y comparar tipo, destino e identidad con los valores capturados en staging. Esta comprobación detecta discrepancias observables, pero no elimina por sí sola una carrera posterior ni convierte el renombrado en una operación por identidad.
8. Retirar el subdirectorio temporal únicamente cuando esté vacío. Si la limpieza falla, conservar el estado restante y advertir; no recorrer ni eliminar contenido inesperado.

**Límite de identidad y amenaza:** POSIX no proporciona una operación portable equivalente a renombrar un symlink directamente desde un descriptor de ese inode. Entre `fstatat` y `renameat2`/`renameatx_np`, un proceso con capacidad para modificar el directorio de staging podría sustituir la entrada. El subdirectorio privado con permisos restrictivos reduce la exposición a otros usuarios y el bloqueo coordina instaladores cooperantes, pero no aísla frente a procesos maliciosos con el mismo UID. El diseño no debe afirmar que esa carrera está eliminada. Si el modelo de amenaza exige protección frente a un proceso hostil del mismo usuario, este protocolo POSIX no satisface por sí solo ese requisito y se necesita otra frontera de aislamiento o una decisión explícita de alcance.

En Linux, `RENAME_NOREPLACE` requiere soporte del sistema de archivos; si la primitiva o el flag no están disponibles, se debe abortar sin fallback destructivo. En macOS, `RENAME_EXCL` depende de `VOL_CAP_INT_RENAME_EXCL`; debe consultarse la capacidad del volumen y probarse la operación real. La igualdad de `st_dev` es una comprobación auxiliar, no sustituye el resultado de la operación: un cambio de montaje puede producir `EXDEV`, que obliga a abortar.

El staging debe ser inaccesible a otros usuarios y procesos no confiables según el modelo de amenaza que se defina. La protección frente a procesos del mismo usuario que puedan modificar deliberadamente esos directorios no se presume.

#### 9.1.3 Recuperación de una creación interrumpida

La recuperación se ejecuta bajo el bloqueo común y valida primero el registro completo, incluida la ruta final, `staging_path`, categoría, tipo, destino e identidad:

- **Ruta final presente y coincidente:** clasificar el enlace como `OWNED`. La ruta de staging debería estar ausente; si existe cualquier entrada allí, no eliminarla automáticamente y reportar inconsistencia.
- **Ruta final ausente y staging presente con identidad coincidente:** corresponde potencialmente a una interrupción posterior a la publicación del registro y anterior al movimiento final. No completar automáticamente la instalación. Retirar el objeto de staging solo mediante la primitiva de eliminación segura validada para esa plataforma; después, eliminar el registro. Si la eliminación segura no está disponible, conservar ambos y advertir.
- **Ruta final ausente y staging ausente:** tratar el registro como huérfano y retirarlo únicamente bajo bloqueo, después de comprobar ambas ausencias.
- **Ruta final presente con identidad distinta, staging presente con identidad distinta, o ambas rutas presentes:** no inferir propiedad ni borrar ninguna entrada. Conservar el registro y los objetos para diagnóstico manual.

La recuperación nunca debe seguir symlinks al inspeccionar las rutas ni convertir un registro pendiente en autorización para eliminar la ruta final. En POSIX, la eliminación de staging conserva la limitación de sustitución del nombre documentada en §9.1.2; si el modelo de amenaza incluye procesos hostiles del mismo UID, debe fallar de forma conservadora.

### 9.2 Actualización

La actualización es una transacción distinta de la creación inicial. Solo puede comenzar cuando la ruta final se clasifica como OWNED; una coincidencia de destino no permite actualizar un enlace FOREIGN. Antes de preparar cambios se deben validar, bajo el bloqueo común, el registro completo y la identidad actual del enlace.

Estados de entrada:

| Estado | Condición | Comportamiento |
| --- | --- | --- |
| ABSENT | La ruta final no contiene una entrada. | Tratar como creación nueva; no reconstruir ownership a partir de registros antiguos sin reconciliar su estado. |
| OWNED | El objeto final coincide con el registro vigente en ruta, categoría, tipo, destino e identidad. | Puede iniciar el protocolo de actualización, sujeto a primitivas seguras demostradas. |
| FOREIGN | Hay una entrada, pero falta un registro válido o no coincide alguno de sus atributos. | No modificar, mover, reemplazar ni eliminar la entrada; advertir y abortar. |
| INCONSISTENT | Registro y filesystem presentan estados contradictorios, staging/cuarentena inesperados o una transacción previa incompleta. | No iniciar otra actualización; conservar los objetos y registros para recuperación explícita. |

El protocolo candidato debe separar tres objetos y sus estados: enlace anterior, enlace nuevo preparado y registro de ownership. El registro debe poder distinguir el estado confirmado de una transacción de actualización y conservar suficientes rutas e identidades para recuperar una interrupción. No se debe sobrescribir el registro vigente con el estado nuevo antes de que el objeto final nuevo esté publicado y verificado.

#### 9.2.1 Secuencia transaccional candidata

1. Adquirir el bloqueo común y reconciliar cualquier transacción previa. Si existe un estado pendiente o inconsistente, abortar sin iniciar una segunda transacción.
2. Inspeccionar la entrada final sin seguirla y validar que es OWNED con el registro confirmado vigente. Capturar la identidad observada y no basar ninguna operación destructiva únicamente en ruta o destino.
3. Preparar el enlace nuevo en staging mediante §9.1.1 o §9.1.2. Capturar su tipo, destino e identidad. No publicarlo todavía en la ruta final.
4. Crear un directorio de transacción exclusivo y publicar el evento inicial mediante creación exclusiva y publicación atómica sin reemplazo. El journal identifica la ruta final, staging nuevo, cuarentena propuesta, identidades anterior y nueva y la transacción. Las fases se registran como eventos inmutables encadenados; no se sobrescribe un archivo de estado.
5. Retirar el enlace anterior de la ruta final únicamente mediante una operación que actúe sobre el objeto cuya identidad fue validada y que no pueda desplazar una entrada sustituta. Si no existe una primitiva demostrada con esas propiedades en la plataforma, abortar antes de modificar la ruta final.
6. Verificar el objeto retirado en cuarentena antes de permitir cualquier limpieza. Si la identidad no coincide con la anterior registrada, no eliminarlo ni tratarlo como propio. Conservarlo y marcar la transacción como inconsistente.
7. Publicar el enlace nuevo en la ruta final mediante una operación atómica sin reemplazo. Verificar después tipo, destino e identidad. Una entrada que aparezca en la ruta final durante la ventana de publicación no debe sobrescribirse.
8. El registro inmutable del enlace nuevo, publicado antes del movimiento final, pasa a ser el candidato coincidente cuando el objeto nuevo queda publicado y verificado en la ruta final. Registrar esa observación mediante un evento nuevo; no reemplazar el registro anterior ni un puntero activo. El registro anterior se conserva para recuperación y diagnóstico.
9. Retirar el enlace anterior en cuarentena y los metadatos de transacción solo mediante operaciones seguras y después de verificar que cada objeto coincide con la identidad registrada. Si alguna fase no puede completarse de forma segura, conservar los artefactos y advertir.

Esta secuencia es un modelo de fases, no una afirmación de que exista hoy una transacción atómica que abarque filesystem y registro. La publicación del enlace y la confirmación del registro son operaciones separadas; el journal debe permitir detectar interrupciones, pero no puede convertir por sí solo una secuencia insegura en una operación segura.

#### 9.2.2 Cuarentena y límites por plataforma

**POSIX (Linux/macOS):** una secuencia de fstatat(..., AT_SYMLINK_NOFOLLOW) seguida de renameat2(RENAME_NOREPLACE) o renameatx_np(RENAME_EXCL) sigue siendo vulnerable a sustitución del nombre entre la comprobación y el renombrado. Las primitivas sin reemplazo protegen el nombre de destino de cuarentena, pero no condicionan el movimiento a que el objeto de origen conserve el inode comprobado. Por tanto, un proceso concurrente con capacidad de modificar el directorio podría hacer que se moviera una entrada ajena. Verificar la identidad después detecta el caso, pero no deshace el desplazamiento ni demuestra que sea seguro restaurarla. La restauración solo puede intentarse si la ruta original está ausente y mediante una operación sin reemplazo; si está ocupada, el objeto se conserva en cuarentena y se informa. No se debe eliminar ni sobrescribir la entrada que ocupe la ruta original.

RENAME_EXCHANGE/RENAME_SWAP no se adopta como solución general: intercambia las entradas que existan en el momento de la operación, por lo que una sustitución ajena ocurrida después de la comprobación puede acabar desplazada a staging. Aunque el intercambio sea atómico, no acredita ownership del objeto intercambiado ni autoriza su eliminación. Tampoco resuelve por sí solo la confirmación coordinada del registro. Solo podría reconsiderarse con una especificación de recuperación que conserve y proteja cualquier objeto desplazado, y con un modelo de amenaza explícito.

**Windows:** evaluar el renombrado del reparse point anterior mediante un handle abierto con FILE_FLAG_OPEN_REPARSE_POINT y acceso DELETE, usando SetFileInformationByHandle(FileRenameInfo) con ReplaceIfExists = FALSE y destino relativo a un handle del directorio padre de cuarentena. Debe demostrarse que el handle sigue refiriéndose al propio symlink/junction validado, que el renombrado mueve ese objeto y que no sustituye una entrada preexistente en cuarentena. No se debe asumir que abrir el objeto, comprobar su identidad y renombrarlo por handle ofrece automáticamente todas esas garantías: probar comportamiento ante unlink/sustitución concurrente, modos de compartición y symlinks/junctions en Windows PowerShell 5.1 y 7.

En ambas familias, la ruta de cuarentena debe estar en el mismo volumen/sistema de archivos cuando la primitiva lo requiera, ser exclusiva y estar registrada antes de cualquier movimiento. La cuarentena no es permiso para borrar: el objeto movido debe volver a compararse con la identidad anterior. Si no puede demostrarse que el objeto movido es el anterior OWNED, se conserva.

#### 9.2.4 Journal append-only y confirmación

El journal no debe modelarse como un único archivo cuyo campo de fase se modifica en cada transición. Esa estrategia exige reemplazar un registro existente y contradice el requisito de publicación sin reemplazo. Se propone un directorio exclusivo por transacción y eventos inmutables numerados:

- Cada evento contiene versión de esquema, ID de transacción, secuencia, tipo de evento, identidades esperadas, rutas implicadas y hash del evento anterior.
- El conjunto inicial de tipos de evento debe ser cerrado y versionado: BEGIN, NEW_STAGED, OLD_QUARANTINE_INTENT, OLD_QUARANTINED, NEW_PUBLISH_INTENT, NEW_PUBLISHED, OWNERSHIP_CONFIRMED, OLD_CLEANUP_INTENT, OLD_CLEANED, ABORTED y RECOVERY_REQUIRED. Cada tipo solo puede aparecer desde estados predecesores definidos; eventos fuera de orden invalidan la transacción.
- BEGIN registra la identidad anterior validada y el ID del registro anterior; NEW_STAGED registra la identidad y ruta del candidato nuevo. Los eventos de intención se publican antes de cada operación filesystem; los eventos de resultado solo después de volver a inspeccionar y comparar la identidad. ABORTED solo es válido si no queda ningún objeto temporal sin resolver; en otro caso debe registrarse RECOVERY_REQUIRED.
- Cada evento se prepara en un archivo temporal exclusivo y se publica con una operación atómica sin reemplazo en el mismo directorio. Un evento ya publicado nunca se modifica.
- La secuencia solo avanza bajo el bloqueo común. Un salto, duplicado, hash de cadena inválido, archivo truncado o evento desconocido invalida la transacción y obliga a conservar los objetos.
- Se registran intenciones antes de operaciones filesystem y resultados después. Si hay interrupción entre la operación y el evento de resultado, la recuperación compara las identidades observadas en ruta final, staging y cuarentena con la intención durable; no reanuda una operación destructiva por la sola presencia de un archivo.
- La escritura debe definir barreras de durabilidad: vaciar el contenido del evento antes de publicarlo y sincronizar el directorio después de publicar cuando la plataforma lo permita. Las APIs concretas y su semántica ante pérdida de energía deben validarse por plataforma/filesystem; atomicidad de nombre no equivale a durabilidad.
- El directorio y sus eventos deben tener permisos/ACL restrictivos. El journal detecta interrupciones y estados contradictorios, pero no protege frente a un proceso hostil con la misma identidad de usuario que pueda alterar tanto el filesystem como los registros.

La coexistencia de registros de ownership se resuelve sin un puntero mutable: el candidato nuevo se publica como registro inmutable antes de mover el objeto y solo se considera vigente si la ruta final contiene exactamente el objeto cuya identidad describe. El registro anterior permanece disponible durante la transacción. Si la ruta final está ausente, ocupada por otro objeto o no coincide inequívocamente con un único registro, no se declara una generación activa.

El journal y los registros de ownership cumplen funciones distintas: el registro vincula una ruta con una identidad de objeto; el journal describe las fases y la recuperación de una transacción. Ninguno sustituye al otro. La eliminación de eventos o generaciones antiguas no forma parte de la confirmación y requiere una política de retención independiente, todavía pendiente.
#### 9.2.3 Recuperación de interrupciones

La recuperación se ejecuta bajo bloqueo, lee el journal y comprueba cada ruta sin seguir enlaces. No debe reanudar automáticamente una fase destructiva si el estado observado no coincide exactamente con una transición permitida.

| Estado observado | Acción conservadora |
| --- | --- |
| Enlace anterior en ruta final y enlace nuevo en staging; identidad anterior coincide | La retirada no ocurrió. Puede abandonarse la actualización y limpiar staging solo mediante eliminación segura validada; de lo contrario conservarlo. |
| Enlace anterior en cuarentena con identidad coincidente; ruta final ausente; enlace nuevo en staging coincidente | La retirada ocurrió, pero la publicación nueva no. Restaurar el anterior solo si la ruta final sigue ausente y la restauración es atómica sin reemplazo; si no, conservar ambos y advertir. |
| Enlace nuevo en ruta final con identidad coincidente; anterior en cuarentena con identidad coincidente | La publicación nueva ocurrió. Completar la confirmación del registro solo si el journal y todos los objetos coinciden exactamente; la limpieza del anterior sigue siendo una fase separada. |
| Ruta final ocupada por identidad desconocida o distinta | No sobrescribir, mover ni eliminar la entrada. Conservar journal, staging y cuarentena. |
| Objeto de cuarentena con identidad distinta de la anterior registrada | No eliminar ni restaurar automáticamente. Marcar inconsistencia y conservar. |
| Registro/journal ausente, corrupto o contradictorio con los objetos | No inferir la fase ni ownership. Conservar los objetos y requerir diagnóstico manual. |

No se debe completar automáticamente una actualización que dejó la ruta final ausente: esa decisión podría convertir una interrupción en sustitución de una entrada creada por otro proceso. La recuperación debe priorizar preservar todos los objetos, incluso si requiere intervención manual y deja temporalmente el enlace anterior fuera de su ubicación.

Hasta que las primitivas de retirada y recuperación estén demostradas en cada plataforma, la actualización debe permanecer deshabilitada o fallar de forma conservadora. No se permite degradar a Remove-Item, unlink o renombrado por ruta después de una comprobación de identidad si esa secuencia no cierra la carrera identificada.

### 9.3 Desinstalación

La desinstalación debe:

1. Enumerar candidatos de las tres categorías protegidas.
2. Resolver su registro por la ruta normalizada.
3. Validar versión, ruta, categoría, tipo, destino e identidad.
4. Eliminar únicamente los objetos que continúen siendo \`OWNED\`.
5. Conservar y advertir ante estados \`FOREIGN\`, registros corruptos o identidad no verificable.
6. Eliminar el registro después de haber retirado correctamente el enlace.
7. Tratar los registros huérfanos de forma independiente y bajo bloqueo, aplicando primero la reconciliación de `staging_path` definida en §9.1.3.

\`UA_FORCE_UNINSTALL_SHARED=1\` puede expresar consentimiento para retirar un destino compartido que sea propiedad del instalador, pero nunca elimina la obligación de verificar ownership. No autoriza la eliminación de enlaces ajenos o no verificables.

## 10. Publicación atómica y bloqueo

### 10.1 Registro

Cada registro inmutable se publica como archivo temporal creado de forma exclusiva dentro del directorio de la ruta correspondiente, con escritura completa y cierre, seguido de una operación atómica **sin reemplazo** hacia un nombre de generación único. Los eventos del journal siguen el mismo patrón en su directorio de transacción. Atomicidad y exclusión son propiedades distintas: un renombrado atómico que sustituya un destino existente no satisface este requisito.

La primitiva debe garantizar que un registro preexistente —incluido uno huérfano, corrupto o inesperado— nunca sea sobrescrito ni sustituido. La creación del temporal también debe ser exclusiva y no seguir enlaces preexistentes. Deben comprobarse los errores de creación, escritura, cierre y publicación.

Se evaluarán primitivas específicas por plataforma:

- **Linux:** `renameat2(RENAME_NOREPLACE)`. La operación debe fallar si el destino existe; el kernel y el sistema de archivos deben soportar el flag. Un error por flag no soportado no autoriza a usar `renameat`/`rename` ordinario como fallback.
- **macOS:** `renamex_np`/`renameatx_np(RENAME_EXCL)`. La documentación indica que `RENAME_EXCL` depende de la capacidad del volumen (`VOL_CAP_INT_RENAME_EXCL`) y devuelve `EEXIST` si el destino existe. Deben comprobarse tanto la capacidad del volumen como el comportamiento real con los objetos de staging previstos.
- **Windows:** se priorizará evaluar `SetFileInformationByHandle` con `FileRenameInfo` y `FILE_RENAME_INFO.ReplaceIfExists = FALSE`. El origen se abriría como el propio reparse point mediante `CreateFileW` + `FILE_FLAG_OPEN_REPARSE_POINT` (y `FILE_FLAG_BACKUP_SEMANTICS` para directorios); el destino se resolvería mediante un handle abierto al directorio padre en `RootDirectory` y un nombre relativo. La documentación establece que el renombrado falla si el destino existe y que el movimiento permanece dentro del mismo volumen. `MoveFileExW` sin `MOVEFILE_REPLACE_EXISTING` queda como alternativa secundaria, no como primera elección. Ninguna de estas referencias demuestra por sí sola atomicidad observable, preservación de identidad del reparse point ni comportamiento correcto con symlink/junction: esos puntos requieren prototipo en Windows PowerShell 5.1 y 7.

Estas menciones son candidatas, no una selección aprobada. Debe demostrarse la semántica de no reemplazo, atomicidad y preservación de identidad en los sistemas de archivos soportados; si no puede garantizarse la publicación atómica sin reemplazo, el instalador debe fallar de forma segura.

No se debe asumir que el comportamiento es idéntico en volúmenes de red o carpetas sincronizadas.

### 10.2 Bloqueo entre instaladores

Bash y PowerShell deben coordinarse mediante un bloqueo común, ubicado junto al estado de ownership y creado de forma exclusiva.

Candidatos:

- POSIX: creación atómica de un directorio mediante \`mkdir\`.
- Windows: creación exclusiva de directorio mediante \`CreateDirectoryW\` o una API .NET cuya semántica se pruebe.

El bloqueo debe tener espera limitada y metadatos mínimos del propietario, como PID, plataforma y hora de adquisición. No debe eliminarse automáticamente por antigüedad o por asumir que el PID ya no existe.

El bloqueo coordina instaladores cooperantes. No impide que otro proceso modifique directamente las rutas de enlace.

### 10.3 Recuperación manual

Un bloqueo abandonado requiere intervención explícita:

1. Comprobar que no quedan instaladores activos que utilicen ese bloqueo.
2. Inspeccionar los metadatos del propietario.
3. Verificar que el bloqueo corresponde al estado de ownership esperado.
4. Retirar exclusivamente el directorio de bloqueo abandonado.
5. No modificar enlaces ni registros durante esta recuperación.

La recuperación debe documentarse como procedimiento separado; no se incorporará una heurística automática de expiración.

## 11. Eliminación segura y carreras TOCTOU

### 11.1 Problema

La secuencia «inspeccionar ruta, comparar identidad y eliminar por nombre» tiene una ventana TOCTOU: otro proceso puede sustituir el enlace entre la comprobación y la eliminación.

Un bloqueo de instalador no cierra esa ventana frente a procesos externos que no respeten el bloqueo.

### 11.2 POSIX: cuarentena mediante operación nativa

Una alternativa candidata consiste en:

1. Crear un directorio de cuarentena privado en el mismo sistema de archivos.
2. Mover atómicamente el nombre del enlace candidato a un nombre temporal único, sin sobrescribir un objeto existente.
3. Inspeccionar el objeto movido mediante \`lstat\`.
4. Comparar tipo, destino e identidad con el registro.
5. Eliminarlo únicamente si coincide.
6. Si no coincide, intentar restaurarlo solo cuando la restauración no sobrescriba otro objeto; de lo contrario, conservarlo en cuarentena y advertir.

El movimiento debe operar sobre el symlink, no sobre su destino. No se debe tratar un \`mv\` genérico como garantía de operación atómica sin reemplazo.

Candidatos de primitivas:

- Linux: \`renameat2\` con \`RENAME_NOREPLACE\`, si está disponible y el sistema de archivos lo soporta.
- macOS: \`renamex_np\` o \`renameatx_np\` con \`RENAME_EXCL\`, sujeto a disponibilidad y semántica de la versión del sistema.

La implementación debe verificar la disponibilidad de la primitiva antes de permitir la eliminación. Si no existe una operación sin reemplazo con semántica probada, debe fallar de forma segura. Se evaluará un helper nativo pequeño para encapsular estas operaciones sin depender de herramientas de shell con semánticas variables.

La cuarentena reduce la carrera entre inspección y eliminación, pero no equivale a una operación POSIX estándar de unlink por identidad de inode. No se debe afirmar protección absoluta frente a un actor con capacidad concurrente para modificar los directorios involucrados.

### 11.3 Windows: eliminación mediante handle

La alternativa candidata es:

1. Abrir el reparse point con \`CreateFileW\`, usando \`FILE_FLAG_OPEN_REPARSE_POINT\` y \`FILE_FLAG_BACKUP_SEMANTICS\` cuando se trate de directorios.
2. Obtener la identidad y el tag del reparse point desde el handle.
3. Compararlos con el registro y con el tipo esperado.
4. Marcar para eliminación el objeto abierto mediante \`SetFileInformationByHandle\` y la clase de disposición correspondiente, solicitando el acceso \`DELETE\` al abrirlo.
5. Cerrar el handle y comprobar el resultado.

Debe distinguirse entre eliminar el objeto de filesystem (la entrada symlink/junction) y eliminar únicamente sus datos de reparse point mediante \`FSCTL_DELETE_REPARSE_POINT\`; no son operaciones intercambiables. El prototipo debe demostrar que la operación seleccionada elimina el objeto correcto sin tocar el destino, tanto para symlinks como junctions, y debe cubrir permisos, handles abiertos y compatibilidad con Windows PowerShell 5.1. No se considerará suficiente una secuencia de cmdlets que vuelva a resolver la ruta después de verificarla.

### 11.4 Regla de cierre

Si la plataforma no proporciona una operación cuya semántica permita cumplir el nivel de protección requerido, el instalador debe conservar el enlace y emitir una advertencia accionable. No debe degradarse silenciosamente a una eliminación por ruta que reintroduzca la carrera.

## 12. Compatibilidad

El diseño debe considerar como línea base propuesta:

| Entorno | Compatibilidad a demostrar |
| --- | --- |
| macOS | Bash 3.2, versión distribuida por el sistema. |
| Linux | Bash 3.2 o superior, según las dependencias reales del instalador. |
| Windows | Windows PowerShell 5.1. |
| Windows | PowerShell 7 como entorno adicional. |

Estas versiones son objetivos de prueba propuestos, no una declaración de compatibilidad ya verificada. Se debe comprobar la sintaxis y las APIs disponibles en cada entorno.

El contrato de registro debe ser legible por ambas implementaciones. Los detalles de identidad y eliminación pueden ser específicos de plataforma, siempre que preserven los mismos estados y reglas de seguridad.

## 13. Fallos y comportamiento conservador

| Situación | Comportamiento requerido |
| --- | --- |
| Registro inexistente y enlace existente | Conservar enlace; clasificar \`FOREIGN\`. |
| Registro corrupto o versión desconocida | Conservar enlace y advertir. |
| Ruta del registro distinta de la ruta consultada | Rechazar registro y conservar enlace. |
| Tipo o categoría distintos | Rechazar registro y conservar enlace. |
| Destino distinto | No actualizar ni eliminar; conservar y advertir. |
| Identidad no disponible | No eliminar ni adoptar. |
| Identidad distinta | Clasificar \`FOREIGN\`; conservar. |
| Fallo al publicar el registro | El enlace final todavía no debe haberse publicado. Retirar el objeto de staging únicamente mediante una operación de limpieza segura ya validada; una comprobación de identidad seguida de eliminación por nombre no basta. Si no puede limpiarse con seguridad, conservarlo en el directorio privado de staging y advertir. |
| Fallo al retirar enlace | Conservar registro y reportar el fallo. |
| Registro huérfano | Limpiar solo tras comprobar ausencia bajo bloqueo. |
| Bloqueo ocupado | Esperar hasta el límite y abortar sin cambios destructivos. |
| Bloqueo aparentemente abandonado | No recuperarlo automáticamente. |
| Primitiva de eliminación segura no disponible | Conservar enlace y advertir. |

Los mensajes deben identificar la ruta afectada y la causa sin exponer información sensible del usuario.

## 14. Matriz de validación propuesta

Las pruebas deben ejecutarse sobre los entornos reales previstos. Un análisis estático del código no sustituye la prueba funcional de instalación y desinstalación.

| Área | Casos mínimos | Plataformas |
| --- | --- | --- |
| Registro interoperable | Crear en Bash y leer en PowerShell; crear en PowerShell y leer en Bash; campos duplicados, truncados, desconocidos y codificación inválida; colisión con registro de destino preexistente sin sobrescribirlo | Linux, Windows |
| Creación de staging Windows | `CreateSymbolicLinkW` para symlink; directorio vacío exclusivo + `FSCTL_SET_REPARSE_POINT` para junction; colisión de nombre, privilegios, apertura del propio reparse point e identidad | Windows PowerShell 5.1 y 7 |
| Publicación Windows | `FileRenameInfo` desde handle del reparse point con acceso `DELETE`; `ReplaceIfExists = FALSE`; destino relativo a handle del directorio padre; modos de compartición; destino preexistente y dos publicadores concurrentes; preservar identidad de symlink y junction | Windows PowerShell 5.1 y 7 |
| Rutas | Espacios, Unicode, caracteres reservados, rutas relativas normalizadas, UNC y prefijos extendidos | Linux, macOS, Windows |
| Ownership | Enlace propio intacto, enlace ajeno al destino esperado, enlace ajeno dentro del checkout, registro ausente y registro manipulado | Todas |
| Creación y publicación POSIX | Subdirectorio temporal exclusivo en el padre final; `symlinkat`; `fstatat(AT_SYMLINK_NOFOLLOW)`; `readlinkat`; `renameat2(RENAME_NOREPLACE)` o `renameatx_np(RENAME_EXCL)`; destino preexistente; `EXDEV`; sustitución del nombre de staging entre inspección y renombrado | Linux, macOS |
| Identidad POSIX | Symlink válido, dangling symlink, sustitución por otro symlink y reutilización potencial de inode; comparar identidad antes y después del renombrado | Linux, macOS |
| Identidad Windows | Symlink y junction; sustitución del reparse point; identidad obtenida desde el handle | Windows PowerShell 5.1 y 7 |
| Categorías | Skill individual, carpeta completa de Skills y raíz universal del plugin | Todas |
| Ciclo de vida | Instalar, actualizar, desinstalar, interrumpir entre staging, captura de identidad, publicación exclusiva del registro y movimiento final; recuperar registro huérfano; sustituir el objeto de staging antes de publicarlo | Todas |
| Actualización transaccional | Actualizar solo OWNED; entrada FOREIGN concurrente; colisión de cuarentena; sustitución entre comprobación y retirada; interrupción antes/después de cuarentena, publicación nueva y publicación de eventos journal y registros por generación, confirmación del registro; recuperación sin sobrescribir ni eliminar objetos ajenos | Linux, macOS, Windows PowerShell 5.1 y 7 |
| Concurrencia | Dos instaladores simultáneos, bloqueo ocupado, fallo durante publicación y bloqueo abandonado | Linux, Windows; macOS cuando aplique |
| TOCTOU | Sustitución concurrente entre inspección y eliminación; confirmar que el objeto sustituto nunca se elimina | Todas |
| Destinos compartidos | \`UA_SKILLS_DIR\` personalizado y \`UA_FORCE_UNINSTALL_SHARED=1\` con enlaces propios y ajenos | Todas |
| Regresión | No eliminar archivos, carpetas reales ni enlaces no registrados | Todas |

Las pruebas deben registrar los objetos antes y después, incluyendo tipo, destino e identidad cuando esté disponible. La limpieza de artefactos temporales debe limitarse a los creados por la propia prueba y comprobar su pertenencia antes de retirarlos.

### 14.1 Evidencia ya disponible y límites

Durante el análisis se reprodujo la eliminación de enlaces ajenos en Bash y de un junction ajeno en PowerShell. También se comprobó que el harness existente no cubría de forma funcional el ownership persistente ni las carreras de eliminación.

No se han validado todavía:

- el formato interoperable del registro;
- la normalización y el hash cruzado de rutas;
- la lectura de identidad POSIX en las versiones objetivo;
- el P/Invoke de identidad y eliminación en PowerShell 5.1;
- la cuarentena POSIX con operación atómica sin reemplazo;
- la eliminación desde handle en Windows, distinguiendo eliminación del objeto frente a eliminación exclusiva del tag reparse;
- la concurrencia y los escenarios de interrupción.

La prueba de Windows no cubrió un symlink colgante por limitaciones de privilegios del entorno usado. No debe afirmarse cobertura de ese caso en Windows hasta ejecutarlo en un entorno que permita crearlo sin alterar la configuración de seguridad.

## 15. Criterios de aceptación del diseño

El diseño podrá aprobarse para implementación cuando:

1. Las tres categorías de enlaces estén cubiertas por un contrato común.
2. Bash y PowerShell puedan leer y validar el mismo formato de registro.
3. Un enlace preexistente nunca sea adoptado automáticamente.
4. La identidad se obtenga del enlace o reparse point y no de su destino.
5. La sustitución del enlace por un objeto diferente impida su eliminación.
6. Las operaciones destructivas fallen de forma segura cuando no pueda verificarse ownership.
7. El bloqueo coordine ambas implementaciones y no tenga recuperación automática.
8. La publicación del registro y el manejo de fallos parciales estén probados.
9. Los escenarios TOCTOU se hayan probado con las primitivas nativas seleccionadas.
10. La matriz de compatibilidad incluya Bash 3.2 y Windows PowerShell 5.1.
11. \`UA_FORCE_UNINSTALL_SHARED=1\` no omita la comprobación de ownership.
12. La separación entre #447, #448 y #489 esté reflejada de forma consistente en UA-VAL-005 y UA-IMP-005.

## 16. Decisiones pendientes

| ID | Decisión | Alternativas o trabajo requerido | Condición para resolver |
| --- | --- | --- | --- |
| D-01 | Ubicación multiplataforma del registro | Directorio de datos del usuario, XDG en POSIX y ubicación equivalente en Windows | Probar resolución estable y permisos. |
| D-02 | Formato interoperable definitivo | Texto versionado con percent-encoding u otro formato igualmente portable | Prototipo cruzado Bash 3.2 / PowerShell 5.1. |
| D-03 | Canonicalización de rutas | Reglas específicas POSIX y Windows, incluidas UNC y prefijos extendidos | Matriz de equivalencia y rechazo de ambigüedades. |
| D-04 | Identidad POSIX | \`lstat\`, dispositivo/inode y metadatos de corroboración | Prototipos Linux y macOS. |
| D-05 | Identidad Windows | \`FILE_ID_INFO\` desde handle del reparse point | Prototipo en Windows PowerShell 5.1 y 7. |
| D-06 | Eliminación POSIX | Helper nativo con \`renameat2\` / \`renamex_np\` sin reemplazo | Verificar disponibilidad y comportamiento por sistema de archivos. |
| D-07 | Eliminación Windows | \`SetFileInformationByHandle\` sobre el reparse point abierto | Probar symlink y junction, permisos y compatibilidad. |
| D-08 | Protocolo de actualización | Orden de creación, cuarentena, reemplazo y publicación del registro | Pruebas de interrupción en cada frontera. |
| D-09 | Bloqueo común | \`mkdir\` y \`CreateDirectoryW\` o API equivalente | Pruebas de exclusión mutua entre implementaciones. |
| D-10 | Directorios compartidos y sincronizados | Alcance de soporte y detección de semánticas no confiables | Definir exclusiones y mensajes de diagnóstico. |
| D-11 | Reconciliación documental | Separación entre #447 (destinos compartidos), #448 (enlaces huérfanos) y #489 (ownership inferido) | Resuelta documentalmente en UA-VAL-005 y UA-IMP-005; mantenerla en futuras revisiones. |
| D-12 | Creación sin ventana de atribución | Preparación privada, captura de identidad, registro previo y publicación final sin reemplazo | Prototipos en Linux, macOS, Windows PowerShell 5.1 y 7; pruebas de interrupción y sustitución concurrente. |
| D-13 | Publicación exclusiva y rollback de staging | Primitiva atómica sin reemplazo para registros; limpieza segura del objeto preparado cuando falle una fase previa a la publicación final | Demostrar que nunca se sobrescribe un registro preexistente y que el rollback no elimina un objeto sustituido; si no puede demostrarse, conservar y advertir. |
| D-14 | Creación del reparse point de staging en Windows | `CreateSymbolicLinkW` para symlinks; directorio vacío exclusivo + `FSCTL_SET_REPARSE_POINT` para junctions; requisitos de privilegio, handle e identidad | Prototipos en Windows PowerShell 5.1 y 7 que demuestren creación exclusiva, apertura del propio objeto, captura de identidad y renombrado por handle sin sustitución ni pérdida de identidad. |
| D-15 | Creación y publicación POSIX por descriptores | `mkdirat`, `symlinkat`, `fstatat(AT_SYMLINK_NOFOLLOW)`, `readlinkat`, `renameat2(RENAME_NOREPLACE)` y `renameatx_np(RENAME_EXCL)` | Prototipos Linux/macOS que demuestren exclusión en creación y publicación, preservación de identidad, anclaje de directorios, comportamiento ante `EXDEV` y soporte del volumen; documentar explícitamente la carrera residual frente a procesos del mismo UID. |
| D-16 | Recuperación de staging interrumpido | Persistir `staging_path` en el registro y reconciliar ruta final, staging e identidad bajo bloqueo | Probar interrupciones antes y después del renombrado, colisiones, staging sustituido y registro huérfano en Linux, macOS y Windows; nunca eliminar una entrada cuya identidad no coincida. |
| D-17 | Actualización transaccional de enlaces OWNED | Journal versionado, preparación del enlace nuevo, retirada verificable del anterior, cuarentena, publicación sin reemplazo, confirmación del registro y recuperación conservadora | Demostrar en Linux, macOS, Windows PowerShell 5.1 y 7 que ninguna entrada ajena puede desplazarse, sobrescribirse ni eliminarse ante carreras e interrupciones; si no se demuestra, deshabilitar la actualización en esa plataforma. |
| D-18 | Journal append-only y generaciones de ownership | Eventos inmutables encadenados, registros por generación sin puntero mutable, selección por identidad observada en ruta final, durabilidad y retención | Probar publicación exclusiva, detección de eventos truncados/duplicados, recuperación tras cada frontera de escritura y coherencia de generaciones en Linux, macOS, Windows PowerShell 5.1 y 7. Si no se puede determinar una única generación vigente, fallar como INCONSISTENT. |

Ninguna alternativa de esta tabla se considera aprobada por el hecho de aparecer en el RFC.

## 17. Riesgos y limitaciones

- Los identificadores de archivos pueden reutilizarse después de la eliminación; el diseño debe limitar el intervalo entre verificación y operación destructiva.
- Las primitivas de renombrado y eliminación varían entre sistemas operativos y sistemas de archivos.
- Los bloqueos solo coordinan procesos que respetan el protocolo.
- Un proceso con privilegios suficientes puede alterar los registros, permisos o enlaces.
- Los directorios sincronizados o de red pueden no ofrecer las mismas garantías de atomicidad, exclusión e identidad que un sistema de archivos local.
- La cuarentena POSIX no es una garantía universal de eliminación por identidad; debe validarse la resistencia a sustitución concurrente.
- La actualización POSIX por nombre conserva una carrera entre la comprobación del inode y el renombrado; la cuarentena puede desplazar temporalmente una entrada sustituida, por lo que no debe presentarse como protección completa frente a procesos concurrentes del mismo UID.
- El P/Invoke de Windows aumenta la complejidad de interoperabilidad y exige pruebas en Windows PowerShell 5.1.
- Los enlaces creados por versiones anteriores carecen de registro verificable y deberán conservarse, salvo intervención manual documentada del usuario.

## 18. Plan de trabajo derivado

1. Reconciliar la descripción de #447 en UA-VAL-005 y UA-IMP-005 con la evidencia reproducida.
2. Prototipar el formato de registro y el hash de rutas en Bash 3.2 y PowerShell 5.1.
3. Prototipar identidad POSIX y Windows del propio enlace.
4. Prototipar eliminación segura con primitivas nativas en cada plataforma.
5. Validar bloqueo compartido, publicación atómica y recuperación ante interrupciones.
6. Ejecutar la matriz de pruebas sobre los entornos reales, incluido el contenedor Docker existente para los escenarios Linux.
7. Resolver las decisiones pendientes y someter el RFC a revisión.
8. Una vez aprobado, actualizar UA-IMP-005 con tareas concretas y ejecutar la remediación.
9. Incorporar a UA-VAL-005 únicamente evidencia técnica autónoma y verificable de los resultados.

## 19. Referencias

- UA-VAL-005 — Informe de auditoría técnica integral, hallazgo #447, §6.41.
- UA-IMP-005 — Plan de remediación técnica y validación de calidad, entrada UA-REM-447.
- POSIX \`lstat\` y metadatos de archivos: https://pubs.opengroup.org/onlinepubs/9699919799/functions/lstat.html
- Linux \`renameat2\`: https://pubs.opengroup.org/onlinepubs/9699919799/functions/symlinkat.html
- POSIX `fstatat`: https://pubs.opengroup.org/onlinepubs/9699919799/functions/fstatat.html
- macOS `renameatx_np` y `RENAME_EXCL`: https://keith.github.io/xcode-man-pages/rename.2.html
- macOS `VOL_CAP_INT_RENAME_EXCL`: https://developer.apple.com/documentation/foundation/urlresourcevalues/volumesupportsexclusiverenaming
- Linux `renameat2`: https://man7.org/linux/man-pages/man2/rename.2.html
- Microsoft \`CreateFileW\`: https://learn.microsoft.com/windows/win32/api/fileapi/nf-fileapi-createfilew
- Microsoft \`GetFileInformationByHandleEx\`: https://learn.microsoft.com/windows/win32/api/winbase/nf-winbase-createsymboliclinkw
- Microsoft `FSCTL_SET_REPARSE_POINT`: https://learn.microsoft.com/windows/win32/api/winioctl/ni-winioctl-fsctl_set_reparse_point
- Microsoft `GetFileInformationByHandleEx`: https://learn.microsoft.com/windows/win32/api/fileapi/nf-fileapi-getfileinformationbyhandleex
- Microsoft \`SetFileInformationByHandle\`: https://learn.microsoft.com/windows/win32/api/fileapi/nf-fileapi-setfileinformationbyhandle
- Microsoft \`FILE_RENAME_INFO\` (\`ReplaceIfExists\`, \`RootDirectory\`): https://learn.microsoft.com/windows/win32/api/winbase/ns-winbase-file_rename_info
- Microsoft \`FILE_INFO_BY_HANDLE_CLASS\` (\`FileRenameInfo\`): https://learn.microsoft.com/windows/win32/api/minwinbase/ne-minwinbase-file_info_by_handle_class
- Microsoft \`FILE_ID_INFO\`: https://learn.microsoft.com/windows/win32/api/winbase/ns-winbase-file_id_info

