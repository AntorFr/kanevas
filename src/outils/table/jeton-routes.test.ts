// Tests of the token door of the session (session model § 7.8, § 10.1, AD-seance-1): what a token may do according to its level and
// its tools, what a player's token receives, the batches of the import. That each route does the same on both doors is in `routes.test.ts`.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { CLE_REGLES, SEANCE, mondeTable } = await import('./monde-table.js');
const { poserActivation, poserVisibilite } = await import('../../services/outils.js');
const portes = await import('./seance/portes.js');
type Monde = Awaited<ReturnType<typeof mondeTable>>;
const { ROUTES_SEANCE } = portes;

const S = `/seances/${SEANCE}`;
const PAS_ENCORE = ['PUT /artefacts/:cle', 'GET /artefacts/:cle/fichiers/*', 'GET /seances/:cle/vue/artefacts/:artefact/*'];
const code = (r: { json(): unknown }) => (r.json() as { code?: string }).code;

let w: Monde;
before(async () => { w = await mondeTable(); await w.ouvrir(); await w.jouer({ sorte: 'table/fil:lancer', donnees: { scene: 'quai', mise_en_place: 'tout' } }); });
after(() => w.app.close());

/** The routes of the screens alone: to be told at once, and to play. */
const ECRANS = ['GET /seances/:cle/flux', 'POST /seances/:cle/commandes'];

/** Every route the token door lays, with an address that answers the GM. */
const adresses = () => ROUTES_SEANCE.filter((r) => ![...PAS_ENCORE, ...ECRANS].includes(`${r.methode} ${r.chemin}`)).map((r) => [r.methode, r.chemin
  .replace(':cle', r.chemin.startsWith('/artefacts') ? 'tableau-de-course' : SEANCE).replace(':fiche', encodeURIComponent(w.balise.cle))
  .replace(':participant', 'pj.ilse-varn').replace(':element', 'ronde').replace(':journal', '1').replace(':jeton', 'x')] as const);

test('un jeton de lecture lit tout ce que lit le MJ, et est refusé sur chaque écriture ; rien ne bouge', async () => {
  const lecture = w.jeton('antor', 'lecture');
  await lecture('GET', '/seances'); // The first use of a token stamps the token.
  const avant = w.db.prepare('SELECT total_changes()').pluck().get();
  let ecritures = 0;
  for (const [methode, chemin] of adresses()) {
    const r = await lecture(methode, chemin, methode === 'GET' ? undefined : {});
    if (methode !== 'GET') { ecritures += 1; assert.deepEqual([r.statusCode, code(r)], [403, 'lecture_seule'], `${methode} ${chemin}`); }
    else if (!/journaux\/1|medias/.test(chemin)) assert.deepEqual([r.statusCode, r.body], [200, (await w.portes.session('GET', chemin)).body], chemin);
  }
  assert.ok(ecritures >= 12);
  assert.equal(w.db.prepare('SELECT total_changes()').pluck().get(), avant);
});

test('un jeton d’écriture prépare et ne joue pas : l’adresse des commandes n’existe pas pour lui, et rien n’est joué', async () => {
  const appel = w.portes.jeton;
  const etat = () => JSON.stringify(['seance_entrees', 'seance_etats', 'seance_seances'].map((t) => w.db.prepare(`SELECT * FROM ${t}`).all()));
  const avant = etat();
  const inconnue = (await appel('POST', '/adresse-que-personne-ne-pose', {})).body;
  const lot = w.lot({ sorte: 'table/fil:noter', donnees: { texte: 'Jouée par un script.' } });
  for (const [niveau, corps] of [['ecriture', lot], ['ecriture', {}], ['lecture', lot]] as const) {
    const r = await w.jeton('antor', niveau)('POST', `${S}/commandes`, corps);
    assert.deepEqual([r.statusCode, r.body], [404, inconnue], niveau);
  }
  assert.equal(etat(), avant);
  // The same batch from the screen of the same GM is played.
  assert.equal((await w.portes.session('POST', `${S}/commandes`, lot)).statusCode, 200);
  // What it may do: prepare, on the very session that is open.
  const titre = { titre: 'La balise muette, suite', version_lue: (JSON.parse((await appel('GET', S)).body) as { version: number }).version };
  assert.equal((await appel('PUT', S, titre)).statusCode, 200);
});

test('sans jeton ou avec un jeton sans l’outil : 401 ; sur un autre univers : introuvable ; à chaque adresse', async () => {
  for (const [methode, chemin] of adresses()) {
    const url = `/api/v1/univers/${w.u}/outils/table/seance${chemin}`;
    for (const headers of [{}, { authorization: 'Bearer kvs_faux' }, { authorization: `Bearer ${w.valeurJeton('antor', 'ecriture', [])}` }]) {
      const r = await w.app.inject({ method: methode, url, headers });
      assert.deepEqual([r.statusCode, code(r)], [401, 'jeton_invalide'], `${methode} ${chemin}`);
    }
    const ailleurs = await w.app.inject({ method: methode, url: url.replace(`/univers/${w.u}/`, `/univers/${w.ailleurs}/`), headers: { authorization: `Bearer ${w.valeurJeton('antor', 'ecriture')}` } });
    assert.equal(ailleurs.statusCode, 404, `${methode} ${chemin}`);
  }
});

