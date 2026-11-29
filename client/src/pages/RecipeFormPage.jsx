import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { createRecipe, getRecipe, replaceRecipe } from '../api/recipes.js';
import Field from '../components/Field.jsx';
import { ErrorMessage, Loading } from '../components/Status.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { CATEGORIES } from '../lib/constants.js';
import { focusFirstError, splitErrors } from '../lib/formErrors.js';
import NotFound from './NotFound.jsx';

const EMPTY = { title: '', prepMinutes: '', category: '', description: '', ingredients: '', published: false };

// De la receta de la API a los valores del formulario (los ingredientes pasan a una línea por ingrediente).
const toFormValues = (recipe) => ({
  title: recipe.title,
  prepMinutes: String(recipe.prepMinutes),
  category: recipe.category,
  description: recipe.description,
  ingredients: recipe.ingredients.join('\n'),
  published: recipe.published,
});

// De los valores del formulario al cuerpo JSON. Lo que está vacío no se envía y deja que sea la API
// (con Zod) quien diga qué falta: así los mensajes son los mismos que ve cualquier cliente.
function toPayload(values) {
  const payload = { title: values.title, description: values.description, published: values.published };
  if (values.prepMinutes !== '') payload.prepMinutes = Number(values.prepMinutes);
  if (values.category !== '') payload.category = values.category;
  payload.ingredients = values.ingredients
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  return payload;
}

function RecipeForm({ initial, recipeId }) {
  const navigate = useNavigate();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({ fields: {}, general: '' });
  const [submitting, setSubmitting] = useState(false);
  const editing = recipeId !== undefined;

  function handleChange(event) {
    const { name, type, checked, value } = event.target;
    setValues({ ...values, [name]: type === 'checkbox' ? checked : value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true); // el botón se desactiva: no se puede enviar dos veces
    setErrors({ fields: {}, general: '' });
    try {
      const saved = editing ? await replaceRecipe(recipeId, toPayload(values)) : await createRecipe(toPayload(values));
      navigate(`/recipes/${saved.id}`);
    } catch (error) {
      const next = splitErrors(error); // los errores de Zod salen junto a cada campo
      setErrors(next);
      focusFirstError(next.fields);
      setSubmitting(false);
    }
  }

  const invalid = (name) => Boolean(errors.fields[name]);

  return (
    <section className="card" aria-labelledby="form-title">
      <h1 id="form-title">{editing ? 'Editar receta' : 'Nueva receta'}</h1>
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          <Field id="title" label="Título" error={errors.fields.title}>
            <input id="title" name="title" type="text" maxLength={100} value={values.title} onChange={handleChange} aria-invalid={invalid('title')} aria-describedby="title-error" />
          </Field>

          <Field id="prepMinutes" label="Minutos de preparación" error={errors.fields.prepMinutes}>
            <input id="prepMinutes" name="prepMinutes" type="number" min="1" max="600" step="1" value={values.prepMinutes} onChange={handleChange} aria-invalid={invalid('prepMinutes')} aria-describedby="prepMinutes-error" />
          </Field>

          <Field id="category" label="Categoría" error={errors.fields.category}>
            <select id="category" name="category" value={values.category} onChange={handleChange} aria-invalid={invalid('category')} aria-describedby="category-error">
              <option value="">Elige una categoría</option>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>

          <Field id="description" label="Descripción" hint="(opcional, máx. 500 caracteres)" error={errors.fields.description} className="field-wide">
            <textarea id="description" name="description" rows={3} value={values.description} onChange={handleChange} aria-invalid={invalid('description')} aria-describedby="description-error" />
          </Field>

          <Field id="ingredients" label="Ingredientes" hint="(opcional, uno por línea)" error={errors.fields.ingredients} className="field-wide">
            <textarea id="ingredients" name="ingredients" rows={5} value={values.ingredients} onChange={handleChange} aria-invalid={invalid('ingredients')} aria-describedby="ingredients-error" />
          </Field>

          <div className="field field-check">
            <label className="check-label" htmlFor="published">
              <input id="published" name="published" type="checkbox" checked={values.published} onChange={handleChange} />
              Publicada
            </label>
            <p id="published-error" className="field-error" aria-live="polite">
              {errors.fields.published}
            </p>
          </div>
        </div>

        {errors.general && (
          <p className="banner-error" role="alert">
            {errors.general}
          </p>
        )}

        <div className="form-actions">
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear receta'}
          </button>
          <Link to={editing ? `/recipes/${recipeId}` : '/'} className="btn-secondary link-button">
            Cancelar
          </Link>
        </div>
      </form>
    </section>
  );
}

// Una sola pantalla para crear (/recipes/new) y editar (/recipes/:id/edit).
export default function RecipeFormPage() {
  const { id } = useParams();
  const editing = id !== undefined;

  // En edición se carga la receta con el mismo hook que usan el listado y el detalle.
  const { data: recipe, error, loading, reload } = useFetch(
    ({ signal }) => (editing ? getRecipe(id, { signal }) : Promise.resolve(null)),
    [id],
  );

  if (loading) return <Loading text="Cargando la receta…" />;
  if (error?.status === 404) return <NotFound message="Esa receta no existe o no tienes permiso para verla." />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;

  // key: si cambia la receta, el formulario se reinicia con sus datos
  return <RecipeForm key={recipe?.id ?? 'new'} initial={recipe ? toFormValues(recipe) : EMPTY} recipeId={recipe?.id} />;
}