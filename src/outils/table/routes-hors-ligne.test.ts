// The doors of a session played without a network: the package, the lease, the upload and the freshness, on both doors.
//
// The routes are laid here by the test itself: whoever lays the others (`enregistrerTable`) lays these with the same call.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.ATTACHMENTS_DIR = mkdtempSync(join(tmpdir(), 'kanevas-hors-ligne-'));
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
const { MAX_CORPS_REMONTEE, enregistrerHorsLigne } = await import('./routes-hors-ligne.js');
const { HEROS_ESSAI, hasardSeme, reglesEssai } = await import('./seance/monde-noyau.js');
const { RANGEMENTS, schemaBail, schemaPaquet, schemaRemonteeReponse } = await import('./seance/paquet.js');
const { schemaFraicheur } = await import('../../services/table/baux.js');
type JetonRequete = import('../../services/jetons.js').JetonRequete;

const CLE = 'la-balise';

/** The app with the five routes on both doors, one open session in Antor's universe, Léa as a player. */
async function monter() {
  const regles = reglesEssai();
  let seconde = 0;
  const moteur = { regles: () => regles, apport: () => HEROS_ESSAI, hasard: hasardSeme(7), maintenant: () => new Date(Date.UTC(2030, 0, 9, 20, 0, seconde += 1)).toISOString() };
  const signaux: [number, string][] = [];
  const options = { moteur, signaler: (u: number, cle: string) => { signaux.push([u, cle]); } };
  const garde = (app: FastifyInstance, qui: (r: FastifyRequest) => { compteId: number }, ou: (r: FastifyRequest) => number) => (cle: string) =>
    async (request: FastifyRequest, reply: FastifyReply) => { if (!accessible(app.db, qui(request), ou(request), cle)) return reply.callNotFound(); };
  const jetonDe = (r: FastifyRequest) => r.jeton as JetonRequete;
  // The door of the screens, whose root the token door follows under `/api/v1`.
  const nue = porteSession(() => async () => undefined);
  const racines = { site: nue.racine, jeton: nue.racine.replace('/api/', '/api/v1/') };
  // The module without its own routes: they lay these five addresses with the engine of the server, and this test lays them with
  // an engine it holds (seeded chance, a clock it counts).
  const app = await monterApp({
    modules: [{ ...table, routes: undefined }], ouvertes: [registerBouchonRoutes],
    gardees: [registerOutilsRoutes, async (scope: FastifyInstance) => {
      enregistrerHorsLigne(scope, { ...nue, garde: garde(scope, nue.acteur, nue.universId) }, options);
    }],
    api: [async (scope: FastifyInstance) => {
      const [qui, ou] = [(r: FastifyRequest) => ({ compteId: jetonDe(r).compteId }), (r: FastifyRequest) => jetonDe(r).universId];
      enregistrerHorsLigne(scope, { racine: racines.jeton, garde: garde(scope, qui, ou), acteur: qui, universId: ou, jeton: true }, options);
    }],
  });
  const { db } = app;
  const [antor, lea] = ['antor', 'lea'].map((n) => assurerCompte(db, n).id) as [number, number];
  const u = creerUnivers(db, antor, { nom: 'Les confins' }).id;
  creerEtRattacherSysteme(db, antor, u, { nom: 'Système d’essai' });
  poserActivation(db, antor, { niveau: 'univers', id: u }, CLE_SOCLE_SEANCE, true);
  ajouterMembre(db, antor, u, 'lea', 'joueur');
  // The tool is shown to players: the guard lets them through, and the service is what hides these addresses.
  poserVisibilite(db, antor, { niveau: 'univers', id: u }, CLE_SOCLE_SEANCE, { mj: true, joueur: true });
  // Léa leads a universe of her own: her token carries the tool, and reaches this one as a player.
  const sien = creerUnivers(db, lea, { nom: 'Chez Léa' }).id;
  creerEtRattacherSysteme(db, lea, sien, { nom: 'Système de Léa' });
  poserActivation(db, lea, { niveau: 'univers', id: sien }, CLE_SOCLE_SEANCE, true);
  const le = '2030-01-09T19:00:00.000Z';
  db.prepare("INSERT INTO seance_seances (univers_id, cle, titre, ouverture, cree_le, modifie_le) VALUES (?, ?, 'La balise muette', 'membres', ?, ?)").run(u, CLE, le, le);
  jouer(db, moteur, { compteId: antor }, u, CLE, { geste: 'geste-0001', commandes: [{ sorte: 'table/socle:ouvrir', forme: 1, donnees: {} }] });

  const cookie = async (compte: string) => {
    const res = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: `compte=${compte}` });
    return { cookie: `kanevas_session=${res.cookies.find((c) => c.name === 'kanevas_session')!.value}` };
  };
  const jeton = (compteId: number, niveauTous: 'lecture' | 'ecriture', outils = [CLE_SOCLE_SEANCE]) => ({
    authorization: `Bearer ${creerJeton(db, compteId, { nom: niveauTous, dureeJours: 30, acces: { tous: true, niveauTous }, outils, contenu: true } as never, app.horloge()).valeur}`,
  });
  const appel = (racine: string, headers: Record<string, string>) => (method: 'GET' | 'POST' | 'PUT' | 'DELETE', chemin: string, corps?: unknown, cle = CLE) =>
    app.inject({ method, url: `${racine.replace(':id', String(u))}/seance/seances/${cle}${chemin}`, headers: { ...headers, ...(corps === undefined ? {} : { 'content-type': 'application/json' }) }, ...(corps === undefined ? {} : { payload: typeof corps === 'string' ? corps : JSON.stringify(corps) }) });
  return {
    app, db, u, signaux, site: appel(racines.site, await cookie('antor')), joueuse: appel(racines.site, await cookie('lea')),
    ecran: appel(racines.jeton, jeton(antor, 'ecriture')), lecture: appel(racines.jeton, jeton(antor, 'lecture')), sansOutil: appel(racines.jeton, jeton(antor, 'ecriture', [])), jetonJoueuse: appel(racines.jeton, jeton(lea, 'ecriture')),
  };
}
type Monde = Awaited<ReturnType<typeof monter>>;
/** Takes the session away with the token of the app. */
async function emporter(m: Monde, porte = m.ecran) {
  const paquet = schemaPaquet.parse((await porte('GET', '/paquet')).json());
  const demande = { empreinte: paquet.empreinte, appareil: 'Tablette de la table', modules: paquet.modules };
  return { paquet, demande, reponse: await porte('POST', '/bail', demande) };
}
const code = (r: { statusCode: number; json(): unknown }): [number, unknown] => [r.statusCode, (r.json() as { code?: string }).code];

