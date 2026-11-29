-- 002: tabla de recetas (mismos campos y límites que la P1, más el autor)
CREATE TABLE recipes (
  id           SERIAL PRIMARY KEY,
  title        TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
  description  TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  ingredients  TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(ingredients) <= 30),
  prep_minutes INTEGER NOT NULL CHECK (prep_minutes BETWEEN 1 AND 600),
  published    BOOLEAN NOT NULL,
  category     TEXT NOT NULL CHECK (category IN ('tapas', 'cuchara', 'frios', 'postres')),
  owner_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_recipes_owner_id ON recipes(owner_id);
CREATE INDEX idx_recipes_category ON recipes(category);