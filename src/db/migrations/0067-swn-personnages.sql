-- migrate: sans-cles-etrangeres
-- Migration 0067 (kanevas-personnages-socle-migration, number taken at merge, AD-51; AD-personnages-4, 14, AD-personnages-socle-6, AD-147):
-- the character as an object of its own (`swn_personnages`), its creation draft (`swn_personnages_brouillons`), the eight catalogue
-- natures of the tool (written as those of the ship designer, 0024), and the universe's history extended with the objects
-- `personnage` and `brouillon`, the columns `personnage_id` and `geste`, and the triggers of the two tables.
-- `historique.objet` gains two values: SQLite cannot widen a CHECK, so the table is recreated (ids and lines kept, as 0058).
-- No existing row is rewritten. Only src/services/swn/personnages.ts reads or writes `swn_personnages*` (AD-2); no draft is written in this slice.

CREATE TABLE swn_personnages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  univers_id INTEGER NOT NULL REFERENCES univers (id) ON DELETE CASCADE,
  cle TEXT NOT NULL CHECK (length(cle) BETWEEN 1 AND 64),
  fiche_id INTEGER REFERENCES fiches (id) ON DELETE SET NULL,
  compte_id INTEGER REFERENCES comptes (id) ON DELETE SET NULL,
  libre INTEGER NOT NULL DEFAULT 0 CHECK (libre IN (0, 1)),
  histoire TEXT NOT NULL CHECK (json_valid(histoire)),
  etat_jeu TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(etat_jeu)),
  xp INTEGER NOT NULL DEFAULT 0 CHECK (typeof(xp) = 'integer' AND xp >= 0),
  credits INTEGER NOT NULL DEFAULT 0 CHECK (typeof(credits) = 'integer' AND credits >= 0),
  version_reglages TEXT,
  version_catalogue TEXT,
  resultat TEXT CHECK (resultat IS NULL OR json_valid(resultat)),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  version_jeu INTEGER NOT NULL DEFAULT 1 CHECK (version_jeu >= 1)
);
CREATE UNIQUE INDEX swn_personnages_cle ON swn_personnages (univers_id, cle);
CREATE UNIQUE INDEX swn_personnages_fiche ON swn_personnages (fiche_id) WHERE fiche_id IS NOT NULL;
CREATE INDEX swn_personnages_compte ON swn_personnages (univers_id, compte_id);

CREATE TABLE swn_personnages_brouillons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  compte_id INTEGER NOT NULL REFERENCES comptes (id) ON DELETE CASCADE,
  univers_id INTEGER NOT NULL REFERENCES univers (id) ON DELETE CASCADE,
  choix TEXT NOT NULL CHECK (json_valid(choix)),
  etape TEXT NOT NULL,
  modifie_le TEXT NOT NULL,
  UNIQUE (compte_id, univers_id)
);

