// The app and the starting world of the tests of the two catalogues of the session rules (`swn/seance`), by the routes and by
// the MCP door: `monterApi` with the star map's module, the module of the session, and the doors of these catalogues. Never
// `buildApp` nor `semerBouchon`. Not a test file; a test sets its environment before it imports this.
import { enregistrerImportSeanceSwn } from '../../routes/import-seance-swn.js';
import { enregistrerImportTable } from '../../routes/import-table.js';
import { monterApi, semerMondeApi } from '../../routes/monde-routes-api.js';
import { cleDeUnivers, changerCleFiche } from '../../services/cles.js';
import { creerFiche } from '../../services/fiches.js';
import { creerJeton } from '../../services/jetons.js';
import { ajouterMembre, changerRole } from '../../services/membres.js';
import { poserActivation, poserVisibilite } from '../../services/outils.js';
import type { DeclarationAide, DeclarationModule } from '../declaration.js';
import { table } from '../table/index.js';
import { SEMIS_CARTE_SPATIALE, swn } from './monde-carte-spatiale.js';
import { outilsSeanceSwn } from './seance/assistant.js';
import { FICHES_COMBAT_EXEMPLE, PROFILS_EXEMPLE } from './seance/exemples/seance-exemple.js';
import { enregistrerSeanceSwn, porteSession } from './seance/routes.js';

/** The module `swn` with the doors of these catalogues laid on it, whether its declaration lays them yet or not. */
const avecPortes: DeclarationModule = {
  ...swn,
  outils: swn.outils.map((o) => (o.cle === 'swn/seance' ? { ...o, outilsAssistant: outilsSeanceSwn } as DeclarationAide : o)),
  routes: async (app, garde) => {
    await swn.routes?.(app, garde);
    if (!app.hasRoute({ method: 'GET', url: `${porteSession(garde).racine}/profils/:cle` })) enregistrerSeanceSwn(app, porteSession(garde));
  },
};

type Methode = 'GET' | 'POST' | 'PUT' | 'DELETE';
/** The two weapons the profiles of the example name. */
const EQUIPEMENT = [
  { cle: 'fusil-du-relais', nom: 'Fusil du relais', donnees: { categorie: 'arme_distance', degats: '1d10' } },
  { cle: 'pistolet-court', nom: 'Pistolet court', donnees: { categorie: 'arme_distance', degats: '1d6' } },
];
/** A file of the catalogue, from the elements of the session example. */
export const fichierExemple = (version = 'exemple-1') => ({
  catalogue: 'swn/seance', version,
  profils: Object.entries(PROFILS_EXEMPLE).map(([cle, p]) => ({ cle, ...p })),
  vaisseaux_combat: Object.entries(FICHES_COMBAT_EXEMPLE).filter(([cle]) => cle !== 'le-colibri').map(([cle, f]) => ({ cle, ...f })),
});
/** The same, for a game system: nothing of it names a sheet. */
export const fichierSysteme = (version = 'systeme-1') => ({
  catalogue: 'swn/seance', version,
  profils: [{ cle: 'rodeur', nom: 'Rôdeur', resume: 'Créature des coursives', donnees: { v: 1, espece: 'creature', dv: 2, ca: 13, attaque: 3, sauvegarde: 14 } }],
  vaisseaux_combat: [{ cle: 'vedette', nom: 'Vedette', donnees: {
    v: 1, coque: { source: 'saisie', classe: 'chasseur', pv: 8, ca: 14, armure: 1, vitesse: 4, armes: [{ cle: 'canon', nom: 'Canon', degats: '1d8' }] }, equipage: { genre: 'pnj', pc: 2, competence: 1 } } }],
});

/**
 * Antor is the GM, Léa plays. The tools of the session are on, closed to the players; three
 * sheets carry the keys the example names, and « Vent d'Orak » has a design.
 */
