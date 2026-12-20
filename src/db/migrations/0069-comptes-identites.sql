-- migrate: sans-cles-etrangeres
-- An account has a login (`username`, now nullable), a mail, a pseudo, and a displayed name computed by the
-- base (kanevas-connexion-publique, AD-connexion-3/4). Rebuilt with its ids kept: every REFERENCES comptes (id) holds.
CREATE TABLE comptes_neuf (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  username    TEXT UNIQUE CHECK (username IS NULL OR length(trim(username)) BETWEEN 1 AND 80),
  email       TEXT UNIQUE CHECK (email IS NULL OR (email = lower(trim(email)) AND length(email) BETWEEN 3 AND 254 AND instr(email, '@') > 1)),
  pseudo      TEXT CHECK (pseudo IS NULL OR length(trim(pseudo)) BETWEEN 1 AND 40),
  cree_le     TEXT NOT NULL,
  admin_vu_le TEXT,
  nom_affiche TEXT GENERATED ALWAYS AS (COALESCE(pseudo, username, email)) VIRTUAL,
  CHECK (username IS NOT NULL OR email IS NOT NULL)
);
INSERT INTO comptes_neuf (id, username, email, pseudo, cree_le, admin_vu_le)
  SELECT id, username, NULL, NULL, cree_le, admin_vu_le FROM comptes;
DROP TABLE comptes;
ALTER TABLE comptes_neuf RENAME TO comptes;