test('descendre, emporter, remonter, rendre : le tour entier par la porte à jeton', async () => {
  const m = await monter();
  try {
    const { paquet, reponse } = await emporter(m);
    assert.equal(reponse.statusCode, 200, reponse.body);
    const bail = schemaBail.parse(reponse.json());
    assert.deepEqual([bail.bail, bail.dernier_n, bail.depuis_rang], ['b1', 0, paquet.journal.dernier_rang]);
    assert.deepEqual(schemaFraicheur.parse((await m.ecran('GET', '/fraicheur')).json()), { bail: 'b1', participants: [] });

    const entree = { v: 1, id: 'b1.1', le: '2030-01-09T21:00:00.000Z', sorte: 'essai/heros:vie', forme: 1, regles: 1, acteur: { compte: null, role: 'mj', pour: 'j.antor', porte: 'app' },
      donnees: { delta: -1 }, ecarts: [{ espace: 'entite:j.antor', chemin: '/vie', g: 'nombre', delta: -1, bornes: [0, { chemin: '/derive/vie_max' }] }], annulable: 'toujours' };
    const corps = { version_format: 1, bail: 'b1', empreinte_paquet: paquet.empreinte, depuis_n: 0, entrees: [{ n: 1, entree: JSON.stringify(entree), public: null }], fin: true };
    const r = await m.ecran('PUT', '/remontee', corps);
    assert.equal(r.statusCode, 200, r.body);
    const lue = schemaRemonteeReponse.parse(r.json());
    // The first filing: after the journal. Its word, written here, would read as the folder of the same name (`niveaux-tests.mjs`).
    assert.deepEqual([lue.rangees_en, lue.recues, lue.dernier_n], [RANGEMENTS[0], 1, 1]);
    assert.equal(schemaBail.parse((await m.ecran('DELETE', '/bail?bail=b1')).json()).statut, 'rendu', 'déjà rendu par la dernière tranche');
    assert.deepEqual(m.signaux, [[m.u, CLE], [m.u, CLE], [m.u, CLE]], 'une fois par écriture, jamais pour une lecture');
  } finally { await m.app.close(); }
});

