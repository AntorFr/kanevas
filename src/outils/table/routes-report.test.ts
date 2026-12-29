// The two doors of the report, on both roots: who reaches them, what they answer, and what they refuse. What a report writes is
// tried in `services/table/report.test.ts`; the sheet here is a number an invented tool holds.
//
// The routes are laid here by the test itself: whoever lays the others (`enregistrerTable`) lays these with the same call.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = mkdtempSync(join(tmpdir(), 'kanevas-report-'));
delete process.env.DB_PATH;
const { monterApp } = await import('../../app-socle.js');
const { registerBouchonRoutes } = await import('../../routes/bouchon.js');
const { registerOutilsRoutes } = await import('../../routes/outils.js');
const { assurerCompte } = await import('../../services/comptes.js');
const { creerJeton } = await import('../../services/jetons.js');
const { ajouterMembre } = await import('../../services/membres.js');
const { accessible, poserActivation, poserVisibilite } = await import('../../services/outils.js');
const { creerEtRattacherSysteme } = await import('../../services/systemes.js');
const { jouer } = await import('../../services/table/jouer.js');
const { creerUnivers } = await import('../../services/univers.js');
const { CLE_SOCLE_SEANCE } = await import('./activation.js');
const { table } = await import('./index.js');
const { porteSession } = await import('./routes.js');
const { enregistrerReport } = await import('./routes-report.js');
const { CHOIX_CHAMP_REPORT } = await import('./seance/contrat.js');
const { HEROS_ESSAI, MODULES_ESSAI, hasardSeme, reglesEssai } = await import('./seance/monde-noyau.js');
const { schemaLotReponse } = await import('./seance/portes.js');
const { schemaReportLu } = await import('./seance/report.js');
const { decideurSocle } = await import('./seance/socle.js');
type ContributionSeance = import('../declaration.js').ContributionSeance;
type DeclarationModule = import('../declaration.js').DeclarationModule;
type JetonRequete = import('../../services/jetons.js').JetonRequete;
type ReportEcrire = import('./seance/report.js').ReportEcrire;

const CLE = 'la-balise';
const CLE_REGLES = 'essai/regles';

/** The sheet of the hero: its life, and what the session was worth at the last report. */
const fiche = { vie: 10, repere: 10 };
const seance = {
  modules: () => [MODULES_ESSAI.heros], mesures: [], genresElement: [],
  genresParticipant: [{ genre: 'essai/heros', module: 'essai/heros', libelle: 'Héros' }],
  lies: () => [], amorcer: () => ({ vie: 10 }), reserve: () => [], descendre: () => ({}), contexte: (part) => part,
  proposerReport: (_db, _acteur, _u, { cle, etat }) => {
    const { vie } = etat as { vie: number };
    return cle !== 'j.antor' || vie === fiche.repere ? [] : [{ sorte: 'champ', chemin: '/vie', libelle: 'Vie', repere: { seance: fiche.repere, fiche: fiche.repere }, seance: vie, fiche: fiche.vie, proposition: 'ecrire' }];
  },
  reporter: (_db, _acteur, _u, { etat }) => {
    fiche.vie = fiche.repere = (etat as { vie: number }).vie;
    return { ecarts: [], durables: [] };
  },
} as unknown as ContributionSeance;
const regles: DeclarationModule = {
  nom: 'essai', libelle: 'Jeu inventé', reglagesCommuns: {},
  outils: [{
    cle: CLE_REGLES, libelle: 'Règles inventées', description: 'd', type: 'aide', portee: 'tous', dependances: [], usages: [], reglages: {},
    visibiliteParDefaut: { mj: true, joueur: false }, ecran: { libelle: 'Règles inventées', icone: 'Map', phrase: 'Une phrase', groupe: 'systeme' }, seance,
  }],
};

