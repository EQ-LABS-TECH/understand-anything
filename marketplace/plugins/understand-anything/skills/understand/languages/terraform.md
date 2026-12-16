# Fragmento de contexto del lenguaje Terraform

## Conceptos clave

- **Infraestructura declarativa:** define el estado deseado; Terraform calcula y aplica las diferencias.
- **Providers:** plugins que conectan con APIs de nube, como AWS, GCP, Azure y Kubernetes.
- **Resources:** bloques resource "type" "name" que declaran componentes de infraestructura.
- **Data sources:** bloques data "type" "name" que leen el estado de infraestructura existente.
- **Variables:** bloques variable para parametrizar configuraciones con valores predeterminados y validación.
- **Outputs:** bloques output que exponen valores para referencias entre módulos o consumo humano.
- **Modules:** paquetes de infraestructura reutilizables y componibles, con variables y outputs propios.
- **Gestión de estado:** archivos .tfstate que registran la correspondencia con recursos reales; nunca deben versionarse en Git.
- **Workspaces:** entornos de estado aislados para gestionar desarrollo, staging y producción desde una base de código.
- **Plan y apply:** terraform plan previsualiza cambios; terraform apply los ejecuta.

## Patrones de archivos

- main.tf: definiciones principales de recursos.
- variables.tf: declaraciones de variables de entrada, tipos y valores predeterminados.
- outputs.tf: definiciones de valores de salida.
- providers.tf: configuración de providers y restricciones de versión.
- backend.tf: configuración del backend de estado remoto, como S3 o GCS.
- modules/**/*.tf: módulos de infraestructura reutilizables.
- *.tfvars: archivos de valores de variables por entorno.
- terraform.lock.hcl: archivo de bloqueo de versiones de providers.

## Patrones de relaciones

- Los archivos Terraform aprovisionan los recursos de infraestructura que definen.
- Las referencias a módulos crean relaciones depends_on entre archivos Terraform.
- Terraform despliega código de aplicación al referenciar imágenes de contenedor o destinos de despliegue.
- Los archivos de variables configuran los módulos Terraform que parametrizan.

## Estilo de resumen

> "Configuración Terraform que aprovisiona N recursos AWS, incluidos VPC, clúster ECS e instancia RDS."
>
> "Módulo de infraestructura que define un namespace Kubernetes reutilizable con RBAC y políticas de red."
>
> "Definiciones de N variables específicas por entorno, como región, tipo de instancia y escalado."
