import type { Db } from '../db/db.js';

/**
 * Columns whose value changes from one run to the next on the same head (measured by two dumps), and why: replaced by
 * `<masque:why>`. Every clock column — the name ends in `_le` — is masked by that rule, never named table by table (a table
 * is named only by its own service).
 */
export const MASQUES: Record<string, string> = {
  // the fingerprint and the previous value of a line quote the clock of the write
  'historique.empreinte_apres': 'horloge citée',
  'historique.valeur_avant': 'horloge citée',
  'fichiers.disque': 'nom de fichier stocké (uuid)',
  'sons_octets.disque': 'nom de fichier stocké (uuid)',
  // the public id of a participant of a session is drawn
  'seance_participants.pid': 'identifiant tiré',
};

const HORLOGE = /_le$/;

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
        const why = masques[`${t}.${k}`] ?? (HORLOGE.test(k) ? 'horloge' : undefined);
        m[k] = why !== undefined && v !== null ? `<masque:${why}>` : v instanceof Buffer ? `<blob:${v.length}>` : v;
      }
      sortie.push(JSON.stringify(m));
    }
  }
  return sortie.join('\n') + '\n';
}
