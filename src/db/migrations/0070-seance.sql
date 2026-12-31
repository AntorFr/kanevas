-- Migration 0070 (kanevas-table-seance; number taken at merge, AD-51). Expand only: nineteen new tables, no existing table touched.
-- `seance_*`: only src/services/table/ reads or writes them. `swn_*`: only src/services/swn/ (AD-2, AD-137).
-- Lists that may grow (journal kind, participant kind, scope, opening) are guarded by the service, never by a CHECK (AD-102):
-- SQLite widens a CHECK only by recreating the table. Life-cycle statuses stay closed.

-- 1. The session: header and life cycle. `version` guards the header and the composition (scenarios, scenes, participants), never the play.
-- `ouverture`: who, besides the game masters, may read the session: 'personne', 'participants', 'membres' (service list).
CREATE TABLE seance_seances (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  univers_id INTEGER NOT NULL REFERENCES univers (id) ON DELETE CASCADE,
  cle TEXT NOT NULL CHECK (length(cle) BETWEEN 1 AND 64),
  titre TEXT NOT NULL CHECK (length(titre) BETWEEN 1 AND 200),
  serie TEXT NOT NULL DEFAULT '' CHECK (length(serie) <= 200),
  statut TEXT NOT NULL DEFAULT 'preparee' CHECK (statut IN ('preparee', 'ouverte', 'close')),
  ouverture TEXT NOT NULL DEFAULT 'personne' CHECK (length(ouverture) BETWEEN 1 AND 32),
  mj_id INTEGER REFERENCES comptes (id) ON DELETE SET NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  cree_le TEXT NOT NULL,
  modifie_le TEXT NOT NULL,
  ouverte_le TEXT,
  close_le TEXT
);
CREATE UNIQUE INDEX seance_seances_cle ON seance_seances (univers_id, cle);

