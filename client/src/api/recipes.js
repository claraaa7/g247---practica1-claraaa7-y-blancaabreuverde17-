import { request } from './request.js';

// Convierte un objeto en ?a=1&b=2 sin incluir los valores vacíos.
function toQuery(params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== '' && value !== undefined && value !== null) query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}

export const listRecipes = (params, options) => request(`/recipes${toQuery(params)}`, options);
export const listMyRecipes = (params, options) => request(`/recipes/mine${toQuery(params)}`, options);
export const getRecipe = (id, options) => request(`/recipes/${id}`, options);
export const createRecipe = (data) => request('/recipes', { method: 'POST', body: data });
export const replaceRecipe = (id, data) => request(`/recipes/${id}`, { method: 'PUT', body: data });
export const deleteRecipe = (id) => request(`/recipes/${id}`, { method: 'DELETE' });