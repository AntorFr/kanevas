// The app and the starting world of the route tests of the session (AD-sous-systeme-3): the module `table`, an invented tool that
// brings rules, the doors these routes stand on, and the example session (`seance/exemples/seance-exemple.ts`) laid through the
// services. Never `buildApp` nor `semerBouchon`, and nothing of a real game system. Not a test file; a test sets its environment
// before it imports this.
import type { LightMyRequestResponse } from 'fastify';
import { z } from 'zod';

import { monterApp } from '../../app-socle.js';
import { pngPlat } from '../../bouchon/png-plat.js';
import { registerBouchonRoutes } from '../../routes/bouchon.js';
import { enregistrerImportContenu } from '../../routes/import-contenu.js';
import { enregistrerImportTable } from '../../routes/import-table.js';
import { registerOutilsRoutes } from '../../routes/outils.js';
import { assurerCompte } from '../../services/comptes.js';
import { introuvable } from '../../services/erreurs.js';
import { creerFiche } from '../../services/fiches.js';
import { assurerFichier } from '../../services/fichiers.js';
import { creerJeton } from '../../services/jetons.js';
import { ajouterMembre } from '../../services/membres.js';
import { poserActivation, poserVisibilite } from '../../services/outils.js';
import { deposerArtefact } from '../../services/table/artefacts.js';
import { poserElements } from '../../services/table/elements.js';
import { creerEtRattacherSysteme } from '../../services/systemes.js';
import { creerUnivers } from '../../services/univers.js';
import type { ContributionSeance, DeclarationModule } from '../declaration.js';
import { CLE_SOCLE_SEANCE } from './activation.js';
import { archiveEssai } from './archive-essai.js';
import { table } from './index.js';
import { registerAffichagesRoutes } from './routes-artefacts.js';
import type { ElementLu, ModuleSeance } from './seance/contrat.js';
import { outilEssai } from './seance/exemples/monde-fil.js';
import { ARTEFACT_EXEMPLE, ELEMENTS_SOCLE_EXEMPLE } from './seance/exemples/seance-exemple.js';
import type { Duel } from './seance/monde-noyau.js';
import type { LotReponse } from './seance/portes.js';

/** The invented tool that brings its rules to the session. */
export const CLE_REGLES = 'essai/regles';
const HEROS: Readonly<Record<string, string>> = { 'ilse-varn': 'Ilse Varn', 'dorian-hale': 'Dorian Hale', 'mina-ostrow': 'Mina Ostrow' };
/** The heroes whose sheet no longer reads: a test names one, a new world forgets them. */
export const fiches = { illisibles: new Set<string>() };

const essai = outilEssai();
/** The modules of the invented world, each with something for whoever holds one of its participants. */
const modules = essai.modules.map((m): ModuleSeance => {
  if (m.cle === 'essai/heros') return { ...m, vuePour: (etat) => ({ vie: (etat as { vie: number }).vie }) };
  if (m.cle === 'essai/duel') return { ...m, vuePour: (etat) => ({ tour: (etat as Duel).tour }) };
  // A module that forgets the rule: it names a space. The piece must never leave.
  return { ...m, vuePour: () => ({ espace: 'entite:pj.ilse-varn' }) };
});

