import type { Db } from '../db/db.js';

/** Columns whose value changes from one run to the next on the same head (measured by two dumps), and why: replaced by `<masque:why>`. */
export const MASQUES: Record<string, string> = {
  'comptes.cree_le': 'horloge',
  'comptes.admin_vu_le': 'horloge',
  'elements_agentiques.cree_le': 'horloge',
  'elements_agentiques.modifie_le': 'horloge',
  'elements_agentiques_imports.importe_le': 'horloge',
  'etiquettes.cree_le': 'horloge',
  'fiches.cree_le': 'horloge',
  'fiches.modifie_le': 'horloge',
  'historique.cree_le': 'horloge',
  // the fingerprint and the previous value of a line quote the clock of the write
  'historique.empreinte_apres': 'horloge citée',
  'historique.valeur_avant': 'horloge citée',
  'jetons_api.cree_le': 'horloge',
  'jetons_api.expire_le': 'horloge',
  'migrations.applique_le': 'horloge',
  'relations.cree_le': 'horloge',
  'sections.modifie_le': 'horloge',
  'systemes_jeu.cree_le': 'horloge',
  'taches_preparation.cree_le': 'horloge',
  'univers.cree_le': 'horloge',
  'cartes.cree_le': 'horloge',
  'elements_carte.cree_le': 'horloge',
  'fichiers.ajoute_le': 'horloge',
  'bm_assets.cree_le': 'horloge',
  'bm_cartes.cree_le': 'horloge',
  'bm_cartes.modifie_le': 'horloge',
  'bm_direction.modifie_le': 'horloge',
  'bm_tables.cree_le': 'horloge',
  'bm_tables.modifie_le': 'horloge',
  'fichiers.disque': 'nom de fichier stocké (uuid)',
};

type Ligne = Record<string, unknown>;

/**
 * Full dump of a base: every table (the FTS shadow tables and `sqlite_*` included out), every column, rows ordered by primary
 * key (the whole row when there is none). The masked columns are listed in `MASQUES` by `table.colonne`.
 */
export function vider(db: Db, masques: Record<string, string> = MASQUES): string {
  const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as { name: string }[]).map((t) => t.name);
  const sortie: string[] = [];
  for (const t of tables) {
    const cols = db.prepare(`PRAGMA table_info("${t}")`).all() as { name: string; pk: number }[];
    const pk = cols.filter((c) => c.pk > 0).sort((a, b) => a.pk - b.pk).map((c) => c.name);
    const ordre = (pk.length ? pk : cols.map((c) => c.name)).map((c) => `"${c}"`).join(', ');
    const lignes = db.prepare(`SELECT * FROM "${t}" ORDER BY ${ordre}`).all() as Ligne[];
    sortie.push(`## ${t} (${lignes.length})`);
    for (const l of lignes) {
      const m: Ligne = {};
      for (const [k, v] of Object.entries(l)) {
        const why = masques[`${t}.${k}`];
        m[k] = why !== undefined && v !== null ? `<masque:${why}>` : v instanceof Buffer ? `<blob:${v.length}>` : v;
      }
      sortie.push(JSON.stringify(m));
    }
  }
  return sortie.join('\n') + '\n';
}
