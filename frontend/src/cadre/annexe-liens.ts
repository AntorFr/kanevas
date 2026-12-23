/** First segments of an address under a universe that are a tool or a screen, never a sheet type (used when the registered types are not known). */
const RESERVES = new Set([
  'outils', 'cartes', 'carte', 'battlemap', 'recherche', 'membres', 'parametres', 'historique', 'mediatheque', 'sons', 'acces-api',
  'jeu', 'table', 'fiches', 'systeme', 'systemes', 'comptes-rendus', 'suivi', 'base', 'demo-surface', 'assistant', 'univers',
]);

const estId = (s: string) => /^\d+$/.test(s);

/**
 * The sheet reference an in-app address names, for a universe given by its id and/or its key (AD-annexe-3): a number for
 * `/univers/<u>/fiche/<id>`, the key as written otherwise (`a:b` for the readable `/univers/<u>/<a>/<b>`, where `a` is one of
 * `typesConnus` when given). `null` for anything else: another universe, a tool, an external address.
 */
export function ficheDeAdresse(href: string, universRef: string | number | Array<string | number>, typesConnus?: string[]): number | string | null {
  if (!href.startsWith('/') || href.startsWith('//')) return null;
  const refs = (Array.isArray(universRef) ? universRef : [universRef]).map(String);
  const chemin = href.split('#')[0]!.split('?')[0]!.replace(/\/+$/, '');
  const [vide, racine, u, a, b, ...reste] = chemin.split('/');
  if (vide !== '' || racine !== 'univers' || u === undefined || a === undefined || b === undefined || reste.length > 0) return null;
  let da: string;
  let db: string;
  try {
    if (u === undefined || !refs.includes(decodeURIComponent(u))) return null;
    da = decodeURIComponent(a);
    db = decodeURIComponent(b);
  } catch {
    return null;
  }
  if (db === '') return null;
  if (da === 'fiche') return estId(db) ? Number(db) : db;
  if (typesConnus ? !typesConnus.includes(da) : RESERVES.has(da)) return null;
  return `${da}:${db}`;
}

/** An address leading out of the app's own pages: `http`, `https` or `mailto`. */
export const estExterne = (href: string): boolean => /^(https?:|mailto:)/i.test(href);
