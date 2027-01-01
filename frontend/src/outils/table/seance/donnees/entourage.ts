// What the page of the preparation reads AROUND a session, and that no access of `port.ts` gives: the adventure sheets of the
// universe and their sections (to choose a scenario, then a scene), its members (to hand a participant over), and what was
// played apart on a device (session model § 11.4: the branches of a session, read back then settled).
//
// Same rules as the accesses: a method is a gesture, a failure is an `ErreurAcces`, no screen names an address. ONLINE ONLY,
// and for the GM: like the preparation itself, it does not exist in the app.
import type { z } from 'zod';

import type { JournalAnnexe, LigneJournal, schemaJournalLu, schemaJournauxAnnexesLus, schemaOrphelinsLus } from '../../../../../../src/outils/table/seance/portes';
import { appeler } from '../../../../api';
import { adressesSeance, erreurDuServeur, type Reseau } from './http';

export type { JournalAnnexe };

/** An adventure sheet, which a session may play as a scenario. `id` is only good for `lireSections`. */
export interface Aventure { id: number; cle: string; titre: string }
/** A section of an adventure, which a session may cite as a scene. */
export interface SectionAventure { cle: string; titre: string }
/** A `.zip` of the media library, which a display may be declared from. `cle` is its id: a file dropped on a screen has no other key. */
export interface Archive { cle: string; nom: string }
/** A member of the universe, to whom a participant may be handed. */
export interface Membre { compteId: number; nom: string; mj: boolean }

/** What surrounds the preparation of the sessions of one universe. */
export interface Entourage {
  /** Every adventure of the universe the GM reads, in the order of the server. */
  listerAventures(): Promise<Aventure[]>;
  /** The sections of one adventure that have a key, in order. */
  lireSections(aventure: Aventure): Promise<SectionAventure[]>;
  /** The archives of the media library, newest first. */
  listerArchives(): Promise<Archive[]>;
  /** The members of the universe. */
  listerMembres(): Promise<Membre[]>;
  /** What was played apart from this session: branches and orphans, oldest first. */
  listerAPart(seance: string): Promise<JournalAnnexe[]>;
  /** The lines of one of them, one page; `apres` is the rank the last page ended at, `suite` the next one, `null` at the end. */
  lireAPart(seance: string, id: number, apres?: number): Promise<{ lignes: LigneJournal[]; suite: number | null }>;
  /** Marks one of them settled, or takes the mark back. Nothing of it is ever folded into the session. */
  reglerAPart(seance: string, id: number, regle: boolean): Promise<JournalAnnexe>;
  /** What devices played for sessions the universe does not know any more, oldest first. */
  listerOrphelins(): Promise<JournalAnnexe[]>;
}

interface PageFiches { fiches: { id: number; cle?: string; titre: string }[]; suivant?: string | null }
interface PageFichiers { fichiers: { id: number; nom: string }[]; suite: number | string | null }
interface FicheLue { sections: { cle?: string | null; titre: string }[] }

export function entourageHttp(univers: number, reseau: Reseau = {}): Entourage {
  const demander = reseau.appeler ?? appeler;
  const api = async <T>(methode: string, chemin: string, corps?: unknown): Promise<T> => {
    try { return await demander<T>(methode, chemin, corps); } catch (e) { throw erreurDuServeur(e); }
  };
  const racine = `/api/univers/${univers}`;
  const seances = adressesSeance(univers);
  const aPart = (seance: string, id?: number): string => `${seances.seance(seance)}/journaux${id === undefined ? '' : `/${id}`}`;
  return {
    async listerAventures() {
      const toutes: Aventure[] = [];
      let curseur: string | null = null;
      do {
        const page: PageFiches = await api('GET', `${racine}/fiches?type=aventure${curseur === null ? '' : `&curseur=${encodeURIComponent(curseur)}`}`);
        toutes.push(...page.fiches.map((f) => ({ id: f.id, cle: f.cle ?? String(f.id), titre: f.titre })));
        curseur = page.suivant ?? null;
      } while (curseur !== null);
      return toutes;
    },
    async lireSections(aventure) {
      const { sections } = await api<FicheLue>('GET', `${racine}/fiches/${aventure.id}`);
      return sections.flatMap((s) => (s.cle ? [{ cle: s.cle, titre: s.titre }] : []));
    },
    async listerArchives() {
      const toutes: Archive[] = [];
      let suite: PageFichiers['suite'] = null;
      do {
        const page: PageFichiers = await api('GET', `${racine}/fichiers?nature=documents&q=.zip${suite === null ? '' : `&apres=${encodeURIComponent(suite)}`}`);
        toutes.push(...page.fichiers.filter((f) => /\.zip$/i.test(f.nom)).map((f) => ({ cle: String(f.id), nom: f.nom })));
        suite = page.suite;
      } while (suite !== null);
      return toutes;
    },
    async listerMembres() {
      const membres = await api<{ compteId: number; username: string; role: string }[]>('GET', `${racine}/membres`);
      return membres.map((m) => ({ compteId: m.compteId, nom: m.username, mj: m.role === 'mj' }));
    },
    listerAPart: async (seance) => (await api<z.infer<typeof schemaJournauxAnnexesLus>>('GET', aPart(seance))).journaux,
    async lireAPart(seance, id, apres) {
      const { lignes, curseur } = await api<z.infer<typeof schemaJournalLu>>('GET', `${seances.journal(seance)}?journal=${id}${apres === undefined ? '' : `&apres=${apres}`}`);
      return { lignes, suite: curseur === null ? null : Number(curseur) };
    },
    reglerAPart: (seance, id, regle) => api('PUT', `${aPart(seance, id)}/regle`, { regle }),
    listerOrphelins: async () => (await api<z.infer<typeof schemaOrphelinsLus>>('GET', `${racine}/outils/table/seance/orphelins`)).journaux,
  };
}
