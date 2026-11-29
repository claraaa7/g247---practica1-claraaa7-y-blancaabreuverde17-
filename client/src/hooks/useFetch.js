import { useEffect, useState } from 'react';

// Hook reutilizable para cargar datos de la API.
//   fetcher({ signal }) -> Promise      función que hace la petición
//   deps                                cuando cambian, se vuelve a pedir
//   keepData                            si es true, mientras se recarga se sigue viendo lo anterior
// Devuelve { data, error, loading, reload }.
// Si llega una respuesta vieja (porque ya cambió el id o el filtro) se descarta: se cancela la petición.
export function useFetch(fetcher, deps, { keepData = false } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ data: keepData ? previous.data : null, error: null, loading: true }));

    fetcher({ signal: controller.signal })
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((error) => {
        if (error.name === 'AbortError') return; // petición obsoleta: se ignora
        setState({ data: null, error, loading: false });
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, reloadCount]);

  return { ...state, reload: () => setReloadCount((n) => n + 1) };
}