/** The app with both routes on both doors; one open session in Antor's universe, where Léa is a player. */
async function monter() {
  const essai = reglesEssai();
  const socle: typeof essai.socle = { ...essai.socle, decider: (l, c, h) => (/^table\/socle:(reporter|clore|rouvrir)$/.test(c.sorte) ? decideurSocle.decider(l, c, h) : essai.socle!.decider(l, c, h)) };
  const lues = { ...essai, socle };
  const moteur = { regles: () => lues, apport: () => HEROS_ESSAI, hasard: hasardSeme(7) };
  const signaux: [number, string][] = [];
  const options = { moteur, signaler: (u: number, cle: string) => { signaux.push([u, cle]); } };
  const garde = (app: FastifyInstance, qui: (r: FastifyRequest) => { compteId: number }, ou: (r: FastifyRequest) => number) => (cle: string) =>
    async (request: FastifyRequest, reply: FastifyReply) => { if (!accessible(app.db, qui(request), ou(request), cle)) return reply.callNotFound(); };
  const jetonDe = (r: FastifyRequest) => r.jeton as JetonRequete;
  const nue = porteSession(() => async () => undefined);
  const racines = { site: nue.racine, jeton: nue.racine.replace('/api/', '/api/v1/') };
  const app = await monterApp({
    // The module without its own routes: they may already lay these two, with the engine of the server.
    modules: [{ ...table, routes: undefined }, regles], ouvertes: [registerBouchonRoutes],
    gardees: [registerOutilsRoutes, async (scope: FastifyInstance) => {
      enregistrerReport(scope, { ...nue, garde: garde(scope, nue.acteur, nue.universId) }, options);
    }],
    api: [async (scope: FastifyInstance) => {
      const [qui, ou] = [(r: FastifyRequest) => ({ compteId: jetonDe(r).compteId }), (r: FastifyRequest) => jetonDe(r).universId];
      enregistrerReport(scope, { racine: racines.jeton, garde: garde(scope, qui, ou), acteur: qui, universId: ou, jeton: true }, options);
    }],
  });
  const { db } = app;
  const [antor, lea] = ['antor', 'lea'].map((n) => assurerCompte(db, n).id) as [number, number];
  const u = creerUnivers(db, antor, { nom: 'Les confins' }).id;
  creerEtRattacherSysteme(db, antor, u, { nom: 'Système d’essai' });
  for (const cle of [CLE_SOCLE_SEANCE, CLE_REGLES]) poserActivation(db, antor, { niveau: 'univers', id: u }, cle, true);
  ajouterMembre(db, antor, u, 'lea', 'joueur');
  // The tool is shown to players: the guard lets them through, and the service is what hides these addresses.
  poserVisibilite(db, antor, { niveau: 'univers', id: u }, CLE_SOCLE_SEANCE, { mj: true, joueur: true });
  const le = '2030-01-09T19:00:00.000Z';
  db.prepare("INSERT INTO seance_seances (univers_id, cle, titre, ouverture, cree_le, modifie_le) VALUES (?, ?, 'La balise muette', 'membres', ?, ?)").run(u, CLE, le, le);
  let n = 0;
  const geste = (): string => `geste-${String(n += 1).padStart(4, '0')}`;
  const seul = (sorte: string, donnees: object = {}, espace?: string) =>
    jouer(db, moteur, { compteId: antor }, u, CLE, { geste: geste(), commandes: [{ sorte, forme: 1, donnees, ...(espace === undefined ? {} : { espace }) }] });
  seul('table/socle:ouvrir');

  const cookie = async (compte: string) => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((c) => c.name === 'kanevas_session')!.value}` };
  };
  const jeton = (niveauTous: 'lecture' | 'ecriture') => ({
    authorization: `Bearer ${creerJeton(db, antor, { nom: niveauTous, dureeJours: 30, acces: { tous: true, niveauTous }, outils: [CLE_SOCLE_SEANCE] } as never, app.horloge()).valeur}`,
  });
  const appel = (racine: string, headers: Record<string, string>, suffixe = '') => (method: 'GET' | 'PUT', corps?: object, cle = CLE) =>
    app.inject({ method, url: `${racine.replace(':id', String(u))}/seance/seances/${cle}/report${suffixe}`, headers, ...(corps === undefined ? {} : { payload: corps }) });
  const antorIci = await cookie('antor');
  return {
    app, db, u, signaux, geste,
    clore: () => seul('table/socle:clore'), rouvrir: () => seul('table/socle:rouvrir'),
    perdre: (delta: number) => seul('essai/heros:vie', { delta: -delta }, 'entite:j.antor'),
    emporter: () => db.prepare(`INSERT INTO seance_baux (seance_id, plume, appareil, empreinte_paquet, modules, versions, depuis_rang, pris_le)
      SELECT id, 'b1', 'Tablette', ?, '[]', '{}', 0, '2031-01-01T00:00:00.000Z' FROM seance_seances WHERE cle = ?`).run('0'.repeat(32), CLE),
    site: appel(racines.site, antorIci), enJoueur: appel(racines.site, antorIci, '?mode=joueur'), joueuse: appel(racines.site, await cookie('lea')),
    jeton: appel(racines.jeton, jeton('ecriture')), lecture: appel(racines.jeton, jeton('lecture')),
  };
}
type Monde = Awaited<ReturnType<typeof monter>>;
const code = (r: { statusCode: number; json(): unknown }): [number, unknown] => [r.statusCode, (r.json() as { code?: string }).code];
/** The choice of the session's value for the one line of the report, on what is read now. */
async function corps(m: Monde, plus: Partial<ReportEcrire> = {}): Promise<ReportEcrire> {
  const lu = schemaReportLu.parse((await m.site('GET')).json());
  // The choice is taken by its rank: its word, written here, would read as the folder of the same name (`niveaux-tests.mjs`).
  return { geste: m.geste(), participant: 'j.antor', empreinte: lu.participants[0]!.empreinte, choix: [{ v: 1, sorte: 'champ', chemin: '/vie', choix: CHOIX_CHAMP_REPORT[0] }], ...plus };
}

let m: Monde;
before(async () => { m = await monter(); });
after(async () => { await m.app.close(); });

test('par un jeton, une séance ouverte se lit et ne s’écrit pas : rien n’est écrit ni signalé', async () => {
  m.perdre(1);
  m.signaux.length = 0;
  const avant = fiche.vie;
  assert.equal(schemaReportLu.parse((await m.jeton('GET')).json()).participants[0]!.lignes.length, 1);
  assert.deepEqual(code(await m.jeton('PUT', await corps(m))), [409, 'seance_non_close']);
  assert.deepEqual([fiche.vie, m.signaux], [avant, []]);
});

test('par le site, et par un jeton une fois close : lire, écrire, puis plus rien à reporter ; une écriture se signale, une lecture jamais', async () => {
  for (const porte of [m.site, m.jeton]) {
    m.perdre(2);
    if (porte === m.jeton) m.clore();
    m.signaux.length = 0;
    const lu = await porte('GET');
    assert.equal(lu.statusCode, 200, lu.body);
    const { participants, emportee, statut } = schemaReportLu.parse(lu.json());
    assert.deepEqual([statut, emportee, participants.map((p) => [p.cle, p.nom, p.lignes.length])], [porte === m.jeton ? 'close' : 'ouverte', null, [['j.antor', 'Antor', 1], ['j.lise', 'Lise', 0]]]);
    assert.deepEqual(m.signaux, []);
    const envoi = await corps(m);
    const r = await porte('PUT', envoi);
    assert.equal(r.statusCode, 200, r.body);
    const { entrees } = schemaLotReponse.parse(r.json());
    assert.deepEqual([entrees[0]!.entree.sorte, entrees[0]!.entree.acteur.porte], ['table/socle:reporter', porte === m.jeton ? 'jeton' : 'ecran']);
    assert.equal(fiche.vie, participants[0]!.lignes[0]!.sorte === 'champ' ? participants[0]!.lignes[0]!.seance : null);
    assert.deepEqual(m.signaux, [[m.u, CLE]]);
    assert.deepEqual(schemaReportLu.parse((await porte('GET')).json()).participants.map((p) => p.lignes), [[], []]);
    // The same gesture again: the same answer, and nothing more in the journal.
    assert.deepEqual((await porte('PUT', envoi)).json(), r.json());
  }
  m.rouvrir();
});

test('les refus : une fiche qui a bougé, un corps faux, un inconnu, une séance emportée', async () => {
  m.perdre(1);
  const envoi = await corps(m);
  m.perdre(1);
  assert.deepEqual(code(await m.site('PUT', envoi)), [409, 'report_perime']);
  assert.equal((await m.site('PUT', { ...envoi, choix: [] })).statusCode, 400);
  assert.equal((await m.site('PUT', { ...envoi, choix: [{ ...envoi.choix[0], v: 2 }] })).statusCode, 400);
  const inconnu = await m.site('PUT', await corps(m, { participant: 'j.personne' }));
  assert.deepEqual([...code(inconnu), (inconnu.json() as { champ?: string }).champ], [400, 'participant_inconnu', 'participant']);
  const pret = await corps(m);
  const avant = fiche.vie;
  m.emporter();
  assert.deepEqual(code(await m.site('PUT', pret)), [423, 'seance_emportee']);
  assert.deepEqual(schemaReportLu.parse((await m.site('GET')).json()), { statut: 'ouverte', emportee: 'Tablette', participants: [] });
  assert.equal(fiche.vie, avant);
  m.db.prepare('DELETE FROM seance_baux').run();
});

test('pour qui ne mène pas, l’adresse n’existe pas ; un jeton de lecture lit et n’écrit rien', async () => {
  const envoi = await corps(m);
  for (const porte of [m.joueuse, m.enJoueur]) for (const r of [await porte('GET'), await porte('PUT', envoi)]) assert.equal(r.statusCode, 404);
  assert.equal((await m.site('GET', undefined, 'jamais-vue')).statusCode, 404);
  assert.equal((await m.site('PUT', envoi, 'jamais-vue')).statusCode, 404);
  assert.equal((await m.lecture('GET')).statusCode, 200);
  assert.deepEqual(code(await m.lecture('PUT', envoi)), [403, 'lecture_seule']);
});
