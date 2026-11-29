import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <>
      <header className="site-header">
        <div className="hero-text">
          <Link to="/" className="site-title">
            Recetas Caseras
          </Link>
          <p className="tagline">La cocina de siempre, a fuego lento y en familia</p>
        </div>
      </header>

      <nav className="main-nav" aria-label="Principal">
        <NavLink to="/" end>
          Recetas
        </NavLink>
        {user && <NavLink to="/recipes/new">Nueva receta</NavLink>}
        <span className="nav-spacer" />
        {user ? (
          <>
            <span className="nav-user">
              {user.email}
              {user.role === 'admin' && <span className="badge-admin">admin</span>}
            </span>
            <button type="button" className="btn-link" onClick={handleLogout}>
              Cerrar sesión
            </button>
          </>
        ) : (
          <>
            <NavLink to="/login">Iniciar sesión</NavLink>
            <NavLink to="/register">Registrarse</NavLink>
          </>
        )}
      </nav>

      <main>
        <Outlet />
      </main>

      <footer className="site-footer">
        <p>&copy; 2026 Recetas Caseras. Trabajo en pareja: Clara López y Blanca Abreu.</p>
      </footer>
    </>
  );
}