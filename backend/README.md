# API Control de Combustible

## Requisitos
- Node.js 20 o superior
- MySQL 8+
- Proyecto Firebase con Google habilitado en Authentication
- Cuenta de servicio Firebase Admin SDK

## Instalación
1. Ejecutar `database.sql` en MySQL Workbench o consola MySQL.
2. Copiar `.env.example` como `.env` y completar los datos de conexión.
3. Descargar la clave JSON de una cuenta de servicio Firebase y guardarla como `firebase-service-account.json` dentro de `backend` (no compartirla ni subirla a Git).
4. En la carpeta `backend`: `npm install` y `npm run dev`.
5. La API queda en `http://localhost:3000/api`; comprobar `/health`.

## Seguridad
El frontend envía el ID token de Firebase como Bearer. Firebase Admin verifica el token en cada ruta privada. El UID propietario se toma exclusivamente del token verificado; las consultas, inserciones y eliminaciones quedan restringidas a ese UID. Las contraseñas de MySQL solo viven en el backend.

## Rutas
- `GET /api/health`: estado de conexión.
- `GET /api/tanqueos`: tanqueos del usuario autenticado.
- `POST /api/tanqueos`: crear tanqueo.
- `DELETE /api/tanqueos/:id`: borrar tanqueo propio.
- `GET /api/reporte`: nombre, correo, fecha del último registro y cantidad.
- `GET /api/mock/combustibles`: Mock API académica (datos ficticios de referencia, no precios oficiales).
