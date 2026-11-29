'use strict';
const asyncHandler = require('../middleware/asyncHandler');
const { toHttp, toDb } = require('../mappers/recipeMapper');

const MAX_ID = 2147483647; // mayor entero que cabe en una columna INTEGER de PostgreSQL

function createRecipeController({ recipes }) {
  // Lo que puede ver quien hace la petición: {} (sin sesión) o { role, userId }.
  const scopeOf = (req) => (req.user ? { role: req.user.role, userId: req.user.id } : {});

  // Comprueba el formato del id de la ruta (/:id).
  function parseId(req, res, next) {
    const raw = req.params.id;
    if (!/^\d+$/.test(raw) || Number(raw) < 1) {
      return res.status(400).json({ error: 'El id debe ser un entero positivo.' });
    }
    const id = Number(raw);
    if (id > MAX_ID) return res.status(404).json({ error: 'Receta no encontrada.' });
    req.recipeId = id;
    return next();
  }

  // Permisos de escritura: 404 si no existe, 403 si es de otro usuario y quien pide no es admin.
  // Va ANTES de validar el cuerpo (si el id no existe, se responde 404 sin validar).
  const loadForWrite = asyncHandler(async (req, res, next) => {
    const recipe = await recipes.findById(req.recipeId);
    if (!recipe) return res.status(404).json({ error: 'Receta no encontrada.' });
    if (req.user.role !== 'admin' && recipe.owner_id !== req.user.id) {
      return res.status(403).json({ error: 'No tienes permiso para modificar esta receta.' });
    }
    req.recipe = recipe;
    return next();
  });

  function pageResponse(res, { page, limit }, { total, items }) {
    res.set('X-Total-Count', String(total));
    return res.json({ page, limit, total, items: items.map(toHttp) });
  }

  const list = asyncHandler(async (req, res) => {
    const { page, limit, sort, order, ...filters } = req.validated;
    const result = await recipes.findPage({ scope: scopeOf(req), filters, sort, order, page, limit });
    return pageResponse(res, { page, limit }, result);
  });

  // Recetas del usuario autenticado (también sus borradores), paginadas.
  const listMine = asyncHandler(async (req, res) => {
    const { page, limit, sort, order, ...filters } = req.validated;
    const result = await recipes.findPageByOwner({ ownerId: req.user.id, filters, sort, order, page, limit });
    return pageResponse(res, { page, limit }, result);
  });

  const stats = asyncHandler(async (req, res) => res.json(await recipes.stats(scopeOf(req))));

  const getOne = asyncHandler(async (req, res) => {
    const recipe = await recipes.findVisibleById(req.recipeId, scopeOf(req));
    if (!recipe) return res.status(404).json({ error: 'Receta no encontrada.' });
    return res.json(toHttp(recipe));
  });

  const create = asyncHandler(async (req, res) => {
    // El propietario sale de la identidad autenticada, nunca del cuerpo de la petición.
    const recipe = await recipes.create(req.user.id, toDb(req.validated, { fillDefaults: true }));
    return res.status(201).location(`/recipes/${recipe.id}`).json(toHttp(recipe));
  });

  // PUT sustituye la receta entera (lo opcional que falte vuelve a "" y []).
  const replace = asyncHandler(async (req, res) => {
    const recipe = await recipes.update(req.recipeId, toDb(req.validated, { fillDefaults: true }));
    if (!recipe) return res.status(404).json({ error: 'Receta no encontrada.' });
    return res.json(toHttp(recipe));
  });

  // PATCH cambia solo los campos enviados.
  const patch = asyncHandler(async (req, res) => {
    const recipe = await recipes.update(req.recipeId, toDb(req.validated));
    if (!recipe) return res.status(404).json({ error: 'Receta no encontrada.' });
    return res.json(toHttp(recipe));
  });

  const remove = asyncHandler(async (req, res) => {
    const deleted = await recipes.remove(req.recipeId);
    if (!deleted) return res.status(404).json({ error: 'Receta no encontrada.' });
    return res.status(204).end();
  });

  return { parseId, loadForWrite, list, listMine, stats, getOne, create, replace, patch, remove };
}

module.exports = { createRecipeController };