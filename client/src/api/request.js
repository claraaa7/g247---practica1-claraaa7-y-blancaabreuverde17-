// Módulo central de peticiones: TODAS las llamadas a la API pasan por aquí.
// Se encarga de la URL base, la cabecera Authorization, el JSON y los errores.

const BASE = '/api';
const TOKEN_KEY = 'recetas.token';

// Error de la API: guarda el código HTTP y la lista de incidencias por campo (si la hay).
export class ApiError extends Error {
  constructor(status, message, errors = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors; // [{ field, message }]
  }
}

// El token se guarda en localStorage para recuperar la sesión al recargar.
// Se envuelve en try/catch porque el navegador puede bloquear el almacenamiento.
export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* sin almacenamiento: la sesión dura lo que dure la pestaña */
  }
}

// AuthContext registra aquí qué hacer cuando la API responde 401 con un token enviado.
let onUnauthorized = () => {};
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

export async function request(path, { method = 'GET', body, signal } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(BASE + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err; // petición cancelada a propósito
    throw new ApiError(0, 'No se pudo conectar con el servidor.');
  }

  if (response.status === 204) return null;

  let data = null;
  try {
    data = await response.json();
  } catch {
    /* respuesta sin JSON */
  }

  if (!response.ok) {
    // Token caducado o cuenta borrada: se cierra la sesión en un único sitio.
    if (response.status === 401 && token) onUnauthorized();
    const errors = Array.isArray(data?.errors) ? data.errors : [];
    throw new ApiError(response.status, data?.error || errors[0]?.message || `Error ${response.status}`, errors);
  }
  return data;
}