const seance: ContributionSeance = {
  modules: () => modules, mesures: [{ nom: 'essai.perdus', libelle: 'Vie perdue', unite: '' }],
  genresParticipant: [
    { genre: 'essai/pj', module: 'essai/heros', libelle: 'Héros', joueurs: true }, { genre: 'essai/figurant', module: 'essai/figurant', libelle: 'Figurant' },
  ],
  genresElement: [{
    genre: 'essai/duel', libelle: 'Duel', forme: 1, migrer: (d) => d,
    schema: z.strictObject({ titre: z.string().min(1), vigiles: z.int().min(1), deja: z.array(z.string()).optional() }),
  }],
  jets: essai.jets!, genresEffet: essai.genresEffet!.map((e) => ({ ...e })), vues: essai.vues!.map((v) => ({ ...v, lire: () => null })),
  lies: (db, _universId, compteId) =>
    ((db.prepare('SELECT username FROM comptes WHERE id = ?').get(compteId) as { username: string } | undefined)?.username === 'lea' ? [{ genre: 'essai/pj', source: 'ilse-varn' }] : []),
  amorcer: (_db, _acteur, _universId, { source }) => {
    if (!Object.hasOwn(HEROS, source) || fiches.illisibles.has(source)) throw introuvable();
    return { vie: 10 };
  },
  reserve: () => Object.entries(HEROS).map(([source, nom]) => ({ genre: 'essai/pj', source, nom, amorce: { vie: 10 } })),
  descendre: () => ({ nom: 'essai' }), contexte: (part) => part,
  proposerReport: () => [], reporter: () => ({ ecarts: [], durables: [] }),
};
const regles: DeclarationModule = {
  nom: 'essai', libelle: 'Jeu inventé', reglagesCommuns: {},
  outils: [{
    cle: CLE_REGLES, libelle: 'Règles inventées', description: 'd', type: 'aide', portee: 'tous', dependances: [], usages: [], reglages: {},
    visibiliteParDefaut: { mj: true, joueur: false }, ecran: { libelle: 'Règles inventées', icone: 'Map', phrase: 'Une phrase', groupe: 'systeme' }, seance,
  }],
};

/** The application: the stub sign-in, the tools, the batches of the import, and both doors of the session. */
export const monterTable = () => monterApp({
  modules: [table, regles], ouvertes: [registerBouchonRoutes, registerAffichagesRoutes], api: [enregistrerImportContenu, enregistrerImportTable], gardees: [registerOutilsRoutes],
});

export type Methode = 'GET' | 'PUT' | 'POST' | 'DELETE';
/** One door of the session: a method, a path under the root of the session, a body. */
export type Appel = (methode: Methode, chemin: string, corps?: unknown) => Promise<LightMyRequestResponse>;

/** A command as a test writes it: its shape and its data may be left out. */
export interface CommandeEssai { sorte: string; donnees?: object; espace?: string }

/** The key of the session the world lays, of its three scenes, and of the duel of its second one. */
export const SEANCE = 'balise-muette-1';
export const DUEL = 'embuscade-des-vigiles';
/** The key, in the library, of the archive of the display. */
export const ARCHIVE_ESSAI = 'archive-du-tableau';

/**
 * Antor leads « Les confins », where the session and the invented tool are on; Léa plays Ilse Varn there, Teo plays nobody;
 * Mira leads another universe. Two scenarios carry the elements of the
 * example, and one animated display is laid. No session is.
 */
