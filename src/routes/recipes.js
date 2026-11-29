'use strict';
const express = require('express');
const { validate } = require('../middleware/validate');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { recipeSchema, recipePatchSchema, listQuerySchema } = require('../validators/recipeValidator');

function createRecipesRouter(c) {
  const router = express.Router();

  // Lecturas: públicas, pero si llega un token se usa para decidir qué recetas se ven.
  router.get('/', optionalAuth, validate(listQuerySchema, 'query'), c.list);
  // /stats y /mine van ANTES de /:id; si no, Express interpretaría "stats" como un id.
  router.get('/stats', optionalAuth, c.stats);
  router.get('/mine', authenticate, validate(listQuerySchema, 'query'), c.listMine);
  router.get('/:id', optionalAuth, c.parseId, c.getOne);

  // Escrituras: exigen sesión (401). Orden: sesión -> existe y es tuya (404/403) -> cuerpo válido (400).
  router.post('/', authenticate, validate(recipeSchema), c.create);
  router.put('/:id', authenticate, c.parseId, c.loadForWrite, validate(recipeSchema), c.replace);
  router.patch('/:id', authenticate, c.parseId, c.loadForWrite, validate(recipePatchSchema), c.patch);
  router.delete('/:id', authenticate, c.parseId, c.loadForWrite, c.remove);

  return router;
}

module.exports = { createRecipesRouter };