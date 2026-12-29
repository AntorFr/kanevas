import type { Db } from '../../db/db.js';
import type { ContributionSeance } from '../../outils/declaration.js';
import { phrase } from '../../outils/table/seance/dire.js';
import type { ArtefactPrepare, OutilFil, PreparationFil } from '../../outils/table/seance/effets.js';
import { moduleFil } from '../../outils/table/seance/fil.js';
import type { Regles } from '../../outils/table/seance/frontiere.js';
import { lireManifeste } from '../../outils/table/seance/manifeste.js';
import { decideurSocle } from '../../outils/table/seance/socle.js';
import { MODULE_SOCLE } from '../../outils/table/seance/entree.js';
import { aPlat } from '../../outils/table/seance/autour.js';
import type { ModuleSeance } from '../../outils/table/seance/contrat.js';
import type { ParticipantAjouter } from '../../outils/table/seance/types-socle.js';
import { resoudreFiche } from '../cles.js';
import { ErreurService } from '../erreurs.js';
import { chargerFiche, lireFiche } from '../fiches.js';
import { sonsDeSection } from '../sons.js';
import type { Acteur } from '../types.js';
import { elementsDeSeance, genresConnus, sectionsDeSeance } from './elements.js';
import type { LigneSeance, Moteur } from './etats.js';
import { contributionsActives, scenariosDe } from './gardes.js';
import { moteurDesOutils, type SocleDuMoteur } from './jouer.js';
import { fichierConnu, sectionDeScene, sonConnu } from './manques.js';
import { portraitsDesParticipants } from './portraits.js';
import { participantsDe, scenesDe } from './seances.js';

/**
 * The engine a session is played and read with on the server: the real thread, closed over the preparation of ONE session, the
 * decider of the core, and the starts the opening needs. It is what `moteurDesOutils` (`jouer.ts`) asks for as `SocleDuMoteur`.
 *
 * It reads the preparation again at every batch, so it renders no text and lists no library: a file, a sound or a sheet is
 * looked for when, and only when, the thread or the view names it. The picture of a participant is read the same way, once
 * and for everyone, the first time the view asks for one (`portraits.ts`).
 */

/** A record that reads each key the first time it is asked for, and holds only what exists. It is asked by key, never listed. */
export function aLaDemande<T>(lire: (cle: string) => T | undefined): Readonly<Record<string, T>> {
  const lus = new Map<string, T | undefined>();
  const lu = (cle: string | symbol): T | undefined => {
    if (typeof cle !== 'string') return undefined;
    if (!lus.has(cle)) lus.set(cle, lire(cle));
    return lus.get(cle);
  };
  return new Proxy<Record<string, T>>({}, {
    get: (_o, cle) => lu(cle),
    has: (_o, cle) => lu(cle) !== undefined,
    getOwnPropertyDescriptor: (_o, cle) => {
      const value = lu(cle);
      return value === undefined ? undefined : { value, enumerable: true, configurable: true, writable: true };
    },
  });
}

/** The displays of a universe whose manifest reads: one that does not is told by its deposit, never by the play. */
const artefactsPrepares = (db: Db, universId: number): ArtefactPrepare[] =>
  (db.prepare('SELECT cle, manifeste FROM seance_artefacts WHERE univers_id = ? ORDER BY cle').all(universId) as { cle: string; manifeste: string }[])
    .flatMap(({ cle, manifeste }) => {
      const lu = lireManifeste(JSON.parse(manifeste));
      return 'manifeste' in lu ? [{ cle, manifeste: lu.manifeste }] : [];
    });

/** A lore sheet as a portrait shows it: its name for the GM, and the reference of its picture when it has one. */
export function ficheMontree(db: Db, acteur: Acteur, universId: number, cle: string): { nom: string; portrait: string | null } | undefined {
  const r = resoudreFiche(db, universId, cle, acteur.compteId);
  if (!r) return undefined;
  try {
    const f = chargerFiche(db, universId, r.id);
    return { nom: f.titre, portrait: f.illustration_fichier_id === null ? null : String(f.illustration_fichier_id) };
  } catch (e) {
    // A sheet of the game system lives in the space of the system: its picture is not a file of this universe.
    if (e instanceof ErreurService && e.code === 'introuvable') return { nom: lireFiche(db, acteur, universId, r.id).titre, portrait: null };
    throw e;
  }
}

/** What an active tool brings to the thread; its context is built the first time a roll asks for it. */
const outilFil = (c: ContributionSeance, contexte: (module: string) => unknown, lire: { db: Db; acteur: Acteur; universId: number }): OutilFil => ({
  modules: c.modules(), mesures: c.mesures, genresParticipant: c.genresParticipant,
  get systeme() { return contexte(this.modules[0]?.cle ?? ''); },
  ...(c.joueurs ? { joueurs: c.joueurs } : {}), ...(c.rafraichir ? { rafraichir: c.rafraichir } : {}),
  ...(c.jets ? { jets: c.jets } : {}), ...(c.genresEffet ? { genresEffet: c.genresEffet } : {}),
  // The share a view needs is far less than the context of the modules: its own reading gives it.
  ...(c.vues ? { vues: c.vues.map((v) => ({ module: v.module, reglages: v.reglages, donnees: v.donnees, rendre: (_part, r) => v.rendre(v.lire(lire.db, lire.acteur, lire.universId), r) })) } : {}),
});