-- 2. The scenarios a session plays, in order. Position 0 is the main one and has an empty prefix; every other one has a prefix,
-- put before the keys of its elements (`<prefixe>.<cle>`), so two scenarios never collide in the play state.
CREATE TABLE seance_scenarios (
  seance_id INTEGER NOT NULL REFERENCES seance_seances (id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  fiche_id INTEGER REFERENCES fiches (id) ON DELETE SET NULL,
  fiche_cle TEXT CHECK (fiche_cle IS NULL OR length(fiche_cle) BETWEEN 1 AND 200),
  prefixe TEXT NOT NULL DEFAULT '' CHECK (length(prefixe) <= 24),
  PRIMARY KEY (seance_id, position),
  CHECK ((position = 0) = (prefixe = ''))
);
CREATE UNIQUE INDEX seance_scenarios_prefixe ON seance_scenarios (seance_id, prefixe);
CREATE INDEX seance_scenarios_fiche ON seance_scenarios (fiche_id);

-- 3. The scenes the session cites. The section may be deleted (`retirerSection` really deletes): the key and the title survive.
CREATE TABLE seance_scenes (
  seance_id INTEGER NOT NULL REFERENCES seance_seances (id) ON DELETE CASCADE,
  cle TEXT NOT NULL CHECK (length(cle) BETWEEN 1 AND 64),
  position INTEGER NOT NULL CHECK (position >= 0),
  titre TEXT NOT NULL CHECK (length(titre) BETWEEN 1 AND 200),
  section_id INTEGER REFERENCES sections (id) ON DELETE SET NULL,
  section_cle TEXT,
  PRIMARY KEY (seance_id, cle)
);
CREATE INDEX seance_scenes_ordre ON seance_scenes (seance_id, position);
CREATE INDEX seance_scenes_section ON seance_scenes (section_id);

-- 4. Who plays or is played. Every column but `compte_id` is a projection of `/participants` of the `fil` state, rewritten in the
-- transaction of each fold. `compte_id` is a right: a delegation proper to the session, written by the service alone, never by an entry.
-- `cle`: short, proper to the session. `pid`: public id, random. `source_*`: durable identity, copied (no foreign key: it outlives its source).
CREATE TABLE seance_participants (
  seance_id INTEGER NOT NULL REFERENCES seance_seances (id) ON DELETE CASCADE,
  cle TEXT NOT NULL CHECK (length(cle) BETWEEN 1 AND 64),
  pid TEXT NOT NULL CHECK (length(pid) BETWEEN 6 AND 16),
  genre TEXT NOT NULL CHECK (length(genre) BETWEEN 1 AND 64),
  nom TEXT NOT NULL CHECK (length(nom) BETWEEN 1 AND 200),
  portee TEXT NOT NULL DEFAULT 'seance' CHECK (length(portee) BETWEEN 1 AND 16),
  episode TEXT CHECK (episode IS NULL OR length(episode) BETWEEN 1 AND 64),
  source_outil TEXT,
  source_cle TEXT,
  source_id INTEGER,
  compte_id INTEGER REFERENCES comptes (id) ON DELETE SET NULL,
  retire INTEGER NOT NULL DEFAULT 0 CHECK (retire IN (0, 1)),
  sorti TEXT CHECK (sorti IS NULL OR length(sorti) <= 64),
  ajoute_le TEXT NOT NULL,
  PRIMARY KEY (seance_id, cle)
);
CREATE UNIQUE INDEX seance_participants_pid ON seance_participants (seance_id, pid);
CREATE INDEX seance_participants_compte ON seance_participants (compte_id);
CREATE INDEX seance_participants_source ON seance_participants (source_outil, source_id);

-- 5. Preparation: one JSON element per row, strict schema per `genre`, shape version in `forme` (never inside `donnees`).
-- Carried by a scenario (an adventure sheet), optionally by one of its sections, or by a session.
CREATE TABLE seance_elements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  univers_id INTEGER NOT NULL REFERENCES univers (id) ON DELETE CASCADE,
  fiche_id INTEGER REFERENCES fiches (id) ON DELETE CASCADE,
  seance_id INTEGER REFERENCES seance_seances (id) ON DELETE CASCADE,
  section_id INTEGER REFERENCES sections (id) ON DELETE SET NULL,
  section_cle TEXT,
  cle TEXT NOT NULL CHECK (length(cle) BETWEEN 1 AND 64),
  genre TEXT NOT NULL CHECK (length(genre) BETWEEN 1 AND 64),
  position INTEGER NOT NULL DEFAULT 0 CHECK (position >= 0),
  forme INTEGER NOT NULL DEFAULT 1 CHECK (forme >= 1),
  donnees TEXT NOT NULL CHECK (json_valid(donnees)),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  modifie_le TEXT NOT NULL,
  CHECK ((fiche_id IS NOT NULL AND seance_id IS NULL) OR (fiche_id IS NULL AND seance_id IS NOT NULL))
);
CREATE UNIQUE INDEX seance_elements_scenario ON seance_elements (fiche_id, cle) WHERE fiche_id IS NOT NULL;
CREATE UNIQUE INDEX seance_elements_seance ON seance_elements (seance_id, cle) WHERE seance_id IS NOT NULL;
CREATE INDEX seance_elements_section ON seance_elements (section_id);

-- 6. The states: one document per space, one owning module, its own version (the pattern of `bm_tables`, 0049).
-- `pli` at `pli_rang` is the base of the fold: folding over it the deltas that count, of the entries after `pli_rang`, gives `etat`.
-- `depart` is the document as the play first met it (for « as at the start »); it is migrated with the shape, never moved in time.
-- `alerte`: why the owning module refuses this document today; a refused document is kept and still folds.
CREATE TABLE seance_etats (
  seance_id INTEGER NOT NULL REFERENCES seance_seances (id) ON DELETE CASCADE,
  espace TEXT NOT NULL CHECK (length(espace) BETWEEN 1 AND 128),
  module TEXT NOT NULL CHECK (length(module) BETWEEN 1 AND 64),
  forme INTEGER NOT NULL CHECK (forme >= 1),
  etat TEXT NOT NULL CHECK (json_valid(etat)),
  pli TEXT NOT NULL CHECK (json_valid(pli)),
  pli_rang INTEGER NOT NULL DEFAULT 0 CHECK (pli_rang >= 0),
  depart TEXT NOT NULL CHECK (json_valid(depart)),
  alerte TEXT CHECK (alerte IS NULL OR length(alerte) <= 500),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  modifie_le TEXT NOT NULL,
  PRIMARY KEY (seance_id, espace)
);