test('les refus : 423 quand un appareil tient la séance, 409 quand le paquet ou la page a changé', async () => {
  const m = await monter();
  try {
    const paquet = schemaPaquet.parse((await m.site('GET', '/paquet')).json());
    const demande = { empreinte: paquet.empreinte, appareil: 'Tablette', modules: paquet.modules };
    assert.deepEqual(code(await m.ecran('POST', '/bail', { ...demande, empreinte: '0'.repeat(32) })), [409, 'paquet_perime']);
    assert.deepEqual(code(await m.ecran('POST', '/bail', { ...demande, modules: paquet.modules.map((x) => ({ ...x, regles: 9 })) })), [409, 'page_perimee']);
    assert.deepEqual(code(await m.ecran('POST', '/bail', { appareil: 'x' })), [400, 'demande_invalide']);
    assert.deepEqual(m.signaux, [], 'rien n’a changé');
    assert.equal((await m.ecran('POST', '/bail', demande)).statusCode, 200);
    const refuse = await m.site('POST', '/bail', demande);
    assert.deepEqual(code(refuse), [423, 'seance_emportee']);
    assert.deepEqual(Object.keys(refuse.json() as object).sort(), ['code', 'message'], 'le code seul : l’écran relit la séance');
    assert.deepEqual(code(await m.ecran('DELETE', '/bail?rompre=1')), [403, 'rompre_sur_le_site']);
    assert.equal(schemaBail.parse((await m.site('DELETE', '/bail?rompre=1')).json()).statut, 'rompu');
    m.db.prepare("UPDATE seance_seances SET statut = 'close'").run();
    assert.deepEqual(code((await emporter(m)).reponse), [409, 'seance_non_ouverte']);
  } finally { await m.app.close(); }
});

test('la remontée n’est refusée que si ce n’est pas du JSON', async () => {
  const m = await monter();
  try {
    await emporter(m);
    for (const porte of [m.ecran, m.site]) {
      assert.equal((await porte('PUT', '/remontee', '{"coupé')).statusCode, 400);
      for (const corps of [{ version_format: 9 }, ['x'], { entrees: 'rien' }]) {
        const r = await porte('PUT', '/remontee', corps);
        assert.equal(r.statusCode, 200, r.body);
        assert.equal(schemaRemonteeReponse.parse(r.json()).rangees_en, 'orphelin');
      }
    }
    const inconnue = await m.ecran('PUT', '/remontee', { entrees: [] }, 'jamais-vue');
    assert.deepEqual([inconnue.statusCode, (inconnue.json() as { rangees_en: string }).rangees_en], [200, 'orphelin'], 'une séance que le serveur ne connaît plus');
    // A slice of several MiB passes on the door of the screens too, whose usual limit is lower.
    const gros = { version_format: 1, bail: 'b1', empreinte_paquet: 'a'.repeat(32), depuis_n: 0, entrees: [{ n: 1, entree: 'x'.repeat(3 * 1024 * 1024), public: null }], fin: false };
    assert.equal((await m.site('PUT', '/remontee', gros)).statusCode, 200);
    assert.equal((await m.site('PUT', '/remontee', { ...gros, entrees: [{ n: 1, entree: 'x'.repeat(MAX_CORPS_REMONTEE), public: null }] })).statusCode, 413);
  } finally { await m.app.close(); }
});

test('un jeton de lecture descend et ne prend rien ; sans l’outil, ou pour une joueuse, les adresses n’existent pas', async () => {
  const m = await monter();
  try {
    const { reponse, demande } = await emporter(m, m.lecture);
    assert.deepEqual(code(reponse), [403, 'lecture_seule']);
    assert.equal((await m.lecture('GET', '/fraicheur')).statusCode, 200);
    const portes = [['GET', '/paquet'], ['GET', '/fraicheur'], ['POST', '/bail'], ['DELETE', '/bail'], ['PUT', '/remontee']] as const;
    for (const [methode, chemin] of portes) {
      const corps = methode === 'POST' || methode === 'PUT' ? demande : undefined;
      assert.equal((await m.sansOutil(methode, chemin, corps)).statusCode, 401, `${methode} ${chemin}`);
      for (const porte of [m.joueuse, m.jetonJoueuse]) assert.equal((await porte(methode, chemin, corps)).statusCode, 404, `${methode} ${chemin}`);
      if (methode !== 'PUT') assert.equal((await m.ecran(methode, chemin, corps, 'jamais-vue')).statusCode, 404, `${methode} ${chemin}`);
    }
    assert.equal(m.db.prepare('SELECT COUNT(*) AS n FROM seance_baux').get()!['n' as never], 0);
    poserActivation(m.db, (m.db.prepare("SELECT id FROM comptes WHERE username = 'antor'").get() as { id: number }).id, { niveau: 'univers', id: m.u }, CLE_SOCLE_SEANCE, false);
    assert.equal((await m.site('GET', '/paquet')).statusCode, 404, 'outil éteint');
  } finally { await m.app.close(); }
});
