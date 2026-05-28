# Venta CO Cloud

Primera version web tipo servicio mensual.

## Como abrir localmente

Opcion rapida:

1. Doble clic en `Abrir-VentaProCloud.bat`.
2. Se abrira en el navegador predeterminado:

```text
http://localhost:8090
```

Opcion manual:

1. Abrir PowerShell en esta carpeta.
2. Ejecutar:

```powershell
node server.js
```

3. Abrir:

```text
http://localhost:8090
```

Funciona en navegadores modernos como Microsoft Edge, Google Chrome, Firefox y Brave.

## Usuarios iniciales

Dueño del servicio:

- Correo: `carlos.osorio0726@gmail.com`
- Clave: `admin123`

Empresa demo:

- Admin: `admin@demo.com`
- Clave: `admin123`

Usuario ventas:

- Usuario: `usuario@demo.com`
- Clave: `usuario123`

## Que trae

- Panel del dueño del servicio para crear, activar y suspender empresas.
- Datos separados por empresa.
- Login por empresa.
- Productos con precio, costo, stock, proveedor y garantia.
- Clientes.
- Nueva venta con descuento.
- Historial de ventas.
- Registro de datos de Facturacion Gratuita DIAN.
- Boton de correo desde el recibo.
- Control de mensualidad: valor del plan, proximo pago, estado de pago y boton para marcar pago mensual.

## Siguiente paso para venderlo como servicio real

Para publicarlo en internet se debe migrar el archivo JSON a una base de datos real, configurar hosting, dominio, HTTPS, backups, pagos y seguridad avanzada.

## Preparado para hosting

Esta carpeta ya incluye:

- `package.json` para ejecutar con `npm start`.
- `.env.example` con variables de configuracion.
- `Dockerfile` para servidor compatible con contenedores.
- `/api/health` para revisar si el servicio esta activo.
- `DEPLOY.md` con guia para venderlo como servicio mensual.
- `manifest.webmanifest` y `sw.js` para instalar como app web en Windows y Android cuando este publicado con HTTPS.

## Como lo abre un cliente

Cuando Venta CO Cloud este publicado en internet, el cliente entra desde cualquier navegador:

```text
https://tudominio.com
```

En Android:

1. Abrir el enlace en Chrome.
2. Menu de tres puntos.
3. Tocar `Agregar a pantalla principal` o `Instalar app`.

En Windows:

1. Abrir el enlace en Microsoft Edge o Google Chrome.
2. Usar el boton de instalar app del navegador.
3. Tambien puede dejarlo como acceso directo.

Requisito para que funcione desde cualquier computador o celular:

- Hosting publicado en internet.
- Dominio.
- HTTPS.
- Servidor encendido 24/7.

## Administracion desde cualquier PC

El dueño del servicio puede entrar desde cualquier computador Windows o navegador web a la misma URL publicada. Desde el panel del servicio puede crear empresas, activar clientes, suspender pagos vencidos, eliminar empresas y seguir administrando las empresas activas.
