'use strict';
// Esquemas de Zod para recetas y para la consulta del listado.
const { z } = require('zod');

const CATEGORIES = ['tapas', 'cuchara', 'frios', 'postres'];

const shape = {
  title: z
    .string({ error: 'El título es obligatorio y debe ser texto.' })
    .trim()
    .min(1, 'El título no puede estar vacío.')
    .max(100, 'El título admite como máximo 100 caracteres.'),
  prepMinutes: z
    .number({ error: 'Los minutos son obligatorios y deben ser un número.' })
    .int('Los minutos deben ser un número entero.')
    .min(1, 'Los minutos deben estar entre 1 y 600.')
    .max(600, 'Los minutos deben estar entre 1 y 600.'),
  category: z.enum(CATEGORIES, { error: `La categoría debe ser una de: ${CATEGORIES.join(', ')}.` }),
  published: z.boolean({ error: 'published debe ser un booleano (true o false).' }),
  description: z
    .string({ error: 'La descripción debe ser texto.' })
    .trim()
    .max(500, 'La descripción admite como máximo 500 caracteres.'),
  ingredients: z
    .array(
      z.string({ error: 'Cada ingrediente debe ser texto.' }).trim().min(1, 'Un ingrediente no puede estar vacío.').max(100, 'Cada ingrediente admite como máximo 100 caracteres.'),
      { error: 'Los ingredientes deben ser una lista de textos.' },
    )
    .max(30, 'Se admiten como máximo 30 ingredientes.'),
};

// Validación COMPLETA (POST y PUT): título, minutos, categoría y publicada son obligatorios;
// descripción e ingredientes son opcionales (si faltan, el mapper pone "" y []).
// z.object descarta los campos que no declara (id, ownerId, extras...).
const recipeSchema = z.object({
  title: shape.title,
  prepMinutes: shape.prepMinutes,
  category: shape.category,
  published: shape.published,
  description: shape.description.optional(),
  ingredients: shape.ingredients.optional(),
});

// Validación PARCIAL (PATCH): los mismos campos y reglas, pero todos opcionales, y al menos uno.
const recipePatchSchema = z
  .object(shape)
  .partial()
  .refine((data) => Object.keys(data).length > 0, { error: 'Envía al menos un campo válido para modificar.' });

// Consulta del listado (req.query). page y limit se validan (400 si no son válidos);
// el resto de parámetros, si están mal formados, se ignoran como en P1.
const intParam = (min, max, message) =>
  z
    .string()
    .regex(/^\d+$/, message)
    .transform(Number)
    .pipe(z.number().int().min(min, message).max(max, message));

const listQuerySchema = z.object({
  page: intParam(1, 1000000, 'page debe ser un entero mayor o igual que 1.').default(1),
  limit: intParam(1, 100, 'limit debe ser un entero entre 1 y 100.').default(10),
  search: z.string().trim().max(100).optional().catch(undefined),
  published: z.enum(['true', 'false']).transform((v) => v === 'true').optional().catch(undefined),
  category: z.enum(CATEGORIES).optional().catch(undefined),
  sort: z.enum(['id', 'title', 'prepMinutes']).optional().catch(undefined),
  order: z.enum(['asc', 'desc']).optional().catch(undefined),
});

module.exports = { recipeSchema, recipePatchSchema, listQuerySchema, CATEGORIES };