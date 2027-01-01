-- Migration 0071 (kanevas-personnages-progression, number taken at merge, AD-51; AD-personnages-17, AD-personnages-progression-5):
-- the ninth nature of the character catalogue, `progression`, written as the eight of 0069, and the withdrawals of the catalogue
-- recreated to admit it (SQLite cannot widen a CHECK), each row kept with its version. No row is inserted: an instance receives
-- its progression through the import, never from a migration.

CREATE TABLE swn_catalogue_progression (
  proprietaire TEXT NOT NULL CHECK (proprietaire IN ('systeme', 'univers')),
  systeme_id INTEGER REFERENCES systemes_jeu(id) ON DELETE CASCADE,
  univers_id INTEGER REFERENCES univers(id) ON DELETE CASCADE,
  cle TEXT NOT NULL CHECK (length(cle) BETWEEN 1 AND 64),
  nom TEXT NOT NULL CHECK (length(nom) BETWEEN 1 AND 200),
  nom_en TEXT,
  description TEXT,
  source TEXT,
  resume TEXT,
  donnees TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(donnees)),
  masque INTEGER NOT NULL DEFAULT 0 CHECK (masque IN (0, 1)),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  version_catalogue TEXT NOT NULL,
  CHECK ((proprietaire = 'systeme' AND systeme_id IS NOT NULL AND univers_id IS NULL)
      OR (proprietaire = 'univers' AND univers_id IS NOT NULL AND systeme_id IS NULL)),
  CHECK (proprietaire = 'univers' OR masque = 0)
);
CREATE UNIQUE INDEX swn_catalogue_progression_systeme ON swn_catalogue_progression(systeme_id, cle) WHERE proprietaire = 'systeme';
CREATE UNIQUE INDEX swn_catalogue_progression_univers ON swn_catalogue_progression(univers_id, cle) WHERE proprietaire = 'univers';

CREATE TABLE swn_personnages_retraits_nouvelle (
  univers_id INTEGER NOT NULL REFERENCES univers(id) ON DELETE CASCADE,
  nature TEXT NOT NULL CHECK (nature IN ('competences', 'origines', 'classes', 'talents', 'disciplines', 'techniques', 'equipement', 'especes', 'progression')),
  cle TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  PRIMARY KEY (univers_id, nature, cle)
);

INSERT INTO swn_personnages_retraits_nouvelle (univers_id, nature, cle, version)
SELECT univers_id, nature, cle, version FROM swn_personnages_retraits;
DROP TABLE swn_personnages_retraits;
ALTER TABLE swn_personnages_retraits_nouvelle RENAME TO swn_personnages_retraits;
