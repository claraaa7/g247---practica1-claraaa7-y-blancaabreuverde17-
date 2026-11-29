import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { login as apiLogin, register as apiRegister, fetchMe } from '../api/auth.js';
import { getToken, setToken, setUnauthorizedHandler } from '../api/request.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // { id, email, role } o null
  const [ready, setReady] = useState(false); // false mientras se recupera la sesión guardada

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  // Si la API responde 401 a una petición con token, se cierra la sesión.
  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, [logout]);

  // Al abrir o recargar la página: si hay un token guardado, se pregunta a la API quién es.
  useEffect(() => {
    if (!getToken()) {
      setReady(true);
      return undefined;
    }
    let cancelled = false;
    fetchMe()
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch(() => {
        /* 401: el manejador ya cerró la sesión. Otro error: se queda sin usuario */
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email, password) => {
    setToken(null); // por si quedaba un token viejo
    const { token, user: loggedIn } = await apiLogin(email, password);
    setToken(token);
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const register = useCallback(
    async (email, password) => {
      await apiRegister(email, password);
      return login(email, password); // tras registrarse se inicia sesión directamente
    },
    [login],
  );

  const value = useMemo(() => ({ user, login, register, logout }), [user, login, register, logout]);

  if (!ready) return <p className="status">Recuperando la sesión…</p>;
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return context;
} 
