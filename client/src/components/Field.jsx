// Campo de formulario con su etiqueta y su mensaje de error al lado (el que llega de Zod en la API).
export default function Field({ id, label, hint, error, children, className = '' }) {
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>
        {label} {hint && <span className="hint">{hint}</span>}
      </label>
      {children}
      <p id={`${id}-error`} className="field-error" aria-live="polite">
        {error}
      </p>
    </div>
  );
}
