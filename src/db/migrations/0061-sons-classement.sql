-- kanevas-sons-classement-donnees (AD-sons-classement-1, AD-21, B-125, B-127; numbered 0061 when the slice entered the feature, AD-51).
-- Tags and free-text search of the sound library: the generic tags of the common part, the own tags of a
-- library, and two FTS5 indexes that only deliver candidate ids (AD-63). The indexes are kept by triggers.

-- Generic tags (common part): a value of `sons_valeurs` put on a sound.
CREATE TABLE sons_tags (
  son_id    INTEGER NOT NULL REFERENCES sons (id) ON DELETE CASCADE,
  valeur_id INTEGER NOT NULL REFERENCES sons_valeurs (id) ON DELETE CASCADE,
  PRIMARY KEY (son_id, valeur_id)
);
CREATE INDEX sons_tags_valeur ON sons_tags (valeur_id);

-- Own tags of a library (rule 5 of docs/donnees.md): they leave with the sound's row in that library.
CREATE TABLE sons_tags_locaux (
  son_id     INTEGER NOT NULL,
  univers_id INTEGER NOT NULL,
  tag        TEXT NOT NULL CHECK (length(tag) BETWEEN 1 AND 40),
  PRIMARY KEY (son_id, univers_id, tag),
  FOREIGN KEY (son_id, univers_id) REFERENCES sons_bibliotheques (son_id, univers_id) ON DELETE CASCADE
);
CREATE INDEX sons_tags_locaux_univers ON sons_tags_locaux (univers_id, tag);

-- Common part: name, description, author, origin reference. rowid = sons.id.
CREATE VIRTUAL TABLE recherche_sons USING fts5 (
  nom,
  description,
  auteur,
  reference_origine,
  tokenize = 'unicode61 remove_diacritics 2'
);
INSERT INTO recherche_sons (rowid, nom, description, auteur, reference_origine)
  SELECT id, nom, description, auteur, coalesce(reference_origine, '') FROM sons;

CREATE TRIGGER sons_recherche_ai AFTER INSERT ON sons BEGIN
  INSERT INTO recherche_sons (rowid, nom, description, auteur, reference_origine)
  VALUES (new.id, new.nom, new.description, new.auteur, coalesce(new.reference_origine, ''));
END;

CREATE TRIGGER sons_recherche_au AFTER UPDATE OF nom, description, auteur, reference_origine ON sons BEGIN
  DELETE FROM recherche_sons WHERE rowid = old.id;
  INSERT INTO recherche_sons (rowid, nom, description, auteur, reference_origine)
  VALUES (new.id, new.nom, new.description, new.auteur, coalesce(new.reference_origine, ''));
END;

CREATE TRIGGER sons_recherche_ad AFTER DELETE ON sons BEGIN
  DELETE FROM recherche_sons WHERE rowid = old.id;
END;

-- Notes per library: `notes_public` is searched for a player, `notes` for a GM (chosen by the caller's role,
-- in the query). One line per (sound, library), found by the two unindexed columns.
CREATE VIRTUAL TABLE recherche_sons_notes USING fts5 (
  son_id UNINDEXED,
  univers_id UNINDEXED,
  notes_public,
  notes,
  tokenize = 'unicode61 remove_diacritics 2'
);
INSERT INTO recherche_sons_notes (son_id, univers_id, notes_public, notes)
  SELECT son_id, univers_id, notes_public, notes FROM sons_bibliotheques;

CREATE TRIGGER sons_bibliotheques_recherche_ai AFTER INSERT ON sons_bibliotheques BEGIN
  INSERT INTO recherche_sons_notes (son_id, univers_id, notes_public, notes)
  VALUES (new.son_id, new.univers_id, new.notes_public, new.notes);
END;

CREATE TRIGGER sons_bibliotheques_recherche_au AFTER UPDATE OF notes, notes_public ON sons_bibliotheques BEGIN
  DELETE FROM recherche_sons_notes WHERE son_id = old.son_id AND univers_id = old.univers_id;
  INSERT INTO recherche_sons_notes (son_id, univers_id, notes_public, notes)
  VALUES (new.son_id, new.univers_id, new.notes_public, new.notes);
END;

CREATE TRIGGER sons_bibliotheques_recherche_ad AFTER DELETE ON sons_bibliotheques BEGIN
  DELETE FROM recherche_sons_notes WHERE son_id = old.son_id AND univers_id = old.univers_id;
END;