/** The preparation of a session as the thread needs it. `acteur` is a GM of the universe. */
function preparationDeSeance(db: Db, acteur: Acteur, seance: LigneSeance, contexte: (module: string) => unknown): PreparationFil {
  const u = seance.univers_id;
  const outils = contributionsActives(db, u);
  const scenarios = scenariosDe(db, seance.id);
  const sections = sectionsDeSeance(db, acteur, u, scenarios);
  let portraits: Map<string, string> | undefined;
  return {
    elements: elementsDeSeance(db, seance, scenarios, sections, genresConnus(outils)),
    scenes: scenesDe(db, seance.id).map((s) => ({
      cle: s.cle, titre: s.titre, section: sectionDeScene({ sections }, s),
      sons: s.section_id === null ? [] : sonsDeSection(db, acteur, s.section_id)
        .flatMap((x) => (x.son ? [{ cle: x.son.cle, lecture: x.lecture ?? x.son.type, gain_db: x.gainDb }] : [])),
    })),
    artefacts: artefactsPrepares(db, u),
    // One record for the files and the sounds, as in a package: the thread asks whether what it is told to show or play exists.
    fichiers: aLaDemande((cle) => {
      const f = fichierConnu(db, acteur, u, cle) ?? sonConnu(db, acteur, u, cle);
      return f ? { nom: f.nom } : undefined;
    }),
    fiches: aLaDemande((cle) => ficheMontree(db, acteur, u, cle)),
    portrait: (cle) => (portraits ??= portraitsDesParticipants(db, acteur, u, seance.id, participantsDe(db, seance.id), outils)).get(cle) ?? null,
    attente: { univers: (db.prepare('SELECT nom FROM univers WHERE id = ?').get(u) as { nom: string }).nom, seance: seance.titre },
    outils: outils.map((o) => outilFil(o.seance, contexte, { db, acteur, universId: u })),
  };
}

/**
 * The `apport` of `table/socle:ouvrir` (§ 4.2): everyone expected, each with the start its tool reads TODAY from its durable
 * sheet. A sheet that no longer reads, or a kind no active tool brings, refuses the opening and names who: a session does not
 * open quietly with someone missing.
 */
function apportOuvrir(db: Db, acteur: Acteur, seance: LigneSeance): ParticipantAjouter[] {
  const outils = contributionsActives(db, seance.univers_id);
  const attendus = db.prepare(`SELECT cle, genre, nom, source_outil, source_cle, source_id FROM seance_participants
    WHERE seance_id = ? AND retire = 0 ORDER BY rowid`).all(seance.id) as
    { cle: string; genre: string; nom: string; source_outil: string | null; source_cle: string | null; source_id: number | null }[];
  return attendus.map((p) => {
    const illisible = (pourquoi: string): ErreurService =>
      new ErreurService('conflit', `La fiche de ${p.nom} ne se lit plus : ${pourquoi}`, 'fiche_illisible', p.cle);
    const outil = outils.find((o) => o.seance.genresParticipant.some((g) => g.genre === p.genre));
    if (!outil) throw illisible(`aucun outil actif n’apporte « ${p.genre} ».`);
    let amorce: unknown = null;
    if (p.source_cle !== null) {
      try {
        amorce = outil.seance.amorcer(db, acteur, seance.univers_id, { genre: p.genre, source: p.source_cle });
      } catch (e) {
        if (!(e instanceof ErreurService)) throw e;
        throw illisible(e.message);
      }
    }
    return {
      cle: p.cle, genre: p.genre, nom: p.nom, portee: 'seance', amorce,
      source: p.source_cle === null ? null : { outil: p.source_outil ?? outil.cle, cle: p.source_cle, id: p.source_id },
    };
  });
}

/** What the core of the session brings to the engine; `lue` receives the preparation each time it is read. */
const socle = (lue: (p: PreparationFil) => void = () => {}): SocleDuMoteur => ({
  preparer: (db, acteur, seance, contexte) => {
    const preparation = preparationDeSeance(db, acteur, seance, contexte);
    lue(preparation);
    return { fil: moduleFil(preparation) as unknown as ModuleSeance, element: (cle) => preparation.elements.find((e) => e.cle === cle) };
  },
  decideur: decideurSocle,
  apport: (db, acteur, seance, _lue, commandes) =>
    (aPlat(commandes).some((c) => c.sorte === `${MODULE_SOCLE}:ouvrir`) ? apportOuvrir(db, acteur, seance) : undefined),
  phrase: (entree, noms, regles) => phrase(entree, noms, (module) => regles.modules.get(module)?.dire),
});

/** THE engine of the server: what every door plays and reads a session with. */
export const moteurSeance: Moteur = moteurDesOutils(socle());

/** The rules of a session with the very preparation they are closed over: what the players' view is built from. */
export function monterJeu(db: Db, acteur: Acteur, seance: LigneSeance): { regles: Regles; preparation: PreparationFil } {
  let preparation: PreparationFil | undefined;
  const regles = moteurDesOutils(socle((p) => { preparation = p; })).regles(db, acteur, seance);
  return { regles, preparation: preparation! };
}
