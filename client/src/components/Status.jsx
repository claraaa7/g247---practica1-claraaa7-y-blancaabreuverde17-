// Los cuatro estados de una pantalla que carga datos: cargando, error, vacío y éxito (lo pinta cada página).

export function Loading({ text = 'Cargando…' }) {
  return (
    <p className="status" role="status">
      {text}
    </p>
  );
}

export function ErrorMessage({ error, onRetry }) {
  return (
    <div className="banner-error" role="alert">
      <p>{error.message}</p>
      {onRetry && (
        <button type="button" className="btn-secondary" onClick={onRetry}>
          Reintentar
        </button>
      )}
    </div>
  );
}

export function Empty({ children }) {
  return <p className="empty">{children}</p>;
}