CREATE TABLE swn_catalogue_competences (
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
CREATE UNIQUE INDEX swn_catalogue_competences_systeme ON swn_catalogue_competences(systeme_id, cle) WHERE proprietaire = 'systeme';
CREATE UNIQUE INDEX swn_catalogue_competences_univers ON swn_catalogue_competences(univers_id, cle) WHERE proprietaire = 'univers';

CREATE TABLE swn_catalogue_origines (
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
CREATE UNIQUE INDEX swn_catalogue_origines_systeme ON swn_catalogue_origines(systeme_id, cle) WHERE proprietaire = 'systeme';
CREATE UNIQUE INDEX swn_catalogue_origines_univers ON swn_catalogue_origines(univers_id, cle) WHERE proprietaire = 'univers';

CREATE TABLE swn_catalogue_classes (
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
CREATE UNIQUE INDEX swn_catalogue_classes_systeme ON swn_catalogue_classes(systeme_id, cle) WHERE proprietaire = 'systeme';
CREATE UNIQUE INDEX swn_catalogue_classes_univers ON swn_catalogue_classes(univers_id, cle) WHERE proprietaire = 'univers';

CREATE TABLE swn_catalogue_talents (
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
CREATE UNIQUE INDEX swn_catalogue_talents_systeme ON swn_catalogue_talents(systeme_id, cle) WHERE proprietaire = 'systeme';
CREATE UNIQUE INDEX swn_catalogue_talents_univers ON swn_catalogue_talents(univers_id, cle) WHERE proprietaire = 'univers';

CREATE TABLE swn_catalogue_disciplines (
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
CREATE UNIQUE INDEX swn_catalogue_disciplines_systeme ON swn_catalogue_disciplines(systeme_id, cle) WHERE proprietaire = 'systeme';
CREATE UNIQUE INDEX swn_catalogue_disciplines_univers ON swn_catalogue_disciplines(univers_id, cle) WHERE proprietaire = 'univers';

CREATE TABLE swn_catalogue_techniques (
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
CREATE UNIQUE INDEX swn_catalogue_techniques_systeme ON swn_catalogue_techniques(systeme_id, cle) WHERE proprietaire = 'systeme';
CREATE UNIQUE INDEX swn_catalogue_techniques_univers ON swn_catalogue_techniques(univers_id, cle) WHERE proprietaire = 'univers';

CREATE TABLE swn_catalogue_equipement (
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
CREATE UNIQUE INDEX swn_catalogue_equipement_systeme ON swn_catalogue_equipement(systeme_id, cle) WHERE proprietaire = 'systeme';
CREATE UNIQUE INDEX swn_catalogue_equipement_univers ON swn_catalogue_equipement(univers_id, cle) WHERE proprietaire = 'univers';

CREATE TABLE swn_catalogue_especes (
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
CREATE UNIQUE INDEX swn_catalogue_especes_systeme ON swn_catalogue_especes(systeme_id, cle) WHERE proprietaire = 'systeme';
CREATE UNIQUE INDEX swn_catalogue_especes_univers ON swn_catalogue_especes(univers_id, cle) WHERE proprietaire = 'univers';

CREATE TABLE swn_catalogue_personnages_retraits (
  univers_id INTEGER NOT NULL REFERENCES univers(id) ON DELETE CASCADE,
  nature TEXT NOT NULL CHECK (nature IN ('competences', 'origines', 'classes', 'talents', 'disciplines', 'techniques', 'equipement', 'especes')),
  cle TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  PRIMARY KEY (univers_id, nature, cle)
);

-- The gesture the service sets for the write; the triggers copy it. Null = « inconnu ».
ALTER TABLE contexte_ecriture ADD COLUMN geste TEXT;

PRAGMA legacy_alter_table = ON;

CREATE TABLE historique_nouvelle (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  univers_id      INTEGER NOT NULL,
  fiche_id        INTEGER,
  fiche_cle       TEXT NOT NULL,
  fiche_titre     TEXT NOT NULL,
  objet           TEXT NOT NULL CHECK (objet IN ('entete', 'section', 'relation', 'fiche', 'personnage', 'brouillon')),
  objet_cle       TEXT,
  action          TEXT NOT NULL CHECK (action IN ('creee', 'modifiee', 'supprimee', 'detachee')),
  empreinte_apres TEXT,
  compte_id       INTEGER REFERENCES comptes (id),
  jeton_id        INTEGER REFERENCES jetons_api (id),
  origine         TEXT NOT NULL CHECK (origine IN ('ecran', 'assistant', 'import', 'mcp', 'outil', 'inconnu')),
  lot_id          INTEGER,
  cree_le         TEXT NOT NULL,
  valeur_avant    TEXT CHECK (valeur_avant IS NULL OR json_valid(valeur_avant)),
  personnage_id   INTEGER,
  geste           TEXT
);

INSERT INTO historique_nouvelle (id, univers_id, fiche_id, fiche_cle, fiche_titre, objet, objet_cle, action, empreinte_apres, compte_id, jeton_id, origine, lot_id, cree_le, valeur_avant)
SELECT id, univers_id, fiche_id, fiche_cle, fiche_titre, objet, objet_cle, action, empreinte_apres, compte_id, jeton_id, origine, lot_id, cree_le, valeur_avant FROM historique;

DROP TABLE historique;
ALTER TABLE historique_nouvelle RENAME TO historique;

PRAGMA legacy_alter_table = OFF;

CREATE INDEX historique_univers ON historique (univers_id, id DESC);
CREATE INDEX historique_fiche ON historique (fiche_id, id DESC);
CREATE INDEX historique_cree_le ON historique (cree_le);
CREATE INDEX historique_personnage ON historique (personnage_id, id DESC);

-- A character: one line per write, in its transaction. `valeur_avant` = the previous values of the columns the write changed
-- (a tick of play: `etat_jeu` alone); a deletion keeps the whole row. `fiche_id` is null on these lines; `fiche_cle` and
-- `fiche_titre` carry the character's key and name at the time.
CREATE TRIGGER historique_personnages_ai AFTER INSERT ON swn_personnages
  WHEN COALESCE((SELECT origine FROM contexte_ecriture WHERE id = 1), 'inconnu') <> 'systeme'
  BEGIN
    INSERT INTO historique (univers_id, fiche_id, fiche_cle, fiche_titre, objet, objet_cle, action, compte_id, jeton_id, origine, lot_id, cree_le, valeur_avant, personnage_id, geste)
    SELECT p.univers_id, NULL, p.cle, COALESCE(json_extract(p.histoire, '$.identite.nom'), ''), 'personnage', p.cle, 'creee', c.compte_id, c.jeton_id, COALESCE(c.origine, 'inconnu'), c.lot_id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL, p.id, c.geste
      FROM swn_personnages p LEFT JOIN contexte_ecriture c ON c.id = 1
     WHERE p.id = NEW.id;
  END;

CREATE TRIGGER historique_personnages_au AFTER UPDATE OF histoire, etat_jeu, xp, credits, compte_id, fiche_id, libre ON swn_personnages
  WHEN COALESCE((SELECT origine FROM contexte_ecriture WHERE id = 1), 'inconnu') <> 'systeme'
   AND (OLD.histoire IS NOT NEW.histoire OR OLD.etat_jeu IS NOT NEW.etat_jeu OR OLD.xp IS NOT NEW.xp OR OLD.credits IS NOT NEW.credits
        OR OLD.compte_id IS NOT NEW.compte_id OR OLD.fiche_id IS NOT NEW.fiche_id OR OLD.libre IS NOT NEW.libre)
  BEGIN
    INSERT INTO historique (univers_id, fiche_id, fiche_cle, fiche_titre, objet, objet_cle, action, compte_id, jeton_id, origine, lot_id, cree_le, valeur_avant, personnage_id, geste)
    SELECT p.univers_id, NULL, p.cle, COALESCE(json_extract(p.histoire, '$.identite.nom'), ''), 'personnage', p.cle, 'modifiee', c.compte_id, c.jeton_id, COALESCE(c.origine, 'inconnu'), c.lot_id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
           json_remove(
             json_object('histoire', json(OLD.histoire), 'etat_jeu', json(OLD.etat_jeu), 'xp', OLD.xp, 'credits', OLD.credits,
                         'compte_id', OLD.compte_id, 'fiche_id', OLD.fiche_id, 'libre', OLD.libre),
             CASE WHEN OLD.histoire IS NEW.histoire THEN '$.histoire' ELSE '$.-' END,
             CASE WHEN OLD.etat_jeu IS NEW.etat_jeu THEN '$.etat_jeu' ELSE '$.-' END,
             CASE WHEN OLD.xp IS NEW.xp THEN '$.xp' ELSE '$.-' END,
             CASE WHEN OLD.credits IS NEW.credits THEN '$.credits' ELSE '$.-' END,
             CASE WHEN OLD.compte_id IS NEW.compte_id THEN '$.compte_id' ELSE '$.-' END,
             CASE WHEN OLD.fiche_id IS NEW.fiche_id THEN '$.fiche_id' ELSE '$.-' END,
             CASE WHEN OLD.libre IS NEW.libre THEN '$.libre' ELSE '$.-' END),
           p.id, c.geste
      FROM swn_personnages p LEFT JOIN contexte_ecriture c ON c.id = 1
     WHERE p.id = NEW.id;
  END;

CREATE TRIGGER historique_personnages_bd BEFORE DELETE ON swn_personnages
  WHEN COALESCE((SELECT origine FROM contexte_ecriture WHERE id = 1), 'inconnu') <> 'systeme'
  BEGIN
    INSERT INTO historique (univers_id, fiche_id, fiche_cle, fiche_titre, objet, objet_cle, action, compte_id, jeton_id, origine, lot_id, cree_le, valeur_avant, personnage_id, geste)
    SELECT OLD.univers_id, NULL, OLD.cle, COALESCE(json_extract(OLD.histoire, '$.identite.nom'), ''), 'personnage', OLD.cle, 'supprimee', c.compte_id, c.jeton_id, COALESCE(c.origine, 'inconnu'), c.lot_id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
           json_object('cle', OLD.cle, 'fiche_id', OLD.fiche_id, 'compte_id', OLD.compte_id, 'libre', OLD.libre, 'histoire', json(OLD.histoire), 'etat_jeu', json(OLD.etat_jeu),
                       'xp', OLD.xp, 'credits', OLD.credits, 'version_reglages', OLD.version_reglages, 'version_catalogue', OLD.version_catalogue,
                       'resultat', json(OLD.resultat), 'version', OLD.version, 'version_jeu', OLD.version_jeu),
           OLD.id, c.geste
      FROM (SELECT 1) LEFT JOIN contexte_ecriture c ON c.id = 1;
  END;

-- A deleted character keeps its lines (30 days of values, then 90 of trace) with no `personnage_id`.
CREATE TRIGGER historique_personnages_ad AFTER DELETE ON swn_personnages BEGIN
  UPDATE historique SET personnage_id = NULL WHERE personnage_id = OLD.id;
END;

-- A draft: the same, as the object `brouillon` (no `personnage_id`; `fiche_cle` is `brouillon`, the title the name typed so far).
CREATE TRIGGER historique_brouillons_ai AFTER INSERT ON swn_personnages_brouillons
  WHEN COALESCE((SELECT origine FROM contexte_ecriture WHERE id = 1), 'inconnu') <> 'systeme'
  BEGIN
    INSERT INTO historique (univers_id, fiche_id, fiche_cle, fiche_titre, objet, objet_cle, action, compte_id, jeton_id, origine, lot_id, cree_le, valeur_avant, personnage_id, geste)
    SELECT NEW.univers_id, NULL, 'brouillon', COALESCE(NULLIF(json_extract(NEW.choix, '$.identite.nom'), ''), 'Nouveau personnage'), 'brouillon', NULL, 'creee', c.compte_id, c.jeton_id, COALESCE(c.origine, 'inconnu'), c.lot_id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL, NULL, c.geste
      FROM (SELECT 1) LEFT JOIN contexte_ecriture c ON c.id = 1;
  END;

CREATE TRIGGER historique_brouillons_au AFTER UPDATE OF choix, etape ON swn_personnages_brouillons
  WHEN COALESCE((SELECT origine FROM contexte_ecriture WHERE id = 1), 'inconnu') <> 'systeme' AND (OLD.choix IS NOT NEW.choix OR OLD.etape IS NOT NEW.etape)
  BEGIN
    INSERT INTO historique (univers_id, fiche_id, fiche_cle, fiche_titre, objet, objet_cle, action, compte_id, jeton_id, origine, lot_id, cree_le, valeur_avant, personnage_id, geste)
    SELECT NEW.univers_id, NULL, 'brouillon', COALESCE(NULLIF(json_extract(NEW.choix, '$.identite.nom'), ''), 'Nouveau personnage'), 'brouillon', NULL, 'modifiee', c.compte_id, c.jeton_id, COALESCE(c.origine, 'inconnu'), c.lot_id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
           json_remove(json_object('choix', json(OLD.choix), 'etape', OLD.etape),
             CASE WHEN OLD.choix IS NEW.choix THEN '$.choix' ELSE '$.-' END,
             CASE WHEN OLD.etape IS NEW.etape THEN '$.etape' ELSE '$.-' END),
           NULL, c.geste
      FROM (SELECT 1) LEFT JOIN contexte_ecriture c ON c.id = 1;
  END;

CREATE TRIGGER historique_brouillons_bd BEFORE DELETE ON swn_personnages_brouillons
  WHEN COALESCE((SELECT origine FROM contexte_ecriture WHERE id = 1), 'inconnu') <> 'systeme'
  BEGIN
    INSERT INTO historique (univers_id, fiche_id, fiche_cle, fiche_titre, objet, objet_cle, action, compte_id, jeton_id, origine, lot_id, cree_le, valeur_avant, personnage_id, geste)
    SELECT OLD.univers_id, NULL, 'brouillon', COALESCE(NULLIF(json_extract(OLD.choix, '$.identite.nom'), ''), 'Nouveau personnage'), 'brouillon', NULL, 'supprimee', c.compte_id, c.jeton_id, COALESCE(c.origine, 'inconnu'), c.lot_id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
           json_object('compte_id', OLD.compte_id, 'choix', json(OLD.choix), 'etape', OLD.etape, 'modifie_le', OLD.modifie_le), NULL, c.geste
      FROM (SELECT 1) LEFT JOIN contexte_ecriture c ON c.id = 1;
  END;