-- 7. The journals. Kinds (service list): 'seance' (exactly one per session), 'libre' (one per account and universe: dice rolled
-- outside any session), 'branche' (what a device played on a lease that had ended while the session went on elsewhere),
-- 'orphelin' (entries brought back for a session or a lease the server no longer knows). A played game is never refused.
-- `etats`: for a branch or an orphan, the state documents of the device, kept as they came, read only.
CREATE TABLE seance_journaux (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  univers_id INTEGER NOT NULL REFERENCES univers (id) ON DELETE CASCADE,
  genre TEXT NOT NULL CHECK (length(genre) BETWEEN 1 AND 16),
  seance_id INTEGER REFERENCES seance_seances (id) ON DELETE SET NULL,
  compte_id INTEGER REFERENCES comptes (id) ON DELETE SET NULL,
  origine TEXT NOT NULL DEFAULT '' CHECK (length(origine) <= 200),
  dernier_rang INTEGER NOT NULL DEFAULT 0 CHECK (dernier_rang >= 0),
  etats TEXT CHECK (etats IS NULL OR json_valid(etats)),
  regle_le TEXT,
  cree_le TEXT NOT NULL
);
CREATE UNIQUE INDEX seance_journaux_seance ON seance_journaux (seance_id) WHERE genre = 'seance';
CREATE UNIQUE INDEX seance_journaux_libre ON seance_journaux (univers_id, compte_id) WHERE genre = 'libre';
-- One branch AND one orphan may share an origin: an entry that differs goes to an orphan while the rest of its lease makes a branch.
CREATE UNIQUE INDEX seance_journaux_origine ON seance_journaux (univers_id, genre, origine) WHERE genre IN ('branche', 'orphelin');

-- 8. The entries. `entree` is the entry as its writer produced it; `public` the parts the table may read, built by the module
-- at write time. Both are written once. `rang` orders the journal and is never sent to a player.
-- `compte_id` and `geste`: who acted, and the client's token of the gesture (a resent batch is answered, not replayed).
-- `pliee` = 0: the entry is kept but could not be folded; `refus` says why. Only `compte_id`, `pliee` and `refus` may change.
CREATE TABLE seance_entrees (
  journal_id INTEGER NOT NULL REFERENCES seance_journaux (id) ON DELETE CASCADE,
  rang INTEGER NOT NULL CHECK (rang >= 1),
  id TEXT NOT NULL CHECK (length(id) BETWEEN 3 AND 24),
  plume TEXT NOT NULL CHECK (length(plume) BETWEEN 2 AND 12),
  sorte TEXT NOT NULL CHECK (length(sorte) BETWEEN 3 AND 128),
  compte_id INTEGER REFERENCES comptes (id) ON DELETE SET NULL,
  geste TEXT CHECK (geste IS NULL OR length(geste) BETWEEN 8 AND 40),
  entree TEXT NOT NULL CHECK (json_valid(entree)),
  public TEXT CHECK (public IS NULL OR json_valid(public)),
  pliee INTEGER NOT NULL DEFAULT 1 CHECK (pliee IN (0, 1)),
  refus TEXT CHECK (refus IS NULL OR length(refus) <= 500),
  le TEXT NOT NULL,
  recu_le TEXT NOT NULL,
  PRIMARY KEY (journal_id, rang),
  UNIQUE (journal_id, id)
);
CREATE INDEX seance_entrees_sorte ON seance_entrees (journal_id, sorte);
CREATE INDEX seance_entrees_geste ON seance_entrees (journal_id, compte_id, geste) WHERE geste IS NOT NULL;
CREATE TRIGGER seance_entrees_immuables
BEFORE UPDATE OF journal_id, rang, id, plume, sorte, geste, entree, public, le, recu_le ON seance_entrees
BEGIN
  SELECT RAISE(ABORT, 'seance_entrees: an entry is never rewritten');
END;
-- An entry leaves only with its whole journal (session, universe or tool data deleted): when the cascade reaches it, the journal is gone.
CREATE TRIGGER seance_entrees_ineffacables
BEFORE DELETE ON seance_entrees
WHEN EXISTS (SELECT 1 FROM seance_journaux WHERE id = OLD.journal_id)
BEGIN
  SELECT RAISE(ABORT, 'seance_entrees: an entry is never deleted alone');
END;