export async function mondeTable() {
  const app = await monterTable();
  const { db } = app;
  fiches.illisibles.clear();
  const comptes = Object.fromEntries(['antor', 'lea', 'teo', 'mira'].map((nom) => [nom, assurerCompte(db, nom).id])) as Record<'antor' | 'lea' | 'teo' | 'mira', number>;
  const { antor } = comptes;
  const u = creerUnivers(db, antor, { nom: 'Les confins' }).id;
  const ailleurs = creerUnivers(db, comptes.mira, { nom: 'Ailleurs' }).id;
  creerEtRattacherSysteme(db, antor, u, { nom: 'Système inventé' });
  for (const cle of [CLE_SOCLE_SEANCE, CLE_REGLES]) poserActivation(db, antor, { niveau: 'univers', id: u }, cle, true);
  for (const nom of ['lea', 'teo']) ajouterMembre(db, antor, u, nom, 'joueur');

  const scenario = (titre: string, sections: string[]): { id: number; cle: string; sections: string[] } => {
    const { id } = creerFiche(db, antor, u, { type: 'aventure', titre, sections: sections.map((s) => ({ titre: s, joueursLisent: false })) });
    const { cle } = db.prepare('SELECT cle FROM fiches WHERE id = ?').get(id) as { cle: string };
    return { id, cle, sections: (db.prepare('SELECT cle FROM sections WHERE fiche_id = ? ORDER BY ordre').all(id) as { cle: string }[]).map((s) => s.cle) };
  };
  const balise = scenario('La balise muette', ['Le quai 9', 'Le relais Kestrel', 'Le sillage']);
  const dette = scenario('Une dette à solder', ['Le comptoir']);
  const pose = ({ cle, genre, section, forme, donnees }: ElementLu) => ({ cle, genre, forme, donnees, ...(section === null ? {} : { section }) });
  poserElements(db, { compteId: antor }, u, { scenario: balise.cle }, { elements: [
    ...ELEMENTS_SOCLE_EXEMPLE.filter((e) => !e.cle.startsWith('dette.')).map(pose),
    { cle: DUEL, genre: 'essai/duel', section: 'le-relais-kestrel', forme: 1, donnees: { titre: 'Embuscade', vigiles: 3, deja: ['pj.dorian-hale'] } },
  ] });
  poserElements(db, { compteId: antor }, u, { scenario: dette.cle }, {
    elements: ELEMENTS_SOCLE_EXEMPLE.filter((e) => e.cle.startsWith('dette.')).map((e) => pose({ ...e, cle: e.cle.slice('dette.'.length) })),
  });

  const semis = creerJeton(db, antor, { nom: 'Semis', dureeJours: 30, contenu: true, acces: { tous: false, univers: [{ universId: u, niveau: 'ecriture' }] } }).jeton;
  /** A file of the library under a key, kept to the GM; under a key already taken, it replaces the bytes. */
  const fichier = async (cle: string, nom: string, octets: Buffer): Promise<void> => {
    await assurerFichier(db, { ...semis, universId: u, niveau: 'ecriture' }, null, cle, { nom, visibilite: 'mj', flux: (async function* () { yield octets; })() });
  };
  /** A picture of the library under a key, kept to the GM: what a view shows is opened by the view, not by the library. */
  const image = async (cle: string, cote = 8): Promise<Buffer> => {
    const png = pngPlat([40, 60, 80], cote);
    await fichier(cle, `${cle}.png`, png);
    return png;
  };
  const plan = await image('plan-du-quai');
  await image('salle-des-machines', 12);
  await fichier(ARCHIVE_ESSAI, 'tableau.zip', archiveEssai());
  deposerArtefact(db, { compteId: antor }, u, ARTEFACT_EXEMPLE, { fichier: ARCHIVE_ESSAI });

  const entetes: Record<string, { cookie: string }> = {};
  for (const compte of Object.keys(comptes)) {
    const r = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    entetes[compte] = { cookie: `kanevas_session=${r.cookies.find((c) => c.name === 'kanevas_session')!.value}` };
  }
  const appeler = (racine: string, headers: Record<string, string>, suffixe = ''): Appel => (method, chemin, corps) =>
    app.inject({ method, url: `${racine}/seance${chemin}${suffixe === '' ? '' : `${chemin.includes('?') ? '&' : '?'}${suffixe}`}`, headers, ...(corps === undefined ? {} : { payload: corps as object }) });
  /** The session door, as this account; `joueur` is a GM who looks as a player. */
  const session = (compte: string, options: { joueur?: boolean; univers?: number } = {}): Appel =>
    appeler(`/api/univers/${options.univers ?? u}/outils/table`, entetes[compte]!, options.joueur ? 'mode=joueur' : '');
  const valeurs = new Map<string, string>();
  /** The token of an account at a level on this universe, carrying the tool of the session (or those given). */
  const valeurJeton = (compte: keyof typeof comptes, niveau: 'lecture' | 'ecriture', outils: string[] = [CLE_SOCLE_SEANCE]): string => {
    const nom = `${compte}-${niveau}-${outils.join('+')}`;
    if (!valeurs.has(nom)) {
      valeurs.set(nom, creerJeton(db, comptes[compte], {
        nom, dureeJours: 30, ...(outils.length > 0 ? { outils } : { contenu: true }), acces: { tous: false, univers: [{ universId: u, niveau }] },
      }).valeur);
    }
    return valeurs.get(nom)!;
  };
  const jeton = (compte: keyof typeof comptes, niveau: 'lecture' | 'ecriture', outils?: string[]): Appel =>
    appeler(`/api/v1/univers/${u}/outils/table`, { authorization: `Bearer ${valeurJeton(compte, niveau, outils)}` });

  /** The two doors of the GM who leads. */
  const portes: Record<'session' | 'jeton', Appel> = { session: session('antor'), jeton: jeton('antor', 'ecriture') };
  /** Opens the tool and the session to the players of the universe. */
  const ouvrirAux = (ouverture: 'personne' | 'participants' | 'membres'): void => {
    poserVisibilite(db, antor, { niveau: 'univers', id: u }, CLE_SOCLE_SEANCE, { mj: true, joueur: true });
    db.prepare('UPDATE seance_seances SET ouverture = ? WHERE cle = ?').run(ouverture, SEANCE);
  };
  let gestes = 0;
  /** A batch of commands, with a gesture of its own. */
  const lot = (...commandes: CommandeEssai[]) =>
    ({ geste: `geste-${String(gestes += 1).padStart(6, '0')}`, commandes: commandes.map((c) => ({ forme: 1, donnees: {}, ...c })) });
  const reussir = async (methode: Methode, chemin: string, corps: object, appel: Appel = portes.session): Promise<LightMyRequestResponse> => {
    const r = await appel(methode, chemin, corps);
    if (r.statusCode !== 200) throw new Error(`refused: ${chemin} ${r.body}`);
    return r;
  };
  /** Plays a batch that must pass, as the GM. */
  const jouer = async (...commandes: CommandeEssai[]): Promise<LotReponse> =>
    (await reussir('POST', `/seances/${SEANCE}/commandes`, lot(...commandes))).json() as LotReponse;
  /** Lays the session of the example, ready to open. */
  const preparer = async (appel: Appel = portes.session): Promise<void> => {
    const s = `/seances/${SEANCE}`;
    await reussir('PUT', s, { titre: 'La balise muette', serie: 'Les confins' }, appel);
    await reussir('PUT', `${s}/scenarios`, { version_lue: 1, scenarios: [{ fiche: balise.cle }, { fiche: dette.cle, prefixe: 'dette' }] }, appel);
    await reussir('PUT', `${s}/scenes`, { version_lue: 2, scenes: [
      { cle: 'quai', titre: 'Le quai 9', fiche: balise.cle, section: 'le-quai-9' }, { cle: 'relais', titre: 'Le relais Kestrel', fiche: balise.cle, section: 'le-relais-kestrel' },
    ] }, appel);
    await reussir('PUT', `${s}/participants`, { version_lue: 3, participants: ['ilse-varn', 'dorian-hale'].map((source) => ({ genre: 'essai/pj', source })) }, appel);
  };
  /** The same, opened. */
  const ouvrir = async (): Promise<void> => { await preparer(); await jouer({ sorte: 'table/socle:ouvrir' }); };
  /** A device takes the session away: an active lease, laid by hand. */
  const emporter = (): void => {
    db.prepare(`INSERT INTO seance_baux (seance_id, plume, appareil, empreinte_paquet, modules, versions, depuis_rang, pris_le)
      SELECT id, 'b1', 'Tablette', ?, '[]', '{}', 0, '2031-01-01T00:00:00.000Z' FROM seance_seances WHERE cle = ?`).run('0'.repeat(32), SEANCE);
  };
  return {
    app, db, u, ailleurs, comptes, entetes, balise, dette, plan, image, fichier, session, jeton, valeurJeton, portes, ouvrirAux, lot, jouer, preparer, ouvrir, emporter,
  };
}
export type MondeTable = Awaited<ReturnType<typeof mondeTable>>;
