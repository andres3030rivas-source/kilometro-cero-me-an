# Kilómetro Cero — Control de combustible

Aplicación Angular 20 para registrar tanqueos, consultar historial y visualizar consumo/costos. La autenticación continúa con Google mediante Firebase Authentication; los registros se guardan exclusivamente en MySQL a través de una API REST Node.js/Express.

## Arquitectura
- **Frontend:** Angular 20, Firebase Authentication (Google SSO), Chart.js.
- **Backend:** Node.js + Express + Firebase Admin SDK.
- **Persistencia:** MySQL 8.
- **API de apoyo:** endpoint Mock REST para catálogo académico de combustibles.

## Puesta en marcha

### 1. MySQL
Ejecuta el archivo `database.sql` en MySQL Workbench o en la consola de MySQL. Crea la base `control_combustible` y su tabla `tanqueos`.

### 2. Backend
```bash
cd backend
cp .env.example .env
npm install
```
Completa las variables de `.env`. En Firebase Console habilita **Authentication → Sign-in method → Google** y descarga una clave privada de cuenta de servicio (Configuración del proyecto → Cuentas de servicio). Guárdala como `backend/firebase-service-account.json` o configura `GOOGLE_APPLICATION_CREDENTIALS` con su ruta absoluta. Nunca publiques esa clave.

Inicia la API:
```bash
npm run dev
```
Prueba `http://localhost:3000/api/health`.

### 3. Frontend
En `src/environments/environment.ts`, configura los datos del proyecto Firebase y `apiUrl: 'http://localhost:3000/api'`. Luego, desde la raíz:
```bash
npm install
npm start
```
Abre `http://localhost:4200` e inicia sesión con Google.

## Funcionalidades y requisitos
- Google SSO con Firebase Authentication.
- API valida el ID token con Firebase Admin SDK.
- MySQL almacena los tanqueos; el UID se obtiene del token verificado, no del formulario.
- Listado y eliminación limitados al UID autenticado.
- Reporte: nombre, correo, fecha del último registro y cantidad de registros del usuario.
- Gráficas de consumo y costo construidas a partir de los registros recibidos desde MySQL.
- Cada inicio de dashboard consulta `/api/mock/combustibles`, una API REST Mock relacionada con el tema. Sus valores son demostrativos y no deben presentarse como precios oficiales.

## Endpoints
| Método | Ruta | Acceso | Función |
|---|---|---|---|
| GET | `/api/health` | Público | Estado API/MySQL |
| GET | `/api/tanqueos` | Token Firebase | Historial propio |
| POST | `/api/tanqueos` | Token Firebase | Crear registro propio |
| DELETE | `/api/tanqueos/:id` | Token Firebase | Eliminar registro propio |
| GET | `/api/reporte` | Token Firebase | Reporte personalizado |
| GET | `/api/mock/combustibles` | Público | Catálogo Mock API |

**Importante:** Firestore deja de utilizarse para guardar registros. Firebase se conserva únicamente como proveedor de identidad Google. Si tienes registros antiguos en Firestore, deben exportarse/importarse a MySQL por separado; esta modificación no borra los datos existentes.
