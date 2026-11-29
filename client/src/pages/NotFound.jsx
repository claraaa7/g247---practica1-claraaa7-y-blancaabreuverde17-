import { Link } from 'react-router-dom';

export default function NotFound({ message = 'La página que buscas no existe.' }) {
  return (
    <section className="card">
      <h1>No encontrado</h1>
      <p>{message}</p>
      <Link to="/" className="btn-primary link-button">
        Volver al listado
      </Link>
    </section>
  );
}