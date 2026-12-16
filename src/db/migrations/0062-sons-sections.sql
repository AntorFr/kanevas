-- kanevas-sons-sections (AD-sons-7, B-132): the full, bounded schema of `sections_sons`.
-- The table made by 0060 has no writer yet: it is replaced, nothing to copy.
-- `son_id` has no foreign key on `sons`: an entry outlives the purge of its sound (the service
-- nulls `son_id` and keeps the name in `manquant_nom`). Rows go with their section by the cascade
-- and, for sheets and universes, by `services/sons.ts`.
DROP TABLE sections_sons;

CREATE TABLE sections_sons (
  section_id           INTEGER NOT NULL REFERENCES sections (id) ON DELETE CASCADE,
  position             INTEGER NOT NULL,
  son_id               INTEGER,
  manquant_nom         TEXT CHECK (length(manquant_nom) <= 120),
  manquant_description TEXT CHECK (length(manquant_description) <= 1000),
  manquant_ou          TEXT CHECK (length(manquant_ou) <= 500),
  libelle              TEXT NOT NULL DEFAULT '' CHECK (length(libelle) <= 120),
  lecture              TEXT CHECK (lecture IN ('fond', 'musique', 'bruitage')),
  gain_db              INTEGER NOT NULL DEFAULT 0 CHECK (typeof(gain_db) = 'integer' AND gain_db BETWEEN -24 AND 12),
  boucle               INTEGER NOT NULL DEFAULT 0 CHECK (boucle IN (0, 1)),
  consigne             TEXT NOT NULL DEFAULT '' CHECK (length(consigne) <= 500),
  PRIMARY KEY (section_id, position),
  CHECK (son_id IS NOT NULL OR (manquant_nom IS NOT NULL AND manquant_nom <> ''))
);
CREATE INDEX sections_sons_son ON sections_sons (son_id);
