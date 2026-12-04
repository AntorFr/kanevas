-- Agentic library (AD-agentique-1): the elements the administrator puts in the instance's
-- library, and the imports that open a non-global element to a universe or a game system.
-- Only these two tables; no data migration (the library starts empty).
CREATE TABLE elements_agentiques (
  id          INTEGER PRIMARY KEY,
  sorte       TEXT NOT NULL CHECK (sorte IN ('instruction', 'skill', 'agent')),
  nom         TEXT NOT NULL COLLATE NOCASE CHECK (length(nom) BETWEEN 1 AND 80),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 500),
  contenu     TEXT NOT NULL,
  outils      TEXT,
  global      INTEGER NOT NULL DEFAULT 0 CHECK (global IN (0, 1)),
  version     INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  cree_le     TEXT NOT NULL,
  modifie_le  TEXT NOT NULL,
  modifie_par INTEGER NOT NULL REFERENCES comptes(id),
  UNIQUE (sorte, nom),
  CHECK (sorte = 'instruction' OR length(description) >= 1),
  CHECK (length(contenu) BETWEEN 1 AND CASE sorte WHEN 'instruction' THEN 10000 ELSE 100000 END),
  CHECK (outils IS NULL OR (sorte = 'agent' AND json_valid(outils)
         AND json_type(outils) = 'array' AND json_array_length(outils) <= 60))
);

CREATE TABLE elements_agentiques_imports (
  id          INTEGER PRIMARY KEY,
  element_id  INTEGER NOT NULL REFERENCES elements_agentiques(id) ON DELETE CASCADE,
  univers_id  INTEGER REFERENCES univers(id) ON DELETE CASCADE,
  systeme_id  INTEGER REFERENCES systemes_jeu(id) ON DELETE CASCADE,
  visibilite  TEXT NOT NULL CHECK (visibilite IN ('tous', 'mj')),
  importe_le  TEXT NOT NULL,
  importe_par INTEGER NOT NULL REFERENCES comptes(id),
  CHECK ((univers_id IS NULL) <> (systeme_id IS NULL))
);

CREATE UNIQUE INDEX elements_agentiques_imports_univers
  ON elements_agentiques_imports (element_id, univers_id) WHERE univers_id IS NOT NULL;
CREATE UNIQUE INDEX elements_agentiques_imports_systeme
  ON elements_agentiques_imports (element_id, systeme_id) WHERE systeme_id IS NOT NULL;
CREATE INDEX elements_agentiques_imports_univers_idx ON elements_agentiques_imports (univers_id);
CREATE INDEX elements_agentiques_imports_systeme_idx ON elements_agentiques_imports (systeme_id);
