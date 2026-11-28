'use strict';
// Modelo de recetas: todo el acceso a la tabla `recipes`.
// Se crea con la dependencia de base de datos (`db`): cualquier objeto con query(texto, valores) que
// devuelva { rows }. En la aplicación es el Pool de pg; en los tests puede ser otra conexión.
// Los valores siempre viajan como parámetros ($1, $2...) y las columnas de ordenación salen de una lista blanca.

const COLUMNS = 'id, title, description, ingredients, prep_minutes, category, published, owner_id, created_at';

// Lista blanca de ordenación: nombre del contrato HTTP -> columna real. Lo que no esté aquí se ignora.
const SORT_COLUMNS = { id: 'id', title: 'title', prepMinutes: 'prep_minutes' };
const ORDERS = { asc: 'ASC', desc: 'DESC' };

// Columnas que se pueden modificar con update (nunca id, owner_id ni created_at).
const UPDATABLE = ['title', 'description', 'ingredients', 'prep_minutes', 'category', 'published'];

// Construye la cláusula WHERE y la lista de valores. La visibilidad forma parte de la consulta:
//   · admin: ve todo · usuario autenticado: publicadas + las suyas · sin sesión: solo publicadas.
// `unrestricted: true` se usa solo en la consulta "por propietario", donde el dueño ve todas las suyas.
function buildWhere({ scope = {}, unrestricted = false, ownerId, filters = {} }) {
  const conditions = [];
  const values = [];
  const add = (value) => {
    values.push(value);
    return `$${values.length}`;
  };

  if (!unrestricted && scope.role !== 'admin') {
    if (scope.userId) conditions.push(`(published = TRUE OR owner_id = ${add(scope.userId)})`);
    else conditions.push('published = TRUE');
  }
  if (ownerId !== undefined) conditions.push(`owner_id = ${add(ownerId)}`);
  // strpos en vez de LIKE: así los símbolos % y _ que escriba el usuario no actúan como comodines.
  if (filters.search) conditions.push(`strpos(lower(title), lower(${add(filters.search)})) > 0`);
  if (filters.published !== undefined) conditions.push(`published = ${add(filters.published)}`);
  if (filters.category) conditions.push(`category = ${add(filters.category)}`);

  return { where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', values };
}

function createRecipeModel(db) {
  // Una consulta para el total (sobre el conjunto YA filtrado) y otra para la página pedida.
  async function queryPage(condition, { sort, order, page = 1, limit = 10 }) {
    const { where, values } = condition;
    const column = SORT_COLUMNS[sort] || 'id';
    const direction = ORDERS[order] || 'ASC';
    const offset = (page - 1) * limit;

    const totalResult = await db.query(`SELECT COUNT(*)::int AS total FROM recipes ${where}`, values);
    const itemsResult = await db.query(
      `SELECT ${COLUMNS} FROM recipes ${where}
       ORDER BY ${column} ${direction}, id ASC
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, limit, offset],
    );
    return { total: totalResult.rows[0].total, items: itemsResult.rows };
  }

  // Listado general, respetando lo que puede ver `scope` ({ role, userId } o {} si no hay sesión).
  function findPage({ scope, filters, sort, order, page, limit }) {
    return queryPage(buildWhere({ scope, filters }), { sort, order, page, limit });
  }

  // Consulta paginada por propietario: todas las recetas de un usuario, también borradores.
  function findPageByOwner({ ownerId, filters, sort, order, page, limit }) {
    return queryPage(buildWhere({ unrestricted: true, ownerId, filters }), { sort, order, page, limit });
  }

  // Sin filtro de visibilidad: lo usa la capa de permisos para decidir 404 / 403 / permitido.
  async function findById(id) {
    const { rows } = await db.query(`SELECT ${COLUMNS} FROM recipes WHERE id = $1`, [id]);
    return rows[0] || null;
  }

  // Con filtro de visibilidad: lo que ve cada rol al pedir el detalle.
  async function findVisibleById(id, scope) {
    const { where, values } = buildWhere({ scope });
    const idParam = `$${values.length + 1}`;
    const clause = where ? `${where} AND id = ${idParam}` : `WHERE id = ${idParam}`;
    const { rows } = await db.query(`SELECT ${COLUMNS} FROM recipes ${clause}`, [...values, id]);
    return rows[0] || null;
  }

  // `data` usa los nombres de columna (prep_minutes). El propietario viene de la identidad autenticada.
  async function create(ownerId, data) {
    const { rows } = await db.query(
      `INSERT INTO recipes (title, description, ingredients, prep_minutes, category, published, owner_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${COLUMNS}`,
      [
        data.title,
        data.description ?? '',
        data.ingredients ?? [],
        data.prep_minutes,
        data.category,
        data.published,
        ownerId,
      ],
    );
    return rows[0];
  }

  // Sirve para PUT (todos los campos) y PATCH (solo algunos): se actualizan únicamente las columnas
  // de la lista blanca que vengan informadas. Los nombres de columna nunca salen del cliente.
  async function update(id, fields) {
    const keys = UPDATABLE.filter((key) => fields[key] !== undefined);
    if (keys.length === 0) return findById(id);

    const assignments = keys.map((key, index) => `${key} = $${index + 1}`);
    const values = keys.map((key) => fields[key]);
    values.push(id);

    const { rows } = await db.query(
      `UPDATE recipes SET ${assignments.join(', ')} WHERE id = $${values.length} RETURNING ${COLUMNS}`,
      values,
    );
    return rows[0] || null;
  }

  async function remove(id) {
    const { rows } = await db.query('DELETE FROM recipes WHERE id = $1 RETURNING id', [id]);
    return rows.length > 0;
  }

  // Consulta agregada propia: total, publicadas, media de minutos y recuento por categoría.
  // Usa EXACTAMENTE la misma visibilidad que el listado, así /stats y el total del listado coinciden.
  async function stats(scope) {
    const { where, values } = buildWhere({ scope });
    const summary = await db.query(
      `SELECT COUNT(*)::int AS total,
              (COUNT(*) FILTER (WHERE published))::int AS published,
              ROUND(AVG(prep_minutes)::numeric, 1)::float8 AS average_prep_minutes
         FROM recipes ${where}`,
      values,
    );
    const categories = await db.query(
      `SELECT category, COUNT(*)::int AS count FROM recipes ${where} GROUP BY category ORDER BY category`,
      values,
    );
    const row = summary.rows[0];
    return {
      total: row.total,
      published: row.published,
      averagePrepMinutes: row.average_prep_minutes, // null si no hay recetas
      byCategory: Object.fromEntries(categories.rows.map((r) => [r.category, r.count])),
    };
  }

  return { findPage, findPageByOwner, findById, findVisibleById, create, update, remove, stats };
}

module.exports = { createRecipeModel, SORT_COLUMNS };