-- migrate: sans-cles-etrangeres
-- Migration 0064 (kanevas-sons-administration-tags, AD-sons-admin-1): the generic tag names are unique to the case
-- (a category's name among categories, a value's name inside its category) and 1 to 40 characters long.
-- Both tables are rebuilt (ids and rows kept, so `sons_tags` still points at the same values). A name that a
-- former base holds too long is cut to 40; a name that now collides with an earlier one takes its id as a suffix.
-- Played with foreign keys off, `foreign_key_check` before the commit (db.ts).

CREATE TABLE sons_categories_nouvelle (
  id       INTEGER PRIMARY KEY,
  nom      TEXT NOT NULL CHECK (length(nom) BETWEEN 1 AND 40),
  position INTEGER NOT NULL
);
INSERT INTO sons_categories_nouvelle (id, nom, position)
SELECT c.id,
       CASE WHEN EXISTS (SELECT 1 FROM sons_categories o WHERE o.id < c.id AND lower(substr(o.nom, 1, 40)) = lower(substr(c.nom, 1, 40)))
            THEN substr(c.nom, 1, 30) || ' (' || c.id || ')'
            ELSE substr(c.nom, 1, 40) END,
       c.position
  FROM sons_categories c;

CREATE TABLE sons_valeurs_nouvelle (
  id           INTEGER PRIMARY KEY,
  categorie_id INTEGER NOT NULL REFERENCES sons_categories (id) ON DELETE CASCADE,
  nom          TEXT NOT NULL CHECK (length(nom) BETWEEN 1 AND 40),
  position     INTEGER NOT NULL
);
INSERT INTO sons_valeurs_nouvelle (id, categorie_id, nom, position)
SELECT v.id, v.categorie_id,
       CASE WHEN EXISTS (SELECT 1 FROM sons_valeurs o WHERE o.categorie_id = v.categorie_id AND o.id < v.id
                            AND lower(substr(o.nom, 1, 40)) = lower(substr(v.nom, 1, 40)))
            THEN substr(v.nom, 1, 30) || ' (' || v.id || ')'
            ELSE substr(v.nom, 1, 40) END,
       v.position
  FROM sons_valeurs v;

DROP TABLE sons_valeurs;
DROP TABLE sons_categories;
ALTER TABLE sons_categories_nouvelle RENAME TO sons_categories;
ALTER TABLE sons_valeurs_nouvelle RENAME TO sons_valeurs;

CREATE UNIQUE INDEX sons_categories_nom ON sons_categories (nom COLLATE NOCASE);
CREATE UNIQUE INDEX sons_valeurs_nom ON sons_valeurs (categorie_id, nom COLLATE NOCASE);
