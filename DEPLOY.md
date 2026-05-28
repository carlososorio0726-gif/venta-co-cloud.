# Publicar Venta CO Cloud como servicio mensual

## Que significa publicarlo por internet

Venta CO Cloud ya no se instala en cada computador. Se publica en un servidor web y cada cliente lo abre con un link, por ejemplo:

```text
https://venta-co-cloud.onrender.com
https://tudominio.com
```

Con HTTPS el cliente puede abrirlo desde:

- Windows: Edge, Chrome, Firefox o Brave.
- Android: Chrome, Edge, Samsung Internet o Brave.
- iPhone/iPad: Safari o Chrome.

Tambien queda preparado como PWA para instalarlo como app web en Windows y Android desde el navegador.

El dueño del servicio tambien puede entrar desde cualquier PC Windows con esa misma URL para administrar empresas, clientes activados, planes, pagos y suspensiones.

## Opcion recomendada para empezar: Render

Para empezar a vender mensualidad sin complicarte demasiado:

1. Crear una cuenta en GitHub.
2. Subir la carpeta `VentaProCloud` a un repositorio.
3. Crear una cuenta en Render.
4. Crear un servicio desde el archivo `render.yaml`.
5. Configurar la variable secreta `OWNER_PASSWORD`.
6. Publicar el servicio y usar la URL publica.
7. Luego conectar un dominio propio si lo deseas.

Render es conveniente para esta primera version porque permite publicar Node.js, entrega HTTPS y permite agregar un disco persistente para guardar el archivo de datos.

## Importante sobre los datos

Esta version guarda los datos en un archivo JSON. En internet debe usarse un disco persistente para que las ventas, productos, clientes y usuarios no se pierdan al reiniciar o actualizar el servidor.

El archivo `render.yaml` ya esta configurado para usar:

```text
DATA_DIR=/var/data
DB_FILE=/var/data/ventapro-cloud.json
```

Cuando el negocio crezca y tengas varios clientes pagando, la mejora recomendada sera migrar de JSON a PostgreSQL.

## Pasos en Render

1. Entra a Render y conecta tu cuenta de GitHub.
2. Selecciona la opcion de Blueprint.
3. Escoge el repositorio donde subiste `VentaProCloud`.
4. Si `VentaProCloud` esta dentro de otro repositorio, usa como ruta del Blueprint:

```text
VentaProCloud/render.yaml
```

5. Render leera el archivo `render.yaml`.
6. En variables de entorno, coloca una clave segura en `OWNER_PASSWORD`.
7. Espera el despliegue.
8. Abre la URL que entrega Render.

## Primer ingreso del administrador

Correo administrador:

```text
carlos.osorio0726@gmail.com
```

Clave:

```text
La que coloques en OWNER_PASSWORD
```

Desde el panel del administrador podras:

- Crear empresas/clientes.
- Definir valor del plan mensual.
- Activar o suspender empresas.
- Marcar pagos mensuales.
- Administrar el servicio.

## Variables de entorno

Configura estas variables en el hosting:

```text
HOST=0.0.0.0
DATA_DIR=/var/data
DB_FILE=/var/data/ventapro-cloud.json
SESSION_TTL_HOURS=10
OWNER_EMAIL=carlos.osorio0726@gmail.com
OWNER_PASSWORD=clave-segura
OWNER_NAME=Carlos Osorio
```

Nota: en Render no es necesario colocar `PORT`; la plataforma lo asigna automaticamente y el programa lo detecta.

## Comandos

```bash
npm start
```

Comprobacion del servicio:

```text
/api/health
```

## Como venderlo como servicio mensual

Flujo recomendado:

1. El cliente paga la mensualidad.
2. Entras como administrador principal.
3. Creas la empresa del cliente.
4. Colocas el valor del plan mensual.
5. Entregas el usuario administrador de esa empresa.
6. Si no paga, suspendes la empresa desde el panel.
7. Si paga, marcas el pago y el sistema renueva un mes.

## Cuando ya tenga mas clientes

La siguiente mejora importante es cambiar el archivo JSON por PostgreSQL. Eso permite:

- Mas seguridad.
- Copias automáticas.
- Mejor rendimiento.
- Menos riesgo de perdida de datos.
- Crecimiento con muchos clientes.

## Pagos

Fase 1:

- Pago manual.
- Registro del valor del plan.
- Registro del proximo pago.
- Boton para marcar pago mensual y renovar un mes.
- Activar/suspender desde el panel.

Fase 2:

- Integrar pasarela de pagos.
- Renovacion automática.
- Recordatorios de vencimiento.