export async function mondeCatalogues() {
  const app = await monterApi({ modules: [avecPortes, table], api: [enregistrerImportSeanceSwn, enregistrerImportTable] });
  semerMondeApi(app.db, SEMIS_CARTE_SPATIALE);
  const un = <T>(sql: string, ...p: unknown[]) => app.db.prepare(sql).get(...p) as T;
  const id = (compte: string) => un<{ id: number }>('SELECT id FROM comptes WHERE username = ?', compte).id;
  const { id: u, systeme_id: sys } = un<{ id: number; systeme_id: number }>('SELECT id, systeme_id FROM univers WHERE nom = ?', "Éneria d'essai");
  if (!un('SELECT 1 FROM membres WHERE compte_id = ? AND univers_id = ?', id('lea'), u)) ajouterMembre(app.db, id('antor'), u, 'lea', 'joueur');
  const mj = { compteId: id('antor') };
  const univers = { niveau: 'univers' as const, id: u };
  for (const cle of ['table/seance', 'swn/vaisseaux', 'swn/personnages', 'swn/seance']) poserActivation(app.db, mj, univers, cle, true);

  const cookies: Record<string, string> = {};
  for (const compte of ['antor', 'lea']) {
    const r = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    cookies[compte] = `kanevas_session=${r.cookies.find((c) => c.name === 'kanevas_session')!.value}`;
  }
  /** A sheet whose one section is open to the players or not, under a key of its own. */
  const fiche = (type: string, titre: string, cle: string, ouverte: boolean) => {
    const f = creerFiche(app.db, mj.compteId, u, { type, titre, ...(type === 'personnage' ? { charge: { pj: false } } : {}), sections: [{ titre: 'Description', joueursLisent: ouverte }] });
    changerCleFiche(app.db, mj, u, f.id, cle);
    return f.id;
  };
  const fiches = {
    rhea: fiche('personnage', 'Rhea Maddox', 'rhea-maddox', true),
    relais: fiche('lieu', 'Relais Kestrel', 'relais-kestrel', true),
    mante: fiche('objet', 'La Mante', 'la-mante', false),
  };
  const orak = un<{ cle: string }>("SELECT cle FROM fiches WHERE univers_id = ? AND titre = ?", u, "Vent d'Orak").cle;

  const session = (compte: string, method: Methode, chemin: string, payload?: object) =>
    app.inject({ method, url: `/api/univers/${u}/outils/swn/seance${chemin}`, headers: { cookie: cookies[compte]! }, ...(payload ? { payload } : {}) });
  /** A token of this tool on this universe; `contenu` opens the MCP door besides. */
  const jeton = (compte: string, niveau: 'lecture' | 'ecriture', outils: string[] = ['swn/seance'], contenu = false) =>
    creerJeton(app.db, id(compte), { nom: `Essai ${compte}`, dureeJours: 30, contenu, outils, acces: { tous: false, univers: [{ universId: u, niveau }] } }, app.horloge()).valeur;
  /** The token of Léa, taken while she was a GM: a tool token is given to a GM only, and what it opens follows her role. */
  const jetonDAncienMJ = (): string => {
    changerRole(app.db, mj.compteId, u, id('lea'), 'mj');
    const valeur = jeton('lea', 'lecture');
    changerRole(app.db, mj.compteId, u, id('lea'), 'joueur');
    return valeur;
  };
  const parJeton = (valeur: string, method: Methode, chemin: string, payload?: object) =>
    app.inject({ method, url: `/api/v1/univers/${u}/outils/swn/seance${chemin}`, headers: { authorization: `Bearer ${valeur}` }, ...(payload ? { payload } : {}) });
  /** Fills the equipment the profiles name. */
  const equiper = () => app.inject({ method: 'POST', url: `/api/univers/${u}/outils/swn/personnages/catalogue/application`, headers: { cookie: cookies.antor! },
    payload: { catalogue: 'swn/personnages', version: 'armes-1', equipement: EQUIPEMENT } });
  const montrerAuxJoueurs = () => poserVisibilite(app.db, mj, univers, 'swn/seance', { joueur: true });
  const eteindre = () => poserActivation(app.db, mj, univers, 'swn/seance', false);
  return { app, db: app.db, u, sys, mj, id, cle: cleDeUnivers(app.db, u)!, cookies, fiches, orak, session, jeton, jetonDAncienMJ, parJeton, equiper, montrerAuxJoueurs, eteindre };
}
