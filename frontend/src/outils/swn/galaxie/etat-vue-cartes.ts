/** The selection of the two maps as the keys an `EtatVue` carries (AD-cartes-rendu-6). Pure: keys in, selection out; an unknown key is dropped. */
import type { Selection } from './types';

/** E-21: `systeme:<cle>`, `genere:<q>,<r>`, `route:<id>`, `zone:<cle>`. */
export function clesDeSelectionGalaxie(s: Selection | null): string[] {
  if (s === null) return [];
  if (s.k === 'genere') return [`genere:${s.q},${s.r}`];
  if (s.k === 'route') return [`route:${s.id}`];
  return [`${s.k}:${s.cle}`];
}

export function selectionGalaxieDesCles(cles: readonly string[]): Selection | null {
  for (const cle of cles) {
    const [, genre, reste] = /^([a-z]+):(.+)$/.exec(cle) ?? [];
    if (reste === undefined) continue;
    if (genre === 'systeme' || genre === 'zone') return { k: genre, cle: reste };
    if (genre === 'route' && /^\d+$/.test(reste)) return { k: 'route', id: Number(reste) };
    const hex = genre === 'genere' ? /^(-?\d+),(-?\d+)$/.exec(reste) : null;
    if (hex) return { k: 'genere', q: Number(hex[1]), r: Number(hex[2]) };
  }
  return null;
}

/** E-23: one of a body, an element or a zone (`corps:<cle>`, `element:<cle>`, `zone:<cle>`). */
export interface SelectionSysteme {
  corps: string | null;
  element: string | null;
  zone: string | null;
}

export function clesDeSelectionSysteme({ corps, element, zone }: SelectionSysteme): string[] {
  if (element !== null) return [`element:${element}`];
  if (corps !== null) return [`corps:${corps}`];
  return zone !== null ? [`zone:${zone}`] : [];
}

/** `connus` are the keys the read of the system carries: a key removed or hidden since is dropped. */
export function selectionSystemeDesCles(cles: readonly string[], connus: { corps: ReadonlySet<string>; element: ReadonlySet<string>; zone: ReadonlySet<string> }): SelectionSysteme {
  const rien: SelectionSysteme = { corps: null, element: null, zone: null };
  for (const cle of cles) {
    const [, genre, reste] = /^([a-z]+):(.+)$/.exec(cle) ?? [];
    if (reste === undefined || (genre !== 'corps' && genre !== 'element' && genre !== 'zone')) continue;
    if (connus[genre].has(reste)) return { ...rien, [genre]: reste };
  }
  return rien;
}
