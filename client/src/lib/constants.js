export const CATEGORIES = [
  { value: 'tapas', label: 'Tapas' },
  { value: 'cuchara', label: 'Platos de cuchara' },
  { value: 'frios', label: 'Platos fríos' },
  { value: 'postres', label: 'Postres' },
];

export const CATEGORY_LABELS = Object.fromEntries(CATEGORIES.map((c) => [c.value, c.label]));