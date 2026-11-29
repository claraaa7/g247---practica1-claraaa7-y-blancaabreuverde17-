'use strict';
const express = require('express');
const logger = require('./middleware/logger');
const { createAuthController } = require('./controllers/authController');
const { createRecipeController } = require('./controllers/recipeController');
const { createAuthRouter } = require('./routes/auth');
const { createRecipesRouter } = require('./routes/recipes');

// La aplicación se construye con sus modelos (inyectables): en producción son los reales,
// en los tests se podrían sustituir.
function createApp(models = require('./models')) {
  const app = express();

  app.use(logger);
  app.use(express.json({ limit: '100kb' })); // el analizador de JSON va antes de las rutas

  app.use('/auth', createAuthRouter(createAuthController(models)));
  app.use('/recipes', createRecipesRouter(createRecipeController(models)));

  // Cualquier otra ruta: 404 en JSON
  app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }));

  // Manejador de errores (4 parámetros). Va el último y no revela detalles internos.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ errors: [{ field: 'body', message: 'JSON mal formado' }] });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'El cuerpo de la petición es demasiado grande.' });
    }
    // Clave foránea rota: el token es válido pero la cuenta ya no existe
    if (err.code === '23503') return res.status(401).json({ error: 'La cuenta ya no existe.' });
    console.error(err);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  });

  return app;
}

module.exports = { createApp };