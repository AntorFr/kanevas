-- kanevas-sons-bibliotheque-donnees (AD-sons-1, AD-sons-2, B-135; numbered 0060 when the slice entered the feature, AD-51).
-- The sound library: a common part (`sons`), one row per file on disk (`sons_octets`), the part per library
-- (`sons_bibliotheques`, a library being a universe or a system's space), the former keys, the entries of a
-- section (empty here) and the generic categories. The limit of a map background becomes the limit of every file.

CREATE TABLE sons_octets (
  id         INTEGER PRIMARY KEY,
  empreinte  TEXT NOT NULL UNIQUE,
  disque     TEXT NOT NULL UNIQUE,
  taille     INTEGER NOT NULL CHECK (taille > 0),
  format     TEXT NOT NULL CHECK (format IN ('mp3', 'ogg', 'flac', 'wav', 'm4a')),
  duree_ms   INTEGER,
  debit      INTEGER,
  frequence  INTEGER,
  canaux     INTEGER,
  lufs       REAL,
  crete_dbtp REAL,
  lra        REAL,
  mesure_le  TEXT
);

CREATE TABLE sons (
  id                  INTEGER PRIMARY KEY,
  cle                 TEXT NOT NULL UNIQUE,
  nom                 TEXT NOT NULL CHECK (length(nom) BETWEEN 1 AND 200),
  type                TEXT NOT NULL CHECK (type IN ('musique', 'fond', 'bruitage')),
  description         TEXT NOT NULL DEFAULT '',
  source              TEXT NOT NULL DEFAULT '',
  auteur              TEXT NOT NULL DEFAULT '',
  licence             TEXT NOT NULL DEFAULT '',
  adresse             TEXT NOT NULL DEFAULT '',
  reference_origine   TEXT,
  boucle_sans_couture INTEGER NOT NULL DEFAULT 0 CHECK (boucle_sans_couture IN (0, 1)),
  ecoute              INTEGER NOT NULL DEFAULT 0 CHECK (ecoute IN (0, 1)),
  prive               INTEGER NOT NULL DEFAULT 0 CHECK (prive IN (0, 1)),
  octets_id           INTEGER NOT NULL REFERENCES sons_octets (id) ON DELETE RESTRICT,
  version             INTEGER NOT NULL DEFAULT 1,
  depose_le           TEXT NOT NULL,
  modifie_le          TEXT NOT NULL
);
CREATE INDEX sons_octets_id ON sons (octets_id);

CREATE TABLE sons_cles_anciennes (
  cle       TEXT PRIMARY KEY,
  son_id    INTEGER NOT NULL REFERENCES sons (id) ON DELETE CASCADE,
  change_le TEXT NOT NULL
);

CREATE TABLE sons_bibliotheques (
  son_id      INTEGER NOT NULL REFERENCES sons (id) ON DELETE CASCADE,
  univers_id  INTEGER NOT NULL REFERENCES univers (id) ON DELETE CASCADE,
  visibilite  TEXT NOT NULL CHECK (visibilite IN ('joueurs', 'mj')),
  notes       TEXT NOT NULL DEFAULT '',
  notes_public TEXT NOT NULL DEFAULT '',
  ajoute_le   TEXT NOT NULL,
  UNIQUE (son_id, univers_id)
);
CREATE INDEX sons_bibliotheques_univers ON sons_bibliotheques (univers_id);

CREATE TABLE sections_sons (
  section_id           INTEGER NOT NULL REFERENCES sections (id) ON DELETE CASCADE,
  position             INTEGER NOT NULL,
  son_id               INTEGER REFERENCES sons (id) ON DELETE SET NULL,
  manquant_nom         TEXT,
  manquant_description TEXT,
  manquant_ou          TEXT,
  libelle              TEXT NOT NULL DEFAULT '',
  lecture              TEXT CHECK (lecture IN ('fond', 'musique', 'bruitage')),
  gain_db              REAL,
  boucle               INTEGER NOT NULL DEFAULT 0 CHECK (boucle IN (0, 1)),
  consigne             TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (section_id, position)
);
CREATE INDEX sections_sons_son ON sections_sons (son_id);

CREATE TABLE sons_categories (
  id       INTEGER PRIMARY KEY,
  nom      TEXT NOT NULL UNIQUE,
  position INTEGER NOT NULL
);
CREATE TABLE sons_valeurs (
  id           INTEGER PRIMARY KEY,
  categorie_id INTEGER NOT NULL REFERENCES sons_categories (id) ON DELETE CASCADE,
  nom          TEXT NOT NULL,
  position     INTEGER NOT NULL,
  UNIQUE (categorie_id, nom)
);
INSERT INTO sons_categories (nom, position) VALUES ('Genre', 1), ('Émotion', 2);

-- One limit for every file (B-135): same value, new key.
UPDATE reglages_instance SET cle = 'fichiers_max_mo' WHERE cle = 'fond_carte_max_mo';
