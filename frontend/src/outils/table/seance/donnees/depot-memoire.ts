// The store in memory: a session played without a server and without the app, for the screens that are drawn from data and for
// the tests. It keeps what the local base of the app keeps, as texts, and refuses what it refuses (`contrat.ts`, `ecrire`).
import type { Bail, Paquet } from '../../../../../../src/outils/table/seance/paquet';
import { adresseArtefactLocale, adresseMediaLocale, type LigneLocale, type PartieLocale } from './contrat';
import { accesVueRecue, partieDuPaquet, refusDepot, type Depot, type GesteARanger, type VueAMontrer } from './depot';
import type { AccesVue, StatutBailLocal } from './port';

/** The store in memory, and what a test or an upload reads in it. */
export interface DepotMemoire extends Depot {
  /** Everything filed so far, as the local base would hold it. */
  contenu(): { partie: PartieLocale; etats: Record<string, string>; journal: LigneLocale[]; reperes: NonNullable<GesteARanger['repere']>[] };
  /** What the upload sends: the entries written here that the server has not received, as texts. */
  aRemonter(): { n: number; entree: string; public: string | null }[];
  /** What an upload changes: what the server acknowledged, and where the lease stands. Whoever follows is told. */
  poserBail(d: { statut?: StatutBailLocal; rangRemonte?: number }): void;
  /** The last view shown to the players, `null` before the first. */
  montree(): VueAMontrer | null;
  /** The players' screen beside this store. */
  accesVue(): AccesVue;
}

/** What a store in memory starts from: a package and its lease, as the example session gives them. */
export interface DepartMemoire {
  univers: number;
  paquet: Paquet;
  bail: Bail;
  /** The address of a medium, by its print; the one of the app when absent. A page without the app gives its own. */
  adresseMedia?: (sha256: string) => string;
  adresseArtefact?: (sha256: string, chemin: string) => string;
}

export function depotMemoire(depart: DepartMemoire): DepotMemoire {
  const { univers, paquet, bail } = depart;
  const cree = partieDuPaquet(univers, paquet, bail);
  const adresseMedia = depart.adresseMedia ?? adresseMediaLocale;
  const adresseArtefact = depart.adresseArtefact ?? adresseArtefactLocale;
  let partie: PartieLocale = {
    cle: cree.partie, univers, seance: cree.seance, plume: cree.plume, empreinte_paquet: cree.empreinte, version: 0, dernier_n: bail.dernier_n,
    rang_depart: cree.rang_depart, dernier_rang: paquet.journal.dernier_rang, rang_remonte: cree.rang_depart, a_remonter: 0, statut_bail: 'actif',
  };
  let etats = cree.etats;
  let journal: LigneLocale[] = cree.journal.map((l) => ({ ...l, origine: 'paquet' }));
  const reperes: NonNullable<GesteARanger['repere']>[] = [];
  const abonnes = new Set<() => void>();
  let vue: VueAMontrer | null = null;
  const joueurs = accesVueRecue({
    media: (jeton) => adresseMedia(vue?.medias[jeton] ?? jeton),
    artefact: (cle, chemin) => adresseArtefact(vue?.artefacts[cle] ?? cle, chemin),
  });

  const dejaRange = (g: GesteARanger): boolean => g.entrees.every((e) => {
    const l = journal.find((x) => x.rang === e.rang);
    return l !== undefined && l.id === e.id && l.entree === e.entree && l.public === e.public;
  });

  return {
    lire: async () => ({ univers, paquet, bail, partie, etats, journal }),
    lirePartie: async () => partie,
    async ecrire(g) {
      if (dejaRange(g)) return { version: partie.version };
      if (partie.statut_bail !== 'actif') throw refusDepot('partie_verrouillee');
      if (g.version !== partie.version) throw refusDepot('perimee');
      // The writer files what follows what is there, without a gap: anything else is a fault of the page, and files nothing.
      const suite = g.entrees.every((e, i) => e.rang === partie.dernier_rang + 1 + i && e.n === partie.dernier_n + 1 + i && e.id === `${partie.plume}.${e.n}`);
      if (!suite || g.entrees.length === 0) throw refusDepot('echec');
      const derniere = g.entrees.at(-1)!;
      journal = [...journal, ...g.entrees.map(({ rang, id, entree, public: part }): LigneLocale => ({ rang, id, entree, public: part, origine: 'ici' }))];
      etats = { ...etats, ...g.etats };
      if (g.repere) reperes.push(g.repere);
      partie = { ...partie, version: partie.version + 1, dernier_n: derniere.n, dernier_rang: derniere.rang, a_remonter: partie.a_remonter + g.entrees.length };
      return { version: partie.version };
    },
    async montrer(v) { vue = structuredClone(v); joueurs.recevoir(vue.vue); },
    suivre(f) { const abonne = () => f(); abonnes.add(abonne); return () => void abonnes.delete(abonne); },
    adresseMedia,
    adresseArtefact,
    fermer: () => abonnes.clear(),

    contenu: () => ({ partie, etats: { ...etats }, journal: [...journal], reperes: [...reperes] }),
    aRemonter: () => journal.filter((l) => l.origine === 'ici' && l.rang > partie.rang_remonte)
      .map((l) => ({ n: Number(l.id.slice(l.id.indexOf('.') + 1)), entree: l.entree, public: l.public })),
    poserBail({ statut = partie.statut_bail, rangRemonte = partie.rang_remonte }) {
      partie = { ...partie, statut_bail: statut, rang_remonte: rangRemonte, a_remonter: journal.filter((l) => l.origine === 'ici' && l.rang > rangRemonte).length };
      for (const f of [...abonnes]) f();
    },
    montree: () => vue,
    accesVue: () => joueurs.acces,
  };
}
