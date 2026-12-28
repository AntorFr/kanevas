// Who a note names, among those of the session. Pure.
import type { EtatVaisseau } from '../../../../../../src/outils/swn/seance/vaisseau';
import { VAISSEAU, etatDe, gensDe, portraitDe, toutLeMonde, type Monde, type Personne } from '../entites/lecture';

const plat = (s: string): string => ` ${s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
/** The whole name, whatever the accents, the case and the punctuation around: « Mina » alone is not « Mina Ostrow ». */
const dit = (mots: string, nom: string): boolean => plat(nom).trim() !== '' && mots.includes(plat(nom));

/** The people the words name, in the order of the gallery, without the one already shown beside (`deja`, a lore sheet). */
export function personnesDites(m: Monde, mots: string, deja: string | null): Personne[] {
  const lus = plat(mots);
  return toutLeMonde(gensDe(m)).filter((x) => dit(lus, x.nom) && !(deja !== null && 'fiche' in x.vue && x.vue.fiche === deja));
}

export interface Navire { cle: string; nom: string; portrait: string | null }
/** The players' ships, in every note; then the others the words name. A ship taken out of the session is in neither. */
export function naviresDits(m: Monde, mots: string): Navire[] {
  const lus = plat(mots);
  const tous = Object.entries(m.fil.participants).flatMap(([cle, p]) => {
    const e = p.genre !== VAISSEAU || p.retire ? null : etatDe<EtatVaisseau>(m, VAISSEAU, cle);
    return e ? [{ cle, nom: p.nom, portrait: portraitDe(m, cle), nous: e.camp === 'joueurs' }] : [];
  });
  return [...tous.filter((x) => x.nous), ...tous.filter((x) => !x.nous && dit(lus, x.nom))].map(({ nous: _, ...x }) => x);
}
