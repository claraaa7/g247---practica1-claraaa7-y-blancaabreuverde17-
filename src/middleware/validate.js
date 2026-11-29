'use strict';
// Middleware reutilizable de validación con Zod.
//   validate(schema)           valida req.body
//   validate(schema, 'query')  valida req.query
// Si hay errores responde 400 con { errors: [{ field, message }] }, una entrada por incidencia.
// Si todo va bien deja los datos limpios (sin campos desconocidos y ya convertidos) en req.validated.
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.length > 0 ? issue.path.join('.') : source,
        message: issue.message,
      }));
      return res.status(400).json({ errors });
    }
    req.validated = result.data;
    return next();
  };
}

module.exports = { validate };