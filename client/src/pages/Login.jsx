import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Field from '../components/Field.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { focusFirstError, splitErrors } from '../lib/formErrors.js';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({ fields: {}, general: '' });
  const [submitting, setSubmitting] = useState(false);

  // Si ya hay sesión no tiene sentido ver el login.
  if (user) return <Navigate to="/" replace />;

  const handleChange = (event) => setValues({ ...values, [event.target.name]: event.target.value });

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setErrors({ fields: {}, general: '' });
    try {
      await login(values.email, values.password);
      navigate(location.state?.from || '/', { replace: true }); // vuelve a donde quería ir
    } catch (error) {
      const next = splitErrors(error);
      setErrors(next);
      focusFirstError(next.fields);
      setSubmitting(false);
    }
  }

  return (
    <section className="card narrow" aria-labelledby="login-title">
      <h1 id="login-title">Iniciar sesión</h1>
      <form onSubmit={handleSubmit} noValidate>
        <Field id="email" label="Correo electrónico" error={errors.fields.email}>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={handleChange}
            aria-invalid={Boolean(errors.fields.email)}
            aria-describedby="email-error"
          />
        </Field>
        <Field id="password" label="Contraseña" error={errors.fields.password}>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={values.password}
            onChange={handleChange}
            aria-invalid={Boolean(errors.fields.password)}
            aria-describedby="password-error"
          />
        </Field>
        {errors.general && (
          <p className="banner-error" role="alert">
            {errors.general}
          </p>
        )}
        <div className="form-actions">
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Entrando…' : 'Entrar'}
          </button>
        </div>
      </form>
      <p>
        ¿No tienes cuenta? <Link to="/register">Regístrate</Link>
      </p>
    </section>
  );
}