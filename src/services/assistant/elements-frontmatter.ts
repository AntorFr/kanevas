/** The header of a `SKILL.md`, read once (AD-agentique-8, AD-ajout-2). Pure: no database, nothing else parsed. */
export interface EnTete {
  nom?: string;
  description?: string;
  /** The source without its header (the source itself when it has none). */
  corps: string;
}

function valeur(brute: string): string {
  const v = brute.trim();
  if (v.length >= 2 && (v[0] === '"' || v[0] === "'") && v[v.length - 1] === v[0]) return v.slice(1, -1);
  return v;
}

/**
 * Only a source whose first line is `---` and that has a closing `---` line has a header; each line `clé: valeur` between
 * them is read, `name` and `description` only (a folded value keeps its first line). Without a closing line, it is body text.
 */
export function lireEnTete(source: string): EnTete {
  const lignes = source.split('\n');
  if ((lignes[0] ?? '').replace(/\r$/, '') !== '---') return { corps: source };
  const fin = lignes.findIndex((l, i) => i > 0 && l.replace(/\r$/, '') === '---');
  if (fin < 0) return { corps: source };
  const lu: { nom?: string; description?: string } = {};
  for (const ligne of lignes.slice(1, fin)) {
    const m = /^([A-Za-z_-]+):(.*)$/.exec(ligne.replace(/\r$/, ''));
    if (!m) continue;
    const [, cle = '', val = ''] = m;
    if (cle === 'name' && lu.nom === undefined) lu.nom = valeur(val);
    else if (cle === 'description' && lu.description === undefined) lu.description = valeur(val);
  }
  return { ...lu, corps: lignes.slice(fin + 1).join('\n') };
}
