import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import Field from '../components/Field.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { focusFirstError, splitErrors } from '../lib/formErrors.js';

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({ fields: {}, general: '' });
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const handleChange = (event) => setValues({ ...values, [event.target.name]: event.target.value });

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setErrors({ fields: {}, general: '' });
    try {
      await register(values.email, values.password);
      navigate('/', { replace: true });
    } catch (error) {
      const next = splitErrors(error); // 400: errores por campo; 409: correo ya registrado
      setErrors(next);
      focusFirstError(next.fields);
      setSubmitting(false);
    }
  }

  return (
    <section className="card narrow" aria-labelledby="register-title">
      <h1 id="register-title">Crear cuenta</h1>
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
        <Field id="password" label="Contraseña" hint="(8 a 72 caracteres)" error={errors.fields.password}>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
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
            {submitting ? 'Creando…' : 'Crear cuenta'}
          </button>
        </div>
      </form>
      <p>
        ¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link>
      </p>
    </section>
  );
}