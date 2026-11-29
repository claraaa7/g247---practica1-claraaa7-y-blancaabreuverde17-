// Traduce el error de la API a lo que necesita un formulario:
//   fields:  { campo: "mensaje" }  para pintar junto a cada campo (la API manda una incidencia por campo)
//   general: texto para los errores que no son de un campo (401, 403, 409, red caída...)
export function splitErrors(error) {
  const fields = {};
  let general = '';
  if (error.errors?.length) {
    for (const issue of error.errors) {
      const name = issue.field.split('.')[0]; // "ingredients.2" -> "ingredients"
      if (name === 'body') general = general || issue.message;
      else if (!fields[name]) fields[name] = issue.message;
    }
  } else {
    general = error.message;
  }
  return { fields, general };
}

// Lleva el foco al primer campo con error (ayuda a quien usa teclado o lector de pantalla).
export function focusFirstError(fields) {
  const first = Object.keys(fields)[0];
  if (first) document.getElementById(first)?.focus();
}