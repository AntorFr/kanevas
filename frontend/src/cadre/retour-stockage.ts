/**
 * The copy of a surface's view kept in `sessionStorage` when it is left (AD-annexe-4): `{vue, etat, idx}` under
 * `kanevas:vue:<location.key>`, at most 30 entries, the oldest removed. Ids, numbers and tab keys only — never a title or a text.
 * `idx` is the router's index of the entry, to tell whether the previous entry is still the surface (AD-annexe-5).
 */
export const PREFIXE_VUE = 'kanevas:vue:';
export const MAX_COPIES = 30;
const REGISTRE = 'kanevas:vue-ordre';

export interface Copie {
  vue?: unknown;
  etat?: unknown;
  idx?: number;
}

function stockage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

function ordre(s: Storage): string[] {
  try {
    const v: unknown = JSON.parse(s.getItem(REGISTRE) ?? '[]');
    return Array.isArray(v) ? v.filter((c): c is string => typeof c === 'string') : [];
  } catch {
    return [];
  }
}

export function ecrireCopie(cle: string, copie: Copie): void {
  const s = stockage();
  if (!s) return;
  try {
    const liste = ordre(s).filter((c) => c !== cle);
    liste.push(cle);
    while (liste.length > MAX_COPIES) s.removeItem(PREFIXE_VUE + liste.shift()!);
    s.setItem(PREFIXE_VUE + cle, JSON.stringify(copie));
    s.setItem(REGISTRE, JSON.stringify(liste));
  } catch {
    // Storage full or refused: the navigation state alone carries the view.
  }
}

export function lireCopie(cle: string): Copie | null {
  const s = stockage();
  if (!s) return null;
  try {
    const v: unknown = JSON.parse(s.getItem(PREFIXE_VUE + cle) ?? 'null');
    return typeof v === 'object' && v !== null ? (v as Copie) : null;
  } catch {
    return null;
  }
}
