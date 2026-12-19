import type { Reference, Selection } from './types';

/** How long a left view stays valid: past it, « Galaxie » opens the galaxy as it opens the first time (AD-apercus-1). */
export const DUREE_VUE_RETOUR_MS = 12 * 3_600_000;

/** What the galaxy remembers when it opens a system: the centre (hexagon), the zoom, what was selected, the system left. */
export interface VueRetour {
  q: number;
  r: number;
  zoom: number;
  selection: Selection | null;
  quitte: Reference;
}

type Stockage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** The `sessionStorage` key of a galaxy's left view (never `localStorage`, never a datum of the game). */
export const cleVueRetour = (galaxieId: number): string => `kanevas.galaxie.${galaxieId}.vue`;

/** The browser's `sessionStorage`, or `null` where it is refused. */
export function stockageSession(): Stockage | null {
  try { return typeof sessionStorage === 'undefined' ? null : sessionStorage; } catch { return null; }
}

const nombre = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function selectionValide(v: unknown): Selection | null {
  if (v === null || typeof v !== 'object') return null;
  const s = v as Record<string, unknown>;
  if (s.k === 'systeme' && typeof s.cle === 'string' && s.cle !== '') return { k: 'systeme', cle: s.cle, ...(s.secret === true ? { secret: true } : {}) };
  if (s.k === 'genere' && nombre(s.q) && nombre(s.r)) return { k: 'genere', q: s.q, r: s.r, ...(typeof s.lettre === 'string' ? { lettre: s.lettre } : {}) };
  return null;
}

/** Notes the view the galaxy is left in. Returns false when the browser refuses (the return then has no record). */
export function ecrireVueRetour(stockage: Stockage | null, galaxieId: number, vue: VueRetour, maintenant: number): boolean {
  if (!stockage) return false;
  try {
    stockage.setItem(cleVueRetour(galaxieId), JSON.stringify({ ...vue, galaxie: galaxieId, ecrit: maintenant }));
    return true;
  } catch { return false; }
}

/** Reads the left view: `null` when absent, unreadable, older than 12 h (or dated in the future) or written for another galaxy. Erases nothing. */
export function lireVueRetour(stockage: Stockage | null, galaxieId: number, maintenant: number): VueRetour | null {
  if (!stockage) return null;
  try {
    const brut = stockage.getItem(cleVueRetour(galaxieId));
    if (brut === null) return null;
    const j = JSON.parse(brut) as Record<string, unknown> | null;
    if (j === null || typeof j !== 'object') return null;
    if (j.galaxie !== galaxieId || !nombre(j.ecrit)) return null;
    const age = maintenant - j.ecrit;
    if (age < 0 || age >= DUREE_VUE_RETOUR_MS) return null;
    const qt = j.quitte as Record<string, unknown> | null | undefined;
    if (!nombre(j.q) || !nombre(j.r) || !nombre(j.zoom) || j.zoom <= 0) return null;
    if (!qt || typeof qt.cle !== 'string' || typeof qt.nom !== 'string' || !nombre(qt.q) || !nombre(qt.r)) return null;
    return { q: j.q, r: j.r, zoom: j.zoom, selection: selectionValide(j.selection), quitte: { cle: qt.cle, nom: qt.nom, q: qt.q, r: qt.r } };
  } catch { return null; }
}

/** Forgets the left view (a valid one is read once). */
export function effacerVueRetour(stockage: Stockage | null, galaxieId: number): void {
  try { stockage?.removeItem(cleVueRetour(galaxieId)); } catch { /* nothing to forget */ }
}

/** Reads then erases: the view comes back once. */
export function reprendreVueRetour(stockage: Stockage | null, galaxieId: number, maintenant: number): VueRetour | null {
  const v = lireVueRetour(stockage, galaxieId, maintenant);
  effacerVueRetour(stockage, galaxieId);
  return v;
}