-- 9. Which entry no longer counts, and because of which: undone ('annulee', with its daughters) or replaced ('remplacee').
-- A projection of the journal, kept in the same transaction.
CREATE TABLE seance_annulations (
  journal_id INTEGER NOT NULL,
  cible_id TEXT NOT NULL,
  par_id TEXT NOT NULL,
  motif TEXT NOT NULL CHECK (motif IN ('annulee', 'remplacee')),
  PRIMARY KEY (journal_id, cible_id),
  FOREIGN KEY (journal_id, cible_id) REFERENCES seance_entrees (journal_id, id) ON DELETE CASCADE
);
CREATE INDEX seance_annulations_par ON seance_annulations (journal_id, par_id);

-- 10. The resets: from `du_rang` to `au_rang`, the deltas written in `espace` no longer count (« start the stage again »,
-- « back to the start of the fight »). Written by the entry `par_id`; undoing that entry removes its rows. A projection too.
CREATE TABLE seance_remises (
  journal_id INTEGER NOT NULL,
  par_id TEXT NOT NULL,
  espace TEXT NOT NULL CHECK (length(espace) BETWEEN 1 AND 128),
  du_rang INTEGER NOT NULL CHECK (du_rang >= 1),
  au_rang INTEGER NOT NULL,
  PRIMARY KEY (journal_id, par_id, espace),
  FOREIGN KEY (journal_id, par_id) REFERENCES seance_entrees (journal_id, id) ON DELETE CASCADE,
  CHECK (au_rang >= du_rang)
);
CREATE INDEX seance_remises_espace ON seance_remises (journal_id, espace);

-- 11. Durable actions an entry asks of a sheet (inventory, a death, a ship that changes hands), and what became of each.
-- An action whose entry no longer counts is not proposed; one already done whose entry is then undone becomes 'a_defaire'.
-- `resultat` keeps the match between a session line and the sheet line it became: { "ligne": 11 }.
CREATE TABLE seance_durables (
  journal_id INTEGER NOT NULL,
  entree_id TEXT NOT NULL,
  n INTEGER NOT NULL CHECK (n >= 1),
  participant_cle TEXT NOT NULL,
  statut TEXT NOT NULL DEFAULT 'a_faire' CHECK (statut IN ('a_faire', 'fait', 'ecarte', 'a_defaire', 'defait')),
  resultat TEXT CHECK (resultat IS NULL OR json_valid(resultat)),
  traite_le TEXT,
  PRIMARY KEY (journal_id, entree_id, n),
  FOREIGN KEY (journal_id, entree_id) REFERENCES seance_entrees (journal_id, id) ON DELETE CASCADE
);
CREATE INDEX seance_durables_participant ON seance_durables (journal_id, participant_cle, statut);

-- 12. The leases: one device holds the pen of a session at a time. `plume` prefixes the ids of the entries written under it.
-- `modules`: the rule modules of the page that took the lease (key, rules, shape). `versions`: what the package carried
-- (elements, catalogue), to know later whether a control replay means anything. `fin_rang`: the journal's last rank when the lease ended.
CREATE TABLE seance_baux (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  seance_id INTEGER NOT NULL REFERENCES seance_seances (id) ON DELETE CASCADE,
  plume TEXT NOT NULL CHECK (length(plume) BETWEEN 2 AND 12),
  compte_id INTEGER REFERENCES comptes (id) ON DELETE SET NULL,
  appareil TEXT NOT NULL DEFAULT '' CHECK (length(appareil) <= 120),
  empreinte_paquet TEXT NOT NULL CHECK (length(empreinte_paquet) = 32),
  modules TEXT NOT NULL CHECK (json_valid(modules)),
  versions TEXT NOT NULL CHECK (json_valid(versions)),
  depuis_rang INTEGER NOT NULL CHECK (depuis_rang >= 0),
  dernier_n INTEGER NOT NULL DEFAULT 0 CHECK (dernier_n >= 0),
  statut TEXT NOT NULL DEFAULT 'actif' CHECK (statut IN ('actif', 'rendu', 'rompu')),
  fin_rang INTEGER,
  pris_le TEXT NOT NULL,
  rendu_le TEXT,
  UNIQUE (seance_id, plume)
);
CREATE UNIQUE INDEX seance_baux_actif ON seance_baux (seance_id) WHERE statut = 'actif';

