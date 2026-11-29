'use strict';
// Traduce entre los nombres del contrato HTTP (camelCase: prepMinutes, ownerId) y los de la base de
// datos (snake_case: prep_minutes, owner_id). Así la API no cambia de cara al cliente aunque la tabla sí.

// Campo HTTP -> columna. Es también la lista de campos que se aceptan al escribir.
const HTTP_TO_DB = {
  title: 'title',
  description: 'description',
  ingredients: 'ingredients',
  prepMinutes: 'prep_minutes',
  category: 'category',
  published: 'published',
};

// Fila de la base de datos -> objeto del contrato HTTP
function toHttp(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    ingredients: row.ingredients,
    prepMinutes: row.prep_minutes,
    category: row.category,
    published: row.published,
    ownerId: row.owner_id,
    createdAt: row.created_at,
  };
}

// Datos HTTP (ya validados) -> columnas. Solo pasan los campos de HTTP_TO_DB que vengan informados.
// Con `fillDefaults` (POST y PUT) los opcionales ausentes se rellenan: descripción "" e ingredientes [].
function toDb(data, { fillDefaults = false } = {}) {
  const result = {};
  for (const [field, column] of Object.entries(HTTP_TO_DB)) {
    if (data[field] !== undefined) result[column] = data[field];
  }
  if (fillDefaults) {
    if (result.description === undefined) result.description = '';
    if (result.ingredients === undefined) result.ingredients = [];
  }
  return result;
}

module.exports = { toHttp, toDb };