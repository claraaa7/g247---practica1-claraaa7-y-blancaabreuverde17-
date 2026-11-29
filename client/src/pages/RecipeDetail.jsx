import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteRecipe, getRecipe } from '../api/recipes.js';
import RecipeImage from '../components/RecipeImage.jsx';
import { ErrorMessage, Loading } from '../components/Status.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { CATEGORY_LABELS } from '../lib/constants.js';
import NotFound from './NotFound.jsx';

export default function RecipeDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  // Cuando cambia el id de la URL, el hook vuelve a pedir la receta (y descarta la respuesta anterior).
  const { data: recipe, error, loading, reload } = useFetch(({ signal }) => getRecipe(id, { signal }), [id, user?.id]);

  if (loading) return <Loading text="Cargando la receta…" />;
  if (error?.status === 404) return <NotFound message="Esa receta no existe o no tienes permiso para verla." />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;

  // El propietario y el administrador pueden editar y borrar (la API lo vuelve a comprobar).
  const canEdit = user && (user.role === 'admin' || user.id === recipe.ownerId);

  async function handleDelete() {
    if (!window.confirm(`¿Borrar «${recipe.title}»? Esta acción no se puede deshacer.`)) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteRecipe(recipe.id);
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteError(err);
      setDeleting(false);
    }
  }

  return (
    <article className="card detail" aria-labelledby="recipe-title">
      <p>
        <Link to="/">← Volver al listado</Link>
      </p>
      <div className="detail-head">
        <RecipeImage recipe={recipe} size={120} />
        <div>
          <h1 id="recipe-title">{recipe.title}</h1>
          <p className="meta">
            <span className={`chip chip-${recipe.category}`}>{CATEGORY_LABELS[recipe.category] || recipe.category}</span>
            <span>{recipe.prepMinutes} min</span>
            {!recipe.published && <span className="badge-draft">Borrador</span>}
          </p>
        </div>
      </div>

      {recipe.description && <p>{recipe.description}</p>}

      <h2>Ingredientes</h2>
      {recipe.ingredients.length === 0 ? (
        <p className="empty">Esta receta no tiene ingredientes.</p>
      ) : (
        <ul className="ingredients">
          {recipe.ingredients.map((ingredient, index) => (
            <li key={`${index}-${ingredient}`}>{ingredient}</li>
          ))}
        </ul>
      )}

      {deleteError && <ErrorMessage error={deleteError} />}

      {canEdit && (
        <div className="form-actions">
          <Link to={`/recipes/${recipe.id}/edit`} className="btn-primary link-button">
            Editar
          </Link>
          <button type="button" className="btn-danger" onClick={handleDelete} disabled={deleting}>
            {deleting ? 'Borrando…' : 'Borrar'}
          </button>
        </div>
      )}
    </article>
  );
}