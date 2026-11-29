'use strict';
// Express 4 no captura los errores de las funciones async: este envoltorio los pasa al manejador de errores.
module.exports = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);