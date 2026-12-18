-- migrate: sans-cles-etrangeres
-- carte-allure (Monsieur, 2026-12-16: the system map draws what the reference map draws). `swn_elements` is rebuilt:
-- (1) `genre` gains `amas`, a field of asteroids drawn as rocks round its place; (2) an element on a body may now carry
-- `orbite` (its rank round the body, as a moon's: 1 is the first) and `heure` (its bearing round the body), both or neither,
-- so it is drawn round its body as the reference draws it; without them the map gives it the next rank and a spread bearing.
-- An element still has a place: a body, or an orbit and an hour, or a body with its rank and bearing round it.
-- Its place stays the body's at each read: the body moves, the element follows. Rows and ids are copied unchanged.
-- Nothing refers to the table (no REFERENCES, trigger or view); its three indexes are recreated.
CREATE TABLE swn_elements_nouveau (
  id INTEGER PRIMARY KEY,
  systeme_id INTEGER NOT NULL REFERENCES swn_systemes(id) ON DELETE CASCADE,
  cle TEXT NOT NULL CHECK (length(cle) BETWEEN 1 AND 200),
  genre TEXT NOT NULL CHECK (genre IN ('vaisseau', 'ville', 'station', 'base', 'autre', 'amas')),
  nom TEXT NOT NULL CHECK (length(nom) BETWEEN 1 AND 80),
  description TEXT CHECK (description IS NULL OR length(description) <= 2000),
  astre_id INTEGER REFERENCES swn_astres(id) ON DELETE CASCADE,
  orbite REAL,
  heure REAL,
  aspect TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(aspect) AND json_type(aspect) = 'object' AND length(aspect) <= 4000),
  fiche_id INTEGER REFERENCES fiches(id) ON DELETE SET NULL,
  secret INTEGER NOT NULL DEFAULT 0 CHECK (secret IN (0, 1)),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  version_importee INTEGER,
  UNIQUE (systeme_id, cle),
  CHECK (astre_id IS NOT NULL OR orbite IS NOT NULL),
  CHECK ((orbite IS NULL) = (heure IS NULL)),
  CHECK (orbite IS NULL OR (orbite >= 0 AND heure >= 0 AND heure < 12)),
  CHECK (astre_id IS NULL OR orbite IS NULL OR orbite > 0)
);
INSERT INTO swn_elements_nouveau
  (id, systeme_id, cle, genre, nom, description, astre_id, orbite, heure, aspect, fiche_id, secret, version, version_importee)
SELECT id, systeme_id, cle, genre, nom, description, astre_id, orbite, heure, aspect, fiche_id, secret, version, version_importee
FROM swn_elements;
DROP INDEX idx_swn_elements_systeme;
DROP INDEX idx_swn_elements_astre;
DROP INDEX idx_swn_elements_fiche;
DROP TABLE swn_elements;
ALTER TABLE swn_elements_nouveau RENAME TO swn_elements;
CREATE INDEX idx_swn_elements_systeme ON swn_elements (systeme_id);
CREATE INDEX idx_swn_elements_astre ON swn_elements (astre_id);
CREATE INDEX idx_swn_elements_fiche ON swn_elements (fiche_id);
