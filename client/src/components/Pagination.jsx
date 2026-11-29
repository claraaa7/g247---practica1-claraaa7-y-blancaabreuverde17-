// Paginación con el total que devuelve la API (no se calcula con lo que hay cargado).
export default function Pagination({ page, limit, total, onPage }) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return (
    <nav className="pagination" aria-label="Paginación">
      <button type="button" className="btn-secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        ← Anterior
      </button>
      <span aria-live="polite">
        Página {page} de {totalPages}
      </span>
      <button type="button" className="btn-secondary" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
        Siguiente →
      </button>
    </nav>
  );
}