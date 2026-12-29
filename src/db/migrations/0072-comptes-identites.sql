-- migrate: sans-cles-etrangeres
-- An account has a login (`username`, now nullable), a mail, a pseudo, and a displayed name computed by the
-- base (kanevas-connexion-publique, AD-connexion-3/4). Rebuilt with its ids kept: every REFERENCES comptes (id) holds.
-- A pseudo is unique (AD-connexion-9). Logins that differ only by case are all kept (each is a sign-in key); every one
-- but the oldest account's receives the pseudo « <first 30 characters of the login> (<account id>) ».
CREATE TABLE comptes_neuf (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  username    TEXT UNIQUE CHECK (username IS NULL OR length(trim(username)) BETWEEN 1 AND 80),
  email       TEXT UNIQUE CHECK (email IS NULL OR (email = lower(trim(email)) AND length(email) BETWEEN 3 AND 254 AND instr(email, '@') > 1)),
  pseudo      TEXT COLLATE NOCASE UNIQUE CHECK (pseudo IS NULL OR length(trim(pseudo)) BETWEEN 1 AND 40),
  cree_le     TEXT NOT NULL,
  admin_vu_le TEXT,
  nom_affiche TEXT GENERATED ALWAYS AS (COALESCE(pseudo, username, email)) VIRTUAL,
  CHECK (username IS NOT NULL OR email IS NOT NULL)
);
INSERT INTO comptes_neuf (id, username, email, pseudo, cree_le, admin_vu_le)
  SELECT c.id, c.username, NULL,
    CASE WHEN EXISTS (SELECT 1 FROM comptes p WHERE p.id < c.id AND nom_plie(p.username) = nom_plie(c.username))
      THEN substr(c.username, 1, 30) || ' (' || c.id || ')' END,
    c.cree_le, c.admin_vu_le
  FROM comptes c;
DROP TABLE comptes;
ALTER TABLE comptes_neuf RENAME TO comptes;
