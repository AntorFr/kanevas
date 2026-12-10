-- migrate: sans-cles-etrangeres
-- Migration 0063 (kanevas-sons-administration-jeton, AD-sons-admin-1, AD-sons-8, AD-144): a token may have the level
-- `administrateur` (« tous » only, checked by the service). `jetons_api` is rebuilt with the wider CHECK on `niveau_tous`
-- (every other constraint of 0038 and the `contenu` column of 0051 kept, ids and rows copied as they are, so that
-- `jetons_univers`, `jetons_outils`, `jetons_systemes`, `lots_import` and `historique` still point at the same rows).
-- `comptes.admin_vu_le`: time of the account's last sign-in whose session groups contained the admin group, else NULL.
-- Played with foreign keys off, `foreign_key_check` before the commit (db.ts).

CREATE TABLE jetons_api_nouvelle (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  compte_id             INTEGER NOT NULL REFERENCES comptes (id),
  nom                   TEXT NOT NULL CHECK (length(trim(nom)) BETWEEN 1 AND 80),
  empreinte             TEXT NOT NULL UNIQUE,
  cree_le               TEXT NOT NULL,
  expire_le             TEXT NOT NULL,
  revoque_le            TEXT,
  revoque_par           INTEGER REFERENCES comptes (id),
  dernier_usage_le      TEXT,
  tous                  INTEGER NOT NULL DEFAULT 0 CHECK (tous IN (0, 1)),
  niveau_tous           TEXT CHECK (niveau_tous IN ('lecture', 'ecriture', 'administrateur')),
  modifie_par_admin_par INTEGER REFERENCES comptes (id),
  modifie_par_admin_le  TEXT,
  contenu               INTEGER NOT NULL DEFAULT 1 CHECK (contenu IN (0, 1)),
  CHECK (expire_le > cree_le),
  CHECK ((tous = 1) = (niveau_tous IS NOT NULL)),
  CHECK ((modifie_par_admin_par IS NULL) = (modifie_par_admin_le IS NULL))
);

INSERT INTO jetons_api_nouvelle (id, compte_id, nom, empreinte, cree_le, expire_le, revoque_le, revoque_par,
                                 dernier_usage_le, tous, niveau_tous, modifie_par_admin_par, modifie_par_admin_le, contenu)
SELECT id, compte_id, nom, empreinte, cree_le, expire_le, revoque_le, revoque_par,
       dernier_usage_le, tous, niveau_tous, modifie_par_admin_par, modifie_par_admin_le, contenu
  FROM jetons_api;

UPDATE sqlite_sequence SET seq = (SELECT seq FROM sqlite_sequence WHERE name = 'jetons_api')
 WHERE name = 'jetons_api_nouvelle'
   AND EXISTS (SELECT 1 FROM sqlite_sequence WHERE name = 'jetons_api');

DROP TABLE jetons_api;
ALTER TABLE jetons_api_nouvelle RENAME TO jetons_api;

CREATE INDEX jetons_api_par_compte ON jetons_api (compte_id, cree_le);

ALTER TABLE comptes ADD COLUMN admin_vu_le TEXT;
