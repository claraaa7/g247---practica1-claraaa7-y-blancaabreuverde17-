import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listMyRecipes, listRecipes } from '../api/recipes.js';
import Pagination from '../components/Pagination.jsx';
import RecipeImage from '../components/RecipeImage.jsx';
import { Empty, ErrorMessage, Loading } from '../components/Status.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { CATEGORIES, CATEGORY_LABELS } from '../lib/constants.js';

const PAGE_SIZE = 6;

export default function RecipeList() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();

  // Los filtros viven en la URL: se puede recargar, volver atrás o compartir el enlace.
  const search = params.get('search') ?? '';
  const category = params.get('category') ?? '';
  const published = user ? (params.get('published') ?? '') : ''; // sin sesión solo hay publicadas
  const sort = params.get('sort') ?? 'id';
  const order = params.get('order') ?? 'asc';
  const mine = Boolean(user) && params.get('mine') === 'true';
  const page = Math.max(1, Number(params.get('page')) || 1);

  // Cambia filtros en la URL. Si no se indica la página, se vuelve a la primera.
  function update(changes) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === '' || value === false || value == null) next.delete(key);
      else next.set(key, String(value));
    }
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  }

  // El cuadro de búsqueda espera 300 ms tras la última tecla antes de pedir datos.
  const [text, setText] = useState(search);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (text.trim() !== search) update({ search: text.trim() });
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  useEffect(() => setText(search), [search]); // por si cambia con los botones del navegador

  // Búsqueda, filtros, orden y paginación los hace el servidor.
  const { data, error, loading, reload } = useFetch(
    ({ signal }) => {
      const query = { page, limit: PAGE_SIZE, search, category, published, sort, order };
      return (mine ? listMyRecipes : listRecipes)(query, { signal });
    },
    [page, search, category, published, sort, order, mine, user?.id],
    { keepData: true },
  );

  return (
    <section aria-labelledby="list-title">
      <h1 id="list-title">Recetas</h1>

      <form className="filters card" role="search" aria-label="Buscar y filtrar recetas" onSubmit={(e) => e.preventDefault()}>
        <div className="field">
          <label htmlFor="f-search">Buscar por título</label>
          <input id="f-search" type="search" placeholder="Ej. croquetas" value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="f-category">Categoría</label>
          <select id="f-category" value={category} onChange={(e) => update({ category: e.target.value })}>
            <option value="">Todas</option>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        {user && (
          <div className="field">
            <label htmlFor="f-published">Estado</label>
            <select id="f-published" value={published} onChange={(e) => update({ published: e.target.value })}>
              <option value="">Todas</option>
              <option value="true">Publicadas</option>
              <option value="false">Borradores</option>
            </select>
          </div>
        )}
        <div className="field">
          <label htmlFor="f-sort">Ordenar por</label>
          <select id="f-sort" value={sort} onChange={(e) => update({ sort: e.target.value })}>
            <option value="id">Orden de creación</option>
            <option value="title">Título</option>
            <option value="prepMinutes">Minutos</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-order">Sentido</label>
          <select id="f-order" value={order} onChange={(e) => update({ order: e.target.value })}>
            <option value="asc">Ascendente</option>
            <option value="desc">Descendente</option>
          </select>
        </div>
        {user && (
          <div className="field field-check">
            <label className="check-label" htmlFor="f-mine">
              <input id="f-mine" type="checkbox" checked={mine} onChange={(e) => update({ mine: e.target.checked })} />
              Solo mis recetas
            </label>
          </div>
        )}
      </form>

      {loading && !data && <Loading text="Cargando recetas…" />}
      {error && <ErrorMessage error={error} onRetry={reload} />}

      {data && (
        <>
          <p className="result-count" role="status">
            {data.total} {data.total === 1 ? 'receta' : 'recetas'}
          </p>

          {data.items.length === 0 ? (
            <Empty>
              {data.total > 0 ? (
                <>
                  Esta página no existe.{' '}
                  <button type="button" className="btn-link" onClick={() => update({ page: 1 })}>
                    Ir a la primera
                  </button>
                </>
              ) : (
                'No hay recetas que coincidan con la búsqueda.'
              )}
            </Empty>
          ) : (
            <ul className="recipe-grid" aria-busy={loading}>
              {data.items.map((recipe) => (
                <li key={recipe.id} className="recipe-card">
                  <RecipeImage recipe={recipe} size={72} />
                  <div className="recipe-card-body">
                    <h2>
                      <Link to={`/recipes/${recipe.id}`}>{recipe.title}</Link>
                    </h2>
                    <p className="meta">
                      <span className={`chip chip-${recipe.category}`}>{CATEGORY_LABELS[recipe.category] || recipe.category}</span>
                      <span>{recipe.prepMinutes} min</span>
                      {!recipe.published && <span className="badge-draft">Borrador</span>}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {data.total > 0 && <Pagination page={data.page} limit={data.limit} total={data.total} onPage={(p) => update({ page: p })} />}
        </>
      )}
    </section>
  );
}