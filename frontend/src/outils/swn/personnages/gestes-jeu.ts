// The gestures of play (AD-personnages-jouer-4, 5): each one maps the whole state of play to the next whole state.
// The module's `normaliserJeu` (twin of the server's, same file) bounds and strips defaults, so what the screen shows is what
// the server will keep. Pure: no request, no clock, no random.
import { normaliserJeu } from '../../../../../src/outils/swn/personnages/des';
import type { FichePersonnage, Jeu, Objet } from './types';

/** The four keys `PUT …/jeu` accepts (`versions_enregistrees` is the server's own bookkeeping, never sent back). */
export function etatAEnvoyer(jeu: Jeu): Jeu {
  const { pv_actuels, tension, effort_engage, lignes } = jeu;
  return { ...(pv_actuels !== undefined ? { pv_actuels } : {}), ...(tension !== undefined ? { tension } : {}), ...(effort_engage ? { effort_engage } : {}), ...(lignes ? { lignes } : {}) };
}

export const normaliser = (fiche: FichePersonnage, jeu: Jeu): Jeu => etatAEnvoyer(normaliserJeu(fiche, jeu));

export type Geste =
  | { k: 'pv'; valeur: number }
  | { k: 'tension'; valeur: number }
  | { k: 'effort_scene' }
  | { k: 'effort_jour' }
  | { k: 'effort_point'; etat: 'plein' | 'demi' }
  | { k: 'fin_de_scene' }
  | { k: 'apres_une_nuit' }
  | { k: 'charge'; ligne: number; restantes: number }
  | { k: 'etat'; ligne: number; etat: 'pret' | 'range' | 'bord' };

export const pvDe = (fiche: FichePersonnage, jeu: Jeu) => jeu.pv_actuels ?? fiche.pv.max;
export const tensionDe = (jeu: Jeu) => jeu.tension ?? 0;
export const effortDe = (fiche: FichePersonnage, jeu: Jeu) => {
  const scene = jeu.effort_engage?.scene ?? 0, jour = jeu.effort_engage?.jour ?? 0;
  return { scene, jour, libres: Math.max(0, fiche.effort.max - scene - jour) };
};
export const chargesDe = (o: Objet, jeu: Jeu): number => (o.charges ? Math.min(o.charges.max, jeu.lignes?.[String(o.ligne)]?.charges_restantes ?? o.charges.max) : 0);

/** The next whole state of play after `geste`, bounded. */
export function appliquer(fiche: FichePersonnage, jeu: Jeu, geste: Geste): Jeu {
  const { scene, jour, libres } = effortDe(fiche, jeu);
  const effort = (s: number, j: number): Jeu => ({ ...jeu, effort_engage: { scene: s, jour: j } });
  let suivant: Jeu;
  switch (geste.k) {
    case 'pv': suivant = { ...jeu, pv_actuels: geste.valeur }; break;
    case 'tension': suivant = { ...jeu, tension: geste.valeur }; break;
    case 'effort_scene': suivant = libres > 0 ? effort(scene + 1, jour) : jeu; break;
    case 'effort_jour': suivant = libres > 0 ? effort(scene, jour + 1) : jeu; break;
    // A day token frees as « jour » first; a scene token as « scène ».
    case 'effort_point': suivant = geste.etat === 'plein' ? effort(scene, Math.max(0, jour - 1)) : effort(Math.max(0, scene - 1), jour); break;
    case 'fin_de_scene': suivant = effort(0, jour); break;
    case 'apres_une_nuit': suivant = effort(0, 0); break;
    case 'charge': suivant = { ...jeu, lignes: { ...(jeu.lignes ?? {}), [String(geste.ligne)]: { ...(jeu.lignes?.[String(geste.ligne)] ?? {}), charges_restantes: geste.restantes } } }; break;
    case 'etat': suivant = { ...jeu, lignes: { ...(jeu.lignes ?? {}), [String(geste.ligne)]: { ...(jeu.lignes?.[String(geste.ligne)] ?? {}), etat: geste.etat } } }; break;
  }
  return normaliser(fiche, suivant);
}

/** The tokens of Effort, day ones first, then the scene ones, then the free ones. */
export function pointsEffort(fiche: FichePersonnage, jeu: Jeu): ('plein' | 'demi' | 'vide')[] {
  const { scene, jour } = effortDe(fiche, jeu);
  return Array.from({ length: fiche.effort.max }, (_, i) => (i < jour ? 'plein' : i < jour + scene ? 'demi' : 'vide'));
}

// -- The journal's words for a `jeu` line (AD-personnages-jouer-6) ---------------------------------------------------------

const MOTS_CLES: [string, string][] = [
  ['pv_actuels', 'Points de vie changés'], ['tension', 'Tension système changée'], ['effort_engage', 'Effort changé'],
  ['charges_restantes', 'Charges changées'], ['etat', "État d'un objet changé"],
];

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** What differs between two states of play, by the key families the journal words; each with « avant → après ». */
export function changementsJeu(fiche: FichePersonnage | null, avant: Jeu, apres: Jeu): { mot: string; avant: string; apres: string }[] {
  const out: { mot: string; avant: string; apres: string }[] = [];
  const pvMax = fiche?.pv.max;
  if (!same(avant.pv_actuels, apres.pv_actuels)) out.push({ mot: MOTS_CLES[0]![1], avant: String(avant.pv_actuels ?? pvMax ?? '—'), apres: String(apres.pv_actuels ?? pvMax ?? '—') });
  if (!same(avant.tension, apres.tension)) out.push({ mot: MOTS_CLES[1]![1], avant: String(avant.tension ?? 0), apres: String(apres.tension ?? 0) });
  if (!same(avant.effort_engage, apres.effort_engage)) {
    const t = (j: Jeu) => `${j.effort_engage?.jour ?? 0} jour, ${j.effort_engage?.scene ?? 0} scène`;
    out.push({ mot: MOTS_CLES[2]![1], avant: t(avant), apres: t(apres) });
  }
  const nums = new Set([...Object.keys(avant.lignes ?? {}), ...Object.keys(apres.lignes ?? {})]);
  for (const n of nums) {
    const a = avant.lignes?.[n], b = apres.lignes?.[n];
    const objet = fiche?.equipement.find((o) => String(o.ligne) === n);
    const max = objet?.charges?.max;
    if (!same(a?.charges_restantes, b?.charges_restantes))
      out.push({ mot: MOTS_CLES[3]![1], avant: String(a?.charges_restantes ?? max ?? '—'), apres: String(b?.charges_restantes ?? max ?? '—') });
    if (!same(a?.etat, b?.etat)) out.push({ mot: MOTS_CLES[4]![1], avant: String(a?.etat ?? '—'), apres: String(b?.etat ?? '—') });
  }
  return out;
}

/** « Points de vie changés · Effort changé »: each word once, joined by « · ». */
export const motsJeu = (c: { mot: string }[]): string => [...new Set(c.map((x) => x.mot))].join(' · ');
