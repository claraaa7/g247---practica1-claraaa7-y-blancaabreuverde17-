# Recetas Caseras · Práctica 2 (aplicación web full-stack)

Programación de Aplicaciones Web · CUNEF · Grupo G247
Trabajo en pareja: **Clara López** y **Blanca Abreu**

Blog de recetas con API REST en Express y PostgreSQL, autenticación con JWT y cliente en React (Vite).

## Dónde está la Práctica 1

La entrega de la P1 está en este mismo repositorio, marcada con la etiqueta `p1-entrega` (commit `27ffc0b394e4ab6440468adce95dd3805c80bfa3`):

```bash
git checkout p1-entrega
```

## Requisitos

- Node.js 18 o superior
- PostgreSQL 14 o superior (en local)

## Puesta en marcha desde un clon limpio

### 1. Descargar e instalar dependencias

```bash
git clone <URL-del-repositorio>
cd <carpeta-del-repositorio>
npm install
cd client
npm install
cd ..
```

### 2. Configurar PostgreSQL

Crear una base de datos vacía llamada `recetas`:

```bash
psql -U postgres -c "CREATE DATABASE recetas;"
```

Copiar el archivo de ejemplo de variables de entorno y editarlo:

```bash
cp .env.example .env        # en PowerShell: Copy-Item .env.example .env
```

| Variable | Qué es | Ejemplo |
|---|---|---|
| `DATABASE_URL` | Conexión a PostgreSQL | `postgres://postgres:TU_PASSWORD@localhost:5432/recetas` |
| `JWT_SECRET` | Texto largo y secreto para firmar los tokens | una cadena aleatoria de 32 o más caracteres |
| `PORT` | Puerto de la API (opcional) | `3000` |

El archivo `.env` no se sube al repositorio. `.env.example` sí, sin secretos.

### 3. Crear las tablas y cargar los datos

```bash
npm run migrate    # aplica las migraciones de db/migrations en orden
npm run seed       # vacía las tablas y carga 2 usuarios y 26 recetas
```

`npm run seed` se puede repetir cuando se quiera: reinicia los datos de demostración.

### 4. Arrancar la API (terminal 1)

```bash
npm start
```

Debe mostrar `API escuchando en http://localhost:3000`.

### 5. Arrancar el cliente (terminal 2)

```bash
cd client
npm run dev
```

Abrir **http://localhost:5173**. Vite reenvía las peticiones `/api/...` a la API (puerto 3000), así que no hace falta configurar CORS.

### Credenciales de demostración

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@recetas.com` | `Admin1234` |
| Usuario | `user@recetas.com` | `User1234` |

También se puede crear una cuenta nueva en `/register` (siempre con rol de usuario).

### Pruebas

```bash
npm test
```

Ejecuta 33 pruebas (Jest y Supertest) contra la API y PostgreSQL. **Al empezar recargan los datos del seed**, así que borran lo que se haya creado a mano.

## Estructura

```
db/                  migraciones SQL numeradas, migrate.js, seed.js y migration-notes.md
src/
  models/            acceso a PostgreSQL (la base de datos se inyecta)
  mappers/           traducción camelCase (API) ↔ snake_case (base de datos)
  validators/        esquemas de Zod
  middleware/        validate, autenticación JWT, logger
  controllers/       lógica de cada endpoint
  routes/            rutas de /auth y /recipes
  app.js, server.js  creación de la app y arranque
