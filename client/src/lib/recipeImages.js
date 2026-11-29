// Imagen propia de cada receta del recetario de la P1 (clave: título en minúsculas y sin acentos).
// Los archivos están en client/public/img.
const RECIPE_IMAGES = {
  'croquetas de jamon': 'croquetas',
  'patatas bravas': 'bravas',
  'potaje de garbanzos y espinacas': 'potaje',
  'cocido madrileno': 'cocido',
  'gazpacho andaluz': 'gazpacho',
  'ensaladilla rusa': 'ensaladilla',
  'flan casero': 'flan',
  'arroz con leche': 'arroz',
};

// Para el resto de recetas se dibuja un plato visto desde arriba. El fondo depende de la categoría y
// la comida (posiciones, tamaños y colores) sale del título: el mismo título siempre da el mismo plato.
const CATEGORY_BG = {
  tapas: ['#f6c453', '#d9822b'],
  cuchara: ['#e0793c', '#a63d1c'],
  frios: ['#8cc16a', '#3f7a3a'],
  postres: ['#f2a0b8', '#b5446e'],
};
const FOOD_COLORS = ['#c1272d', '#e8b830', '#6aa04a', '#d9822b', '#8a4f17', '#f2c25a', '#a3365a', '#5f8f3e'];

// Convierte un texto en un número (hash FNV-1a): es la "semilla" del dibujo.
function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Generador de números pseudoaleatorios con semilla (mulberry32): misma semilla, misma secuencia.
function makeRandom(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Solo se escriben números y colores de las listas de arriba en el SVG; el texto del usuario nunca se inserta.
function generatedImage(recipe) {
  const rand = makeRandom(hashString(recipe.title));
  const [c1, c2] = CATEGORY_BG[recipe.category] || CATEGORY_BG.tapas;
  let food = '';
  const pieces = 6 + Math.floor(rand() * 4);
  for (let i = 0; i < pieces; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = rand() * 20;
    const x = (48 + Math.cos(angle) * dist).toFixed(1);
    const y = (48 + Math.sin(angle) * dist).toFixed(1);
    const r = (4 + rand() * 5).toFixed(1);
    const color = FOOD_COLORS[Math.floor(rand() * FOOD_COLORS.length)];
    food += `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
  }
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">' +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>` +
    '<rect width="96" height="96" rx="18" fill="url(#g)"/>' +
    '<ellipse cx="48" cy="52" rx="38" ry="38" fill="#000" opacity=".15"/>' +
    '<circle cx="48" cy="48" r="37" fill="#fff8ec"/>' +
    '<circle cx="48" cy="48" r="29" fill="#f4e7d3"/>' +
    food +
    '</svg>';
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function imageFor(recipe) {
  const key = recipe.title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, ''); // quita los acentos
  if (RECIPE_IMAGES[key]) return `/img/${RECIPE_IMAGES[key]}.svg`;
  return generatedImage(recipe);
}