-- 13. A display made for a session: a package of files (one archive of the media library) and its manifest.
-- Its own key; no column is added to `fichiers`.
CREATE TABLE seance_artefacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  univers_id INTEGER NOT NULL REFERENCES univers (id) ON DELETE CASCADE,
  cle TEXT NOT NULL CHECK (length(cle) BETWEEN 1 AND 64),
  fichier_id INTEGER NOT NULL REFERENCES fichiers (id) ON DELETE CASCADE,
  forme INTEGER NOT NULL DEFAULT 1 CHECK (forme >= 1),
  manifeste TEXT NOT NULL CHECK (json_valid(manifeste)),
  contenu TEXT NOT NULL CHECK (json_valid(contenu)),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  modifie_le TEXT NOT NULL
);
CREATE UNIQUE INDEX seance_artefacts_cle ON seance_artefacts (univers_id, cle);
CREATE INDEX seance_artefacts_fichier ON seance_artefacts (fichier_id);

-- 14. Which session report tells which session (two evenings may give two reports).
CREATE TABLE seance_comptes_rendus (
  seance_id INTEGER NOT NULL REFERENCES seance_seances (id) ON DELETE CASCADE,
  fiche_id INTEGER NOT NULL REFERENCES fiches (id) ON DELETE CASCADE,
  soiree INTEGER CHECK (soiree IS NULL OR soiree >= 1),
  PRIMARY KEY (seance_id, fiche_id)
);
CREATE INDEX seance_comptes_rendus_fiche ON seance_comptes_rendus (fiche_id);

-- 15. Catalogue nature `profils` of the tool swn/seance: the exact shape of the catalogue tables of 0069 (no `id`, two owner checks,
-- one unique index per level).
CREATE TABLE swn_catalogue_profils (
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
CREATE UNIQUE INDEX swn_catalogue_profils_systeme ON swn_catalogue_profils(systeme_id, cle) WHERE proprietaire = 'systeme';
CREATE UNIQUE INDEX swn_catalogue_profils_univers ON swn_catalogue_profils(univers_id, cle) WHERE proprietaire = 'univers';

-- 16. Catalogue nature `vaisseaux_combat` of the same tool: what is played of a ship, in a fight as in a race. One table per nature,
-- as every catalogue of the module; same shape.
CREATE TABLE swn_catalogue_vaisseaux_combat (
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
CREATE UNIQUE INDEX swn_catalogue_vaisseaux_combat_systeme ON swn_catalogue_vaisseaux_combat(systeme_id, cle) WHERE proprietaire = 'systeme';
CREATE UNIQUE INDEX swn_catalogue_vaisseaux_combat_univers ON swn_catalogue_vaisseaux_combat(univers_id, cle) WHERE proprietaire = 'univers';

-- 17. The withdrawals of both natures: one table per tool, as `swn_personnages_retraits`. The nature is guarded by the service.
CREATE TABLE swn_seance_retraits (
  univers_id INTEGER NOT NULL REFERENCES univers(id) ON DELETE CASCADE,
  nature TEXT NOT NULL CHECK (length(nature) BETWEEN 1 AND 64),
  cle TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  PRIMARY KEY (univers_id, nature, cle)
);

-- 18. The durable state of a named NPC between sessions. Key: the key of its profile in the universe. No row: unharmed.
CREATE TABLE swn_pnj_etats (
  univers_id INTEGER NOT NULL REFERENCES univers (id) ON DELETE CASCADE,
  cle TEXT NOT NULL CHECK (length(cle) BETWEEN 1 AND 64),
  forme INTEGER NOT NULL DEFAULT 1 CHECK (forme >= 1),
  etat TEXT NOT NULL CHECK (json_valid(etat)),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  modifie_le TEXT NOT NULL,
  PRIMARY KEY (univers_id, cle)
);

-- 19. The durable state of a ship. Key: the sheet, not the design (a design can be recreated). No row: intact.
CREATE TABLE swn_vaisseaux_etat (
  fiche_id INTEGER PRIMARY KEY REFERENCES fiches (id) ON DELETE CASCADE,
  univers_id INTEGER NOT NULL REFERENCES univers (id) ON DELETE CASCADE,
  forme INTEGER NOT NULL DEFAULT 1 CHECK (forme >= 1),
  etat TEXT NOT NULL CHECK (json_valid(etat)),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  modifie_le TEXT NOT NULL
);
CREATE INDEX swn_vaisseaux_etat_univers ON swn_vaisseaux_etat (univers_id);
