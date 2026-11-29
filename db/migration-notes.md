# Notas de migración: de la P1 (memoria) a la P2 (PostgreSQL)

## Punto de partida

En la P1 las recetas vivían en `src/data/store.js`: un array en memoria con 8 recetas iniciales que se perdía al reiniciar el servidor, sin usuarios y sin propietario. La versión de la P1 se puede consultar con la etiqueta `p1-entrega`.

## Migraciones

| Archivo | Qué hace |
|---|---|
| `db/migrations/001_create_users.sql` | Crea `users` (correo único, hash de contraseña, rol, fecha de alta). |
| `db/migrations/002_create_recipes.sql` | Crea `recipes` con las mismas restricciones de la P1 y la clave foránea al propietario. |

Se aplican en orden con `npm run migrate`. El script guarda las ya aplicadas en la tabla `schema_migrations` y ejecuta cada archivo dentro de una transacción. Los datos iniciales se cargan después con `npm run seed`.

## Correspondencia de campos

| Campo en la API (P1 y P2) | Columna en PostgreSQL | Tipo | Cambio |
|---|---|---|---|
| `id` | `id` | `SERIAL` (clave primaria) | Antes lo asignaba el store; ahora lo genera la base de datos. |
| `title` | `title` | `TEXT`, 1–100 caracteres | Los límites pasan a ser `CHECK` además de la validación con Zod. |
| `description` | `description` | `TEXT`, máx. 500, por defecto `''` | Igual. |
| `ingredients` | `ingredients` | `TEXT[]`, máx. 30 elementos | El array de JavaScript se guarda como array nativo de PostgreSQL. |
| `prepMinutes` | `prep_minutes` | `INTEGER`, 1–600 | **Cambio de nombre**: camelCase en la API, snake_case en la base de datos. Lo traduce `src/mappers/recipeMapper.js`. |
| `category` | `category` | `TEXT` con `CHECK` (`tapas`, `cuchara`, `frios`, `postres`) | Igual. |
| `published` | `published` | `BOOLEAN` | Igual. |
| (nuevo) `ownerId` | `owner_id` | `INTEGER`, clave foránea a `users(id)`, `ON DELETE CASCADE` | **Campo nuevo** en la API. Lo fija el servidor con la sesión; el cliente no lo envía. |
| (nuevo) `createdAt` | `created_at` | `TIMESTAMPTZ`, por defecto `now()` | **Campo nuevo** en la API. |

La tabla `users` es nueva y la API nunca expone `password_hash`.

## Qué pasó con los datos existentes

- Las 8 recetas de la P1 no se migran como datos. El store en memoria no se persistía, así que no había nada que conservar. Se sustituyen por el seed.
- El seed (`db/seed.js`) crea 2 usuarios (un administrador y un usuario ordinario) y 26 recetas repartidas entre ambos, incluyendo borradores. Es idempotente: vacía las tablas y vuelve a insertar dentro de una transacción.
- Las contraseñas del seed se guardan con bcrypt (coste 10).

## Capas modificadas

- `src/models/`: nuevo. El store se sustituye por modelos que reciben la base de datos por parámetro (`createRecipeModel(db)`, `createUserModel(db)`) y hacen CRUD, paginación por propietario, búsqueda, filtros, orden y agregados en SQL.
- `src/mappers/`: nuevo. Traduce entre la API y las columnas.
- `src/validators/`: la validación se mueve a esquemas Zod con middleware; PUT y POST exigen el recurso completo y PATCH admite campos parciales.
- `src/controllers/` y `src/routes/`: pasan a ser asíncronos y comprueban permisos (401, 403, 404). Se añaden `/auth/*` y `/recipes/mine`.
- `src/app.js`: ahora exporta `createApp(models)`, para poder probar la API con una base de datos inyectada.
- Configuración: `DATABASE_URL` y `JWT_SECRET` por variables de entorno (ver `.env.example`).

## Cambios en el contrato HTTP

- `GET /recipes` devuelve `{ page, limit, total, items }` en lugar de un array. `page` y `limit` inválidos dan 400.
- Las lecturas son públicas pero con alcance por rol: sin sesión solo se ven las publicadas.
- Las escrituras exigen `Authorization: Bearer <token>` (401 sin token, 403 si la receta es de otro usuario, salvo administrador).
- `PATCH` con cuerpo vacío devuelve 400; un `id` mal formado devuelve 400.
- `GET /recipes/stats` respeta el mismo alcance que el listado y añade `byCategory`.