test('le jeton d’un joueur reçoit ce que l’écran du joueur reçoit, au même octet, et rien de la préparation', async () => {
  // Only a GM gives a tool to a token: a player holds one from the time they led. The role is read again at each request.
  const role = (r: 'mj' | 'joueur') => w.db.prepare('UPDATE membres SET role = ? WHERE compte_id = ? AND univers_id = ?').run(r, w.comptes.lea, w.u);
  role('mj');
  const lea = w.jeton('lea', 'ecriture');
  role('joueur');
  w.ouvrirAux('membres');
  const inconnue = (await lea('GET', '/adresse-que-personne-ne-pose')).body;
  const visible = (joueur: boolean) => poserVisibilite(w.db, w.comptes.antor, { niveau: 'univers', id: w.u }, 'table/seance', { mj: true, joueur });
  visible(false);
  for (const chemin of [S, '/seances', `${S}/vue`]) assert.deepEqual([(await lea('GET', chemin)).statusCode, (await lea('GET', chemin)).body], [404, inconnue], chemin);
  visible(true);
  const ouvertes = ['/seances', S, `${S}/jeu`, `${S}/journal`, `${S}/vue`];
  for (const chemin of ouvertes) {
    const r = await lea('GET', chemin);
    assert.deepEqual([r.statusCode, r.body], [200, (await w.session('lea')('GET', chemin)).body], chemin);
  }
  for (const [methode, chemin] of adresses()) {
    if (methode === 'GET' && ouvertes.includes(chemin)) continue;
    const r = await lea(methode, chemin, methode === 'GET' ? undefined : {});
    assert.deepEqual([r.statusCode, r.body], [404, inconnue], `${methode} ${chemin}`);
  }
});

test('l’outil éteint ferme la porte du jeton à la requête suivante, sans dire pourquoi', async () => {
  // A world of its own: a tool that an open session plays with is not turned off.
  const m = await mondeTable();
  await m.preparer();
  const appel = m.portes.jeton;
  assert.equal((await appel('GET', S)).statusCode, 200);
  // The tool that brings rules needs the session: it is turned off first.
  for (const cle of [CLE_REGLES, 'table/seance']) poserActivation(m.db, m.comptes.antor, { niveau: 'univers', id: m.u }, cle, false);
  const inconnue = (await appel('GET', '/adresse-que-personne-ne-pose')).body;
  for (const [methode, chemin] of adresses()) {
    const r = await appel(methode, chemin, methode === 'GET' ? undefined : {});
    assert.deepEqual([r.statusCode, r.body], [404, inconnue], `${methode} ${chemin}`);
  }
  await m.app.close();
});

describe('le lot de l’import', () => {
  const ouvrirLot = async (outil: string): Promise<number> => {
    const r = await w.app.inject({ method: 'POST', url: `/api/v1/univers/${w.u}/lots?outil=${encodeURIComponent(outil)}`, headers: { authorization: `Bearer ${w.valeurJeton('antor', 'ecriture')}` } });
    assert.ok([200, 201].includes(r.statusCode), r.body);
    return (r.json() as { lotId: number }).lotId;
  };
  const son = (cle: string) => ({ cle, genre: 'son', forme: 1, donnees: { son: 'alarme', favori: false } });

  test('les éléments d’un scénario et d’une séance s’y comptent ; clos, il refuse et rien n’est écrit', async () => {
    const lot = await ouvrirLot('table/seance');
    const scenario = `/scenarios/${encodeURIComponent(w.balise.cle)}/elements?lot=${lot}`;
    for (const [chemin, elements] of [[scenario, [son('un'), son('deux')]], [scenario, [son('un')]], [`${S}/elements?lot=${lot}`, [son('trois')]]] as const) {
      assert.equal((await w.portes.jeton('PUT', chemin, { elements })).statusCode, 200);
    }
    const url = `/api/v1/univers/${w.u}/lots/${lot}`;
    const headers = { authorization: `Bearer ${w.valeurJeton('antor', 'ecriture')}` };
    const lu = (await w.app.inject({ method: 'GET', url, headers })).json() as { compteurs: Record<string, unknown> };
    assert.deepEqual(lu.compteurs, { elements: { creees: 3, mises_a_jour: 0, inchangees: 1, refusees: 0 } });
    assert.equal((await w.app.inject({ method: 'POST', url: `${url}/clore`, headers })).statusCode, 200);
    const apres = await w.portes.jeton('PUT', scenario, { elements: [son('quatre')] });
    assert.deepEqual([apres.statusCode, code(apres)], [409, 'lot_clos']);
    assert.ok(!(await w.portes.jeton('GET', scenario.split('?')[0]!)).body.includes('"quatre"'));
  });

  test('un lot inconnu ou mal écrit est refusé, sans rien écrire', async () => {
    for (const lot of ['999999', 'abc', '-1']) {
      const r = await w.portes.jeton('PUT', `${S}/elements?lot=${lot}`, { elements: [son('jamais')] });
      assert.ok(r.statusCode >= 400 && r.statusCode < 500, `${lot}: ${r.statusCode}`);
    }
    assert.ok(!(await w.portes.jeton('GET', `${S}/elements`)).body.includes('"jamais"'));
  });
});

test('un corps au-delà du plafond des éléments est refusé en clair', async () => {
  const r = await w.portes.jeton('PUT', `${S}/elements`, { elements: [], bourrage: 'x'.repeat(8 * 1024 * 1024) });
  assert.deepEqual([r.statusCode, code(r)], [413, 'envoi_trop_gros']);
});
