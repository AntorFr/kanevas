// What the management of the two catalogues of `swn/seance` asks of the server. One place names the addresses: the screens
// and the tests see the operations only. Every read keeps the mode the tool was opened under (`?mode=joueur`): a GM who looks as
// a player is answered as a player.
import { ErreurApi, appeler as appelerSite } from '../../../../api';
import { armeDuCatalogue, migrerProfil } from '../../../../../../src/outils/swn/seance/profil';
import { migrerFicheCombat, type ManqueCombat } from '../../../../../../src/outils/swn/seance/combat-vaisseau';
import type { CombatResolu, FicheCombat } from '../../../../../../src/outils/swn/seance/types-combat';
import type { Profil } from '../../../../../../src/outils/swn/seance/types-profil';
import type { Element, Equipement, Nature, Origine } from './modele';

export type DonneesDe<N extends Nature> = N extends 'profils' ? Profil : FicheCombat;

/** A design of the ships tool a hull may follow. `cle`: the key of the lore sheet that carries it, `fiche` its id. */
export interface ConceptionChoisie { cle: string; fiche: number; titre: string; coque: string }
/** A lore sheet a profile or a ship names. */
export interface FicheNommee { id: number; cle: string; titre: string; type: string }
/** A combat sheet with its figures, as `GET …/vaisseaux_combat/:cle` gives it. */
export interface VueCombat {
  cle: string; nom: string; resume: string | null; version: number;
  donnees: FicheCombat; combat: CombatResolu | null; manques: ManqueCombat[]; perime: boolean;
  /** The figures of the design before the changes a session left on the sheet; absent when there are none. */
  sans_ajustements?: CombatResolu;
}

/** What an element is written with: its key, its texts, its data. */
export type AEcrire<N extends Nature> = { cle: string; nom: string; resume?: string; nom_en?: string; description?: string; source?: string; donnees: DonneesDe<N> };
/** What a writing answers: nothing written and why, field by field; or written, with what the server says of it all the same. */
export type Ecrit = { ecrit: false; fautes: Map<string, string> } | { ecrit: true; signalements: string[] };

/** The element moved since it was read: nothing was written. */
export class ElementChange extends Error {}
/** Something uses the element, and nobody has said yet that they know it: nothing was written. */
export class ElementUtilise extends Error {}

/** What uses an element, as `GET …/catalogue/:nature/:cle/usages` gives it: the sessions to play (`ou` in words) and the other profiles. */
export interface UsagesElement {
  seances: { cle: string; titre: string; statut: 'preparee' | 'ouverte'; ou: string[] }[];
  profils: { cle: string; nom: string; lien: 'herite' | 'appelle' }[];
}
/** What erases the universe's version of an element: `supprimer` leaves nothing, `original` gives the one of the game system back. */
export type GesteEffacer = 'supprimer' | 'original';

export interface AccesCatalogues {
  /** Every element of a nature, hidden and withdrawn ones included. A 404 (`introuvable`) for whoever does not manage. */
  lister<N extends Nature>(nature: N): Promise<Element<DonneesDe<N>>[]>;
  /** The equipment catalogue; empty when the characters' tool is off or has none. */
  lireEquipement(): Promise<Equipement[]>;
  lireConceptions(): Promise<ConceptionChoisie[]>;
  /** `null` for a sheet this reader does not have. */
  lireCombat(cle: string): Promise<VueCombat | null>;
  /** The lore sheet behind a key; `null` when it names none, or none for this reader. */
  lireFiche(cle: string): Promise<FicheNommee | null>;
  chercherFiches(texte: string): Promise<{ fiches: FicheNommee[]; plus: boolean }>;
  /** Writes one element at the level of the universe. `versionLue`: the one it was opened at, `null` for a new one. */
  ecrire<N extends Nature>(nature: N, element: AEcrire<N>, versionLue: number | null): Promise<Ecrit>;
  masquer(nature: Nature, cle: string, masque: boolean, version: number): Promise<void>;
  retirer(nature: Nature, cle: string, retire: boolean): Promise<void>;
  /** The sessions to play and the profiles that use an element. */
  lireUsages(nature: Nature, cle: string): Promise<UsagesElement>;
  /** `confirme`: its uses were shown, and the GM goes on. */
  effacer(geste: GesteEffacer, nature: Nature, cle: string, version: number, confirme: boolean): Promise<void>;
}