client/              aplicación React (Vite)
tests/               pruebas de la API
AI/                  agents.md y review-log.md
```

## Contrato HTTP

Los errores de validación responden `400` con `{ "errors": [{ "field": "...", "message": "..." }] }`. El resto de errores, con `{ "error": "mensaje" }`. Las rutas protegidas llevan la cabecera `Authorization: Bearer <token>`.

### Autenticación

| Método y ruta | Descripción | Respuestas |
|---|---|---|
| `POST /auth/register` | `{ email, password }` (contraseña de 8 a 72 caracteres) | `201 { id, email }`, `400`, `409` (correo repetido) |
| `POST /auth/login` | `{ email, password }` | `200 { token, user: { id, email, role } }`, `401` |
| `GET /auth/me` | Usuario del token | `200`, `401` |

La contraseña se guarda con bcrypt (coste 10). El token caduca a las 2 horas.

### Recetas

| Método y ruta | Quién | Respuestas |
|---|---|---|
| `GET /recipes` | Cualquiera (token opcional) | `200 { page, limit, total, items }`, `400` (page o limit inválidos), `401` (token inválido) |
| `GET /recipes/mine` | Con sesión | Las del usuario, también borradores. Mismos parámetros que el listado |
| `GET /recipes/stats` | Cualquiera (token opcional) | `200 { total, published, averagePrepMinutes, byCategory }` con el mismo alcance que el listado |
| `GET /recipes/:id` | Cualquiera (token opcional) | `200`, `400` (id mal formado), `404` |
| `POST /recipes` | Con sesión | `201` con cabecera `Location`, `400`, `401` |
| `PUT /recipes/:id` | Dueño o administrador | Sustituye la receta entera. `200`, `400`, `401`, `403`, `404` |
| `PATCH /recipes/:id` | Dueño o administrador | Cambia solo los campos enviados (al menos uno). `200`, `400`, `401`, `403`, `404` |
| `DELETE /recipes/:id` | Dueño o administrador | `204`, `401`, `403`, `404` |

Parámetros del listado: `page` (≥ 1, por defecto 1), `limit` (1 a 100, por defecto 10), `search` (por título), `category`, `published`, `sort` (`id`, `title` o `prepMinutes`) y `order` (`asc` o `desc`). Los demás valores mal formados se ignoran. La respuesta incluye también la cabecera `X-Total-Count`.

Receta: `{ id, title, description, ingredients, prepMinutes, category, published, ownerId, createdAt }`. Categorías: `tapas`, `cuchara`, `frios`, `postres`.

Visibilidad: sin sesión solo se ven las recetas publicadas; un usuario ve las publicadas y las suyas (también borradores); el administrador ve todas. El listado, su `total` y `/stats` usan siempre el mismo alcance. Un borrador ajeno responde `404`.

Orden de las comprobaciones al modificar: sin token `401`, receta inexistente `404`, receta de otro usuario `403` y, por último, cuerpo inválido `400`.

## Qué cambió respecto a P1

- **Persistencia:** las recetas pasan de un array en memoria a **PostgreSQL**, con migraciones numeradas y un seed. Detalle en `db/migration-notes.md`.
- **Usuarios y permisos:** registro, login con **JWT** y roles (`user` y `admin`). Las escrituras exigen sesión y solo el dueño o el administrador modifican o borran.
- **Contrato del listado:** `GET /recipes` devuelve `{ page, limit, total, items }` y no un array. La búsqueda, los filtros, el orden y la paginación se hacen en SQL.
- **Receta:** dos campos nuevos, `ownerId` y `createdAt`.
- **Endpoints nuevos:** `/auth/register`, `/auth/login`, `/auth/me` y `/recipes/mine`. `/recipes/stats` añade `byCategory`.
- **Validación:** esquemas de **Zod** con un error por campo. `PATCH` con el cuerpo vacío devuelve `400`, igual que un `id` mal formado.
- **Arquitectura:** capas `models`, `mappers`, `validators`, `middleware`, `controllers` y `routes`. La aplicación se crea con `createApp(models)`, que permite inyectar la base de datos.
- **Cliente:** el cliente de JavaScript de la P1 (carpeta `public/`) se sustituye por una aplicación **React con Vite** en `client/`: listado con búsqueda, filtros y paginación en servidor, detalle, formulario de crear y editar con los errores junto a cada campo, login, registro, rutas protegidas y página 404.
- **Configuración:** `DATABASE_URL` y `JWT_SECRET` por variables de entorno (`.env.example`).

## Cliente (React)

- **Peticiones:** un único módulo, `client/src/api/request.js`, añade el token y, si la API responde 401, cierra la sesión.
- **Sesión:** `AuthContext` guarda el usuario y el JWT en `localStorage` y recupera la sesión al recargar con `GET /auth/me`.
- **Datos:** el hook `useFetch` se usa en el listado, el detalle y el formulario de edición, y descarta las respuestas obsoletas.
- **Estados:** todas las pantallas que cargan datos muestran cargando, error (con *Reintentar*), vacío y éxito.
- **Estilos:** un único archivo, `client/src/styles.css`, con foco visible y adaptación a pantallas estrechas.

## Uso de IA

Los agentes que se han usado están descritos en `AI/agents.md` y el registro de lo que se pidió, se comprobó, se aceptó, se corrigió y se descartó está en `AI/review-log.md`.