type Appeler = <T>(methode: string, chemin: string, corps?: unknown) => Promise<T>;
interface Brut { cle: string; nom: string; resume: string; origine?: Origine; masque?: boolean; version?: number; donnees?: Record<string, unknown> }
interface PageLue { elements: Brut[]; suivant: string | null }
interface Rapport {
  refus: { cle: string; champ: string; raison: string }[];
  signalements?: { cle: string; champ: string; raison: string }[];
  versionCatalogue: string | null;
}

/** The statut of a refusal of the server, whatever carries it. */
export const statutDe = (e: unknown): number | undefined => (e !== null && typeof e === 'object' && 'statut' in e ? Number((e as { statut: unknown }).statut) : undefined);
const sansDonnees = (champ: string): string => champ.replace(/^donnees\.?/, '');
const LIRE = { profils: migrerProfil, vaisseaux_combat: migrerFicheCombat } as const;

export function accesCataloguesHttp(universId: number, suffixe = '', appeler: Appeler = appelerSite): AccesCatalogues {
  const univers = `/api/univers/${universId}`;
  const outil = `${univers}/outils/swn/seance`;
  const avec = (chemin: string, params: Record<string, string | undefined> = {}): string => {
    const q = new URLSearchParams(suffixe.replace(/^\?/, ''));
    for (const [k, v] of Object.entries(params)) if (v !== undefined) q.set(k, v);
    const s = q.toString();
    return s === '' ? chemin : `${chemin}?${s}`;
  };
  async function pages(chemin: string, nature: string): Promise<Brut[]> {
    const tout: Brut[] = [];
    let curseur: string | undefined;
    do {
      const p = await appeler<PageLue>('GET', avec(chemin, { nature, curseur }));
      tout.push(...p.elements);
      curseur = p.suivant ?? undefined;
    } while (curseur !== undefined);
    return tout;
  }
  /** `sinon` in place of what this reader does not have. */
  const ouSinon = async <T, S>(lecture: Promise<T>, sinon: S): Promise<T | S> => lecture.catch((e: unknown) => { if (statutDe(e) === 404 || statutDe(e) === 403) return sinon; throw e; });
  const fiche = (f: { id: number; cle?: string; titre: string; type: string }): FicheNommee[] => (f.cle === undefined ? [] : [{ id: f.id, cle: f.cle, titre: f.titre, type: f.type }]);

  const acces: AccesCatalogues = {
    lister: async <N extends Nature>(nature: N) => (await pages(`${outil}/catalogue/gestion`, nature)).map((e): Element<DonneesDe<N>> => {
      const { nom: _nom, resume: _resume, donnees, ...textes } = (e.donnees ?? {}) as Record<string, unknown>;
      return {
        cle: e.cle, nom: e.nom, resume: typeof e.donnees?.resume === 'string' ? e.donnees.resume : '', origine: e.origine ?? 'univers', masque: e.masque ?? false, version: e.version ?? 1,
        enveloppe: textes as Element<unknown>['enveloppe'], donnees: LIRE[nature](donnees) as DonneesDe<N> | null,
      };
    }),
    lireEquipement: async () => (await ouSinon(pages(`${univers}/outils/swn/personnages/catalogue/gestion`, 'equipement'), [])).filter((e) => e.origine !== 'retire').map((e) => {
      const donnees = (e.donnees?.donnees ?? e.donnees ?? {}) as Record<string, unknown>;
      return { cle: e.cle, ...armeDuCatalogue(e.nom, donnees), estArme: typeof donnees.categorie === 'string' && donnees.categorie.startsWith('arme') };
    }),
    async lireConceptions() {
      const lues = await ouSinon(appeler<{ conceptions: { ficheId: number; titre: string; coque: { nom: string } }[] }>('GET', avec(`${univers}/outils/swn/vaisseaux/conceptions`)), { conceptions: [] });
      if (lues.conceptions.length === 0) return [];
      // A design is named by the key of its sheet, which the list of the designs does not carry.
      const cles = new Map<number, string>();
      let curseur: string | undefined;
      do {
        const p = await appeler<{ fiches: { id: number; cle?: string }[]; suivant: string | null }>('GET', avec(`${univers}/fiches`, { type: 'vaisseau', curseur }));
        for (const f of p.fiches) if (f.cle !== undefined) cles.set(f.id, f.cle);
        curseur = p.suivant ?? undefined;
      } while (curseur !== undefined);
      return lues.conceptions.flatMap((c) => { const cle = cles.get(c.ficheId); return cle === undefined ? [] : [{ cle, fiche: c.ficheId, titre: c.titre, coque: c.coque.nom }]; });
    },
    lireCombat: (cle) => ouSinon(appeler<VueCombat>('GET', avec(`${outil}/vaisseaux_combat/${encodeURIComponent(cle)}`)), null),
    async lireFiche(cle) {
      const f = await ouSinon(appeler<{ id: number; cle?: string; titre: string; type: string }>('GET', avec(`${univers}/fiches/${encodeURIComponent(cle)}`)), null);
      return f && { id: f.id, cle: f.cle ?? cle, titre: f.titre, type: f.type };
    },
    async chercherFiches(texte) {
      const p = await appeler<{ fiches: { id: number; cle?: string; titre: string; type: string }[]; suivant: string | null }>('GET', avec(`${univers}/fiches`, { q: texte.trim() || undefined }));
      return { fiches: p.fiches.flatMap(fiche), plus: p.suivant !== null };
    },
    async ecrire(nature, element, versionLue) {
      const fichier = (version: string) => ({ catalogue: 'swn/seance', version, [nature]: [element] });
      const apercu = await appeler<Rapport>('POST', avec(`${outil}/catalogue/apercu`), fichier('seance'));
      const fautes = (r: Rapport) => new Map(r.refus.map((x) => [sansDonnees(x.champ), x.raison]));
      if (apercu.refus.length > 0) return { ecrit: false, fautes: fautes(apercu) };
      // The import compares no version: it is read again just before. What remains between the two is not guarded.
      const ici = (await pages(`${outil}/catalogue/gestion`, nature)).find((e) => e.cle === element.cle);
      if ((ici?.version ?? null) !== versionLue) throw new ElementChange();
      let r: Rapport;
      try {
        r = await appeler<Rapport>('POST', avec(`${outil}/catalogue/application`), fichier(apercu.versionCatalogue ?? 'seance'));
      } catch (e) {
        // What the storage alone can refuse (a lore sheet that has its combat sheet already) stops the import, with its field.
        const champ = (e as { details?: { champ?: unknown } }).details?.champ;
        if (statutDe(e) === 400 && typeof champ === 'string') return { ecrit: false, fautes: new Map([[sansDonnees(champ), (e as Error).message]]) };
        throw e;
      }
      if (r.refus.length > 0) return { ecrit: false, fautes: fautes(r) };
      return { ecrit: true, signalements: (r.signalements ?? []).map((s) => s.raison) };
    },
    async masquer(nature, cle, masque, version) {
      try {
        await appeler('PUT', `${outil}/catalogue/${nature}/${encodeURIComponent(cle)}/masque`, { masque, version });
      } catch (e) { if (statutDe(e) === 409) throw new ElementChange(); throw e; }
    },
    retirer: async (nature, cle, retire) => { await appeler('PUT', `${outil}/catalogue/${nature}/${encodeURIComponent(cle)}/retrait`, { retire }); },
    lireUsages: (nature, cle) => appeler('GET', avec(`${outil}/catalogue/${nature}/${encodeURIComponent(cle)}/usages`)),
    async effacer(geste, nature, cle, version, confirme) {
      const element = `${outil}/catalogue/${nature}/${encodeURIComponent(cle)}`;
      try {
        if (geste === 'original') await appeler('PUT', avec(`${element}/original`), { version, confirme });
        else await appeler('DELETE', avec(element, { version: String(version), confirme: String(confirme) }));
      } catch (e) {
        if (statutDe(e) !== 409) throw e;
        throw (e as { details?: { code?: unknown } }).details?.code === 'element_utilise' ? new ElementUtilise() : new ElementChange();
      }
    },
  };
  return acces;
}

/** The skills of the characters' catalogue, by name: what a text may cite as a roll. */
export async function lireCompetences(univers: number): Promise<{ cle: string; nom: string }[]> {
  const lu = await appelerSite<{ natures?: { competences?: { cle: string; nom: string }[] } }>('GET', `/api/univers/${univers}/outils/swn/personnages/catalogue`);
  return (lu.natures?.competences ?? []).map(({ cle, nom }) => ({ cle, nom })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}

/** What to say of a gesture that failed. */
export function direErreur(e: unknown): string {
  if (e instanceof ElementChange) return 'Cet élément a changé depuis que vous l’avez ouvert : rien n’a été enregistré. Rechargez la page pour repartir de sa version actuelle.';
  if (e instanceof ErreurApi || statutDe(e) !== undefined) return (e as Error).message;
  return 'Le geste n’a pas abouti.';
}
