// The guard of the screen's write routes (B-gestes-ecran-2, AD-gestes-ecran-1, `docs/systemes/api/gestes-ecran.md`). The
// whole application is its subject: its routes are those Fastify registers, its tools those the MCP door lists. The faults
// are proven here on a trial census, then the guard plays on the census itself; the logic is `scripts/gestes-api.mjs`.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance, RouteOptions } from 'fastify';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
const { PARTIES } = await import('../app.js');
const { monterApp } = await import('../app-socle.js');
const { TOUS_LES_MODULES } = await import('../outils/modules.js');
const { cleDeUnivers } = await import('../services/cles.js');
const { trouverCompte } = await import('../services/comptes.js');
const { ajouterMJSysteme } = await import('../services/instance.js');
const { creerJeton, creerJetonAdministrateurDeValeur } = await import('../services/jetons.js');
const { poserActivation } = await import('../services/outils.js');
const { creerEtRattacherSysteme } = await import('../services/systemes.js');
const { creerUnivers } = await import('../services/univers.js');
// @ts-expect-error: a build script in plain JavaScript, without types.
const gestes = await import('../../scripts/gestes-api.mjs');

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const ESSAI = 'POST /api/essai-gestes';

/** The gaps of the census (AD-gestes-ecran-2): the list only shrinks. A new route takes a door or an exception. */
const MANQUES_CONNUS: string[] = [
  'POST /api/univers',
  'PATCH /api/univers/:id',
  'DELETE /api/univers/:id',
  'POST /api/univers/:id/membres',
  'PATCH /api/univers/:id/membres/:compteId',
  'DELETE /api/univers/:id/membres/:compteId',
  'POST /api/instance/univers/:id/membres',
  'PATCH /api/instance/univers/:id/membres/:compteId',
  'DELETE /api/instance/univers/:id/membres/:compteId',
  'PUT /api/instance/reglages',
  'POST /api/univers/:id/fiches',
  'PATCH /api/univers/:id/fiches/:fid',
  'PUT /api/univers/:id/fiches/:fid/ordre',
  'PATCH /api/univers/:id/fiches/:fid/sections/:sid',
  'DELETE /api/univers/:id/fiches/:fid/sections/:sid',
  'POST /api/univers/:id/fiches/:fid/sections/:sid/recalcul',
  'POST /api/univers/:id/fiches/:fid/sections/:sid/recalcul/proposition',
  'POST /api/univers/:id/fiches/:fid/taches',
  'PUT /api/taches/:tid',
  'POST /api/univers/:id/comptes-rendus',
  'POST /api/univers/:id/fichiers',
  'PATCH /api/univers/:id/fichiers/:fid',
  'POST /api/univers/:id/fiches/:fid/sections/:sid/fichiers',
  'DELETE /api/univers/:id/fiches/:fid/sections/:sid/fichiers/:fichierId',
  'PUT /api/univers/:id/fiches/:fid/illustration',
  'POST /api/univers/:id/cartes',
  'PATCH /api/univers/:id/cartes/:cid',
  'PUT /api/univers/:id/cartes/:cid/fond',
  'PUT /api/univers/:id/cartes/:cid/fiche',
  'DELETE /api/univers/:id/cartes/:cid/fiche',
  'PUT /api/univers/:id/cartes/:cid/texte',
  'POST /api/univers/:id/cartes/:cid/elements',
  'PATCH /api/univers/:id/cartes/:cid/elements/:eid',
  'DELETE /api/univers/:id/cartes/:cid/elements/:eid',
  'POST /api/systemes',
  'PUT /api/univers/:id/systeme',
  'POST /api/univers/:id/systeme-nouveau',
  'PUT /api/univers/:id/types/:type',
  'PUT /api/systemes/:sid/types/:type',
  'POST /api/instance/systemes/:sid/membres',
  'DELETE /api/instance/systemes/:sid/membres/:compteId',
  'POST /api/systemes/:sys/fiches',
  'PATCH /api/systemes/:sys/fiches/:fid',
  'POST /api/systemes/:sys/fiches/:fid/sections/:sid/recalcul',
  'POST /api/systemes/:sys/fiches/:fid/sections/:sid/recalcul/proposition',
  'POST /api/systemes/:sys/fiches/:fid/sections/:sid/relations',
  'DELETE /api/systemes/:sys/fiches/relations/:rid',
  'PUT /api/univers/:id/outils/:module/:outil/catalogue/:nature/:cle/masque',
  'PUT /api/univers/:id/outils/:module/:outil/catalogue/:nature/:cle/retrait',
  'POST /api/systemes/:id/outils/:module/:outil/catalogue/application',
  'PUT /api/univers/:id/outils/:module/reglages',
  'PUT /api/univers/:id/outils/:module/:outil/activation',
  'PUT /api/univers/:id/outils/:module/:outil/visibilite',
  'PUT /api/univers/:id/outils/:module/:outil/reglages',
  'PUT /api/systemes/:id/outils/:module/reglages',
  'PUT /api/systemes/:id/outils/:module/:outil/activation',
  'PUT /api/systemes/:id/outils/:module/:outil/visibilite',
  'PUT /api/systemes/:id/outils/:module/:outil/reglages',
  'POST /api/univers/:id/outils/:module/:outil/cartes',
  'PATCH /api/univers/:id/outils/:module/:outil/cartes/:cid',
  'POST /api/systemes/:id/responsable',
  'POST /api/compte/jetons',
  'PATCH /api/compte/jetons/:jid',
  'DELETE /api/compte/jetons/:jid',
  'PATCH /api/instance/jetons/:jid',
  'DELETE /api/instance/jetons/:jid',
  'POST /api/univers/:id/historique/:hid/restaurer',
  'POST /api/univers/:id/assistant/messages',
  'POST /api/univers/:id/propositions/:pid/appliquer',
  'POST /api/univers/:id/propositions/:pid/abandonner',
  'POST /api/instance/assistant/jeton/connexion',
  'POST /api/instance/assistant/jeton/code',
  'DELETE /api/instance/assistant/jeton/connexion',
  'POST /api/instance/image/codex/connexion',
  'DELETE /api/instance/image/codex/connexion',
  'DELETE /api/instance/image/codex',
  'PATCH /api/sons/:cle',
  'PUT /api/sons/:cle/fichier',
  'POST /api/univers/:id/outils/swn/galaxie/galaxies',
  'PATCH /api/univers/:id/outils/swn/galaxie/galaxies/:gid',
  'PUT /api/univers/:id/outils/swn/galaxie/galaxies/:gid/graine',
  'DELETE /api/univers/:id/outils/swn/galaxie/galaxies/:gid',
  'POST /api/univers/:id/outils/swn/galaxie/galaxies/:gid/systemes',
  'PATCH /api/univers/:id/outils/swn/galaxie/galaxies/:gid/systemes/:cle',
  'DELETE /api/univers/:id/outils/swn/galaxie/galaxies/:gid/systemes/:cle',
  'POST /api/univers/:id/outils/swn/galaxie/galaxies/:gid/routes',
  'PATCH /api/univers/:id/outils/swn/galaxie/galaxies/:gid/routes/:rid',
  'DELETE /api/univers/:id/outils/swn/galaxie/galaxies/:gid/routes/:rid',
  'PATCH /api/univers/:id/outils/swn/galaxie/galaxies/:gid/zones/:cle',
  'DELETE /api/univers/:id/outils/swn/galaxie/galaxies/:gid/zones/:cle',
  'POST /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/astres/:cle/illustrer-fiche',
  'PUT /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/zones/:cle/fiche',
  'DELETE /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/zones/:cle/fiche',
  'PUT /api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r/transition',
  'PUT /api/univers/:id/outils/swn/galaxie/galaxies/:gid/reglages',
  'PUT /api/univers/:id/outils/swn/galaxie/galaxies/:gid/aspects/:type',
  'POST /api/univers/:id/outils/swn/galaxie/galaxies/:gid/document',
  'POST /api/univers/:id/outils/swn/vaisseaux/fiches-regles',
  'POST /api/univers/:id/outils/swn/vaisseaux/conceptions',
  'PUT /api/univers/:id/outils/swn/vaisseaux/conceptions/:fid',
];

const routes = new Set<string>();
const routesJeton = new Set<string>();
const outils = new Set<string>();
let app: FastifyInstance;

function noter(route: RouteOptions) {
  for (const methode of [route.method].flat()) {
    if (gestes.ecritureDEcran(methode, route.url)) routes.add(gestes.ecritureDe(methode, route.url));
    if (gestes.porteDApi(methode, route.url)) routesJeton.add(gestes.ecritureDe(methode, route.url));
  }
}

/** The tools of the MCP door for an admin who is GM of a universe and of its system, every tool enabled. */
async function listerOutils() {
  await app.listen({ port: 0, host: '127.0.0.1' });
  const base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  await app.inject({
    method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: 'compte=admin',
  });
  const admin = trouverCompte(app.db, 'admin')!.id;
  const univers = creerUnivers(app.db, admin, { nom: 'Gestes' });
  const systeme = creerEtRattacherSysteme(app.db, admin, univers.id, { nom: 'Système des gestes' });
  ajouterMJSysteme(app.db, { compteId: admin, admin: true }, systeme.id, 'admin');
  // A tool may require another one: each pass enables those whose requirement is already on.
  let restants = TOUS_LES_MODULES.flatMap((m) => m.outils).map((o) => o.cle);
  while (restants.length > 0) {
    const refuses = restants.filter((cle) => {
      try {
        poserActivation(app.db, admin, { niveau: 'univers', id: univers.id }, cle, true);
        return false;
      } catch {
        return true;
      }
    });
    assert.ok(refuses.length < restants.length, `tools that cannot be enabled: ${refuses.join(', ')}`);
    restants = refuses;
  }
  // Two tokens, since no token carries both: the level `administrateur`, and a row on the system.
  const administrateur = 'kvs_essai_gestes_administrateur';
  creerJetonAdministrateurDeValeur(app.db, admin, { nom: 'Administrateur', dureeJours: 30, valeur: administrateur });
  const ecrivain = creerJeton(app.db, admin, {
    nom: 'Système', dureeJours: 30, acces: { tous: true, niveauTous: 'ecriture' }, systemes: [{ id: systeme.id, niveau: 'ecriture' }],
  }, app.horloge()).valeur;
  for (const chemin of ['/mcp', `/mcp/${cleDeUnivers(app.db, univers.id)}`]) {
    for (const jeton of [administrateur, ecrivain]) {
      const client = new Client({ name: 'gestes', version: '1' });
      await client.connect(new StreamableHTTPClientTransport(new URL(base + chemin), { requestInit: { headers: { authorization: `Bearer ${jeton}` } } }));
      for (const outil of (await client.listTools()).tools) outils.add(outil.name);
      await client.close();
    }
  }
}

before(async () => {
  app = await monterApp({
    ...PARTIES,
    api: [(scope, racine) => {
      scope.addHook('onRoute', noter);
      racine.addHook('onRoute', noter);
    }, ...PARTIES.api],
    gardees: [...PARTIES.gardees, (scope: FastifyInstance) => { scope.post('/api/essai-gestes', async () => ({})); }],
  });
  await listerOutils();
});
after(() => app.close());

/** The identifiers the documentation writes, the census left out: a line must not vouch for itself. */
const identifiants = new Set<string>(
  (readdirSync(`${RACINE}docs`, { recursive: true }) as string[])
    .filter((f) => f.endsWith('.md') && !f.startsWith('guides/gestes-api/'))
    .flatMap((f) => gestes.identifiantsDe(readFileSync(`${RACINE}docs/${f}`, 'utf8'))),
);

const ligne = (route: string, verdict: string, detail: string, geste = 'try the guard') =>
  `| \`${route}\` | ${geste} | ${verdict} | ${detail} |`;

/** The faults of a census that covers every other route, with the given lines for the rest. */
function fautes(lignes: string[], manques: string[] = []): string[] {
  const autres = [...routes].filter((r) => r !== ESSAI).map((r) => ligne(r, 'exception', 'stub: trial census'));
  const lot = ['| Route | Gesture | Verdict | Door or reason |', '|---|---|---|---|', ...autres, ...lignes].join('\n');
  return gestes.controler(gestes.lignesRecensement(lot), {
    routes, routesJeton, outils, manques, identifiants, pageExiste: (p: string) => existsSync(RACINE + p),
  });
}

/** The single fault expected, naming the route. */
function uneFaute(obtenues: string[], motif: RegExp, route = ESSAI) {
  assert.equal(obtenues.length, 1, obtenues.join('\n'));
  assert.ok(obtenues[0].startsWith(`${route}: `), obtenues[0]);
  assert.match(obtenues[0], motif);
}

describe('the guard of the screen gestures', () => {
  test('it sees the routes of every scope, the token doors and the tools of the MCP door', () => {
    for (const r of [ESSAI, 'POST /api/auth/logout', 'POST /connexion-bouchon', 'POST /api/univers/:id/membres']) assert.ok(routes.has(r), r);
    assert.ok(routesJeton.has('DELETE /api/v1/univers/:id/fiches/:cle'));
    assert.deepEqual([...routes, ...routesJeton].filter((r) => r.includes('(') || /^(GET|HEAD|OPTIONS) /.test(r)), []);
    assert.deepEqual([...routes].filter((r) => / \/(api\/v1|api\/import\/v1|mcp)(\/|$)/.test(r)), []);
    for (const o of ['swn_placer_astre', 'creer_fiche', 'lister_univers']) assert.ok(outils.has(o), o);
  });

  test('a route with no line is the one fault, and says where to write it', () => {
    uneFaute(fautes([]), /docs\/guides\/gestes-api\/lot-<name>\.md.*door, exception, missing/);
  });

  test('a door or a reasoned exception lifts the fault', () => {
    for (const [verdict, detail] of [
      ['door', 'API `DELETE /api/v1/univers/:id/fiches/:cle`'],
      ['door', 'MCP `swn_placer_astre`'],
      ['door', 'API `DELETE /api/v1/univers/:id/fiches/:cle` ; MCP `creer_fiche` — a note'],
      ['exception', 'session: closes the session of a browser'],
      ['exception', 'no-write: answers a preview'],
      ['exception', 'decision: AD-gestes-ecran-1'],
      ['exception', 'decision: stated in docs/systemes/outils/seance.md'],
      ['exception', 'stub: a trial route'],
      ['exception', 'awaited: kanevas-personnages-assistant, the tools of the characters'],
    ]) {
      assert.deepEqual(fautes([ligne(ESSAI, verdict, detail)]), [], `${verdict} ${detail}`);
    }
    assert.deepEqual(fautes([ligne(ESSAI, 'missing', 'no door')], [ESSAI]), []);
  });

  test('a line that does not hold is a fault naming its route', () => {
    for (const [verdict, detail, motif] of [
      ['door', 'API `POST /api/v1/nulle-part`', /no write route/],
      ['door', 'API `DELETE /api/import/v1/univers/:id/fiches/:cle`', /no write route/],
      ['door', 'MCP `outil_absent`', /no tool/],
      ['door', 'the screen', /no API address or MCP tool/],
      ['exception', 'session:', /no reason/],
      ['exception', 'session', /no reason/],
      ['exception', 'whim: not needed', /unknown kind/],
      ['later', 'one day', /unknown verdict/],
      ['exception', 'decision: we would rather not', /neither an identifier/],
      ['exception', 'decision: AD-absent-99', /neither an identifier/],
      ['exception', 'decision: docs/systemes/absente.md', /neither an identifier/],
      ['exception', 'awaited: a later feature', /no feature identifier/],
      ['missing', 'no door', /closed list/],
    ] as const) {
      uneFaute(fautes([ligne(ESSAI, verdict, detail)]), motif);
    }
    uneFaute(fautes([ligne(ESSAI, 'exception', 'stub: a trial route', '')]), /empty gesture/);
  });

  test('the closed list, a second line and a line with no route are faults', () => {
    const bonne = ligne(ESSAI, 'exception', 'stub: a trial route');
    uneFaute(fautes([bonne], [ESSAI]), /no « missing » line/);
    uneFaute(fautes([bonne, bonne]), /2 lines/);
    uneFaute(fautes([bonne, ligne('POST /api/essai-disparue', 'exception', 'stub: gone')]), /does not exist/, 'POST /api/essai-disparue');
  });

  test('a door list is only as good as each of its doors, and a gap taken back leaves the closed list', () => {
    uneFaute(fautes([ligne(ESSAI, 'door', 'MCP `creer_fiche` ; MCP `outil_absent`')]), /no tool `outil_absent`/);
    uneFaute(fautes([ligne(ESSAI, 'door', 'API `GET /api/v1/univers/:id/fiches/:cle`')]), /no write route/);
    uneFaute(fautes([ligne(ESSAI, 'door', 'MCP `creer_fiche`')], [ESSAI]), /no « missing » line/);
  });

  test('only the token prefixes themselves are left out, not an address that merely starts like one', () => {
    for (const a of ['/api/v10/x', '/mcpx', '/api/import/v10']) assert.equal(gestes.ecritureDEcran('POST', a), true, a);
    for (const a of ['/api/v1/x', '/api/import/v1/x', '/mcp', '/mcp/:univers']) assert.equal(gestes.ecritureDEcran('POST', a), false, a);
  });

  test('a route with a pattern reads without it', () => {
    assert.equal(gestes.ecritureDe('put', '/api/c/:cid(^[0-9]+$)/e/:eid(^(a|b)$)'), 'PUT /api/c/:cid/e/:eid');
    assert.equal(gestes.lignesRecensement(ligne('PUT /api/c/:cid(^[0-9]+$)', 'missing', 'no door'))[0].route, 'PUT /api/c/:cid');
  });
});

/** The rows of the census, read from its lots. */
const recensement = () =>
  (readdirSync(`${RACINE}docs/guides/gestes-api`) as string[])
    .filter((f) => f.startsWith('lot-') && f.endsWith('.md'))
    .flatMap((f) => gestes.lignesRecensement(readFileSync(`${RACINE}docs/guides/gestes-api/${f}`, 'utf8')));

/** The faults of the given rows against every real write route, the trial one left out unless asked for. */
const fautesDuRecensement = (lignes: unknown[], avecEssai = false): string[] =>
  gestes.controler(lignes, {
    routes: new Set([...routes].filter((r) => avecEssai || r !== ESSAI)),
    routesJeton, outils, manques: MANQUES_CONNUS, identifiants, pageExiste: (p: string) => existsSync(RACINE + p),
  });

describe('the census of the screen gestures', () => {
  test('every write route of the screens has its line, and every line holds', () => {
    assert.deepEqual(fautesDuRecensement(recensement()), []);
  });

  test('a new write route is the one fault of the census, until it has a door or an exception', () => {
    uneFaute(fautesDuRecensement(recensement(), true), /no line in the census/);
    for (const [verdict, detail] of [['door', 'MCP `creer_fiche`'], ['exception', 'stub: a trial route']]) {
      const donnee = gestes.lignesRecensement(ligne(ESSAI, verdict, detail));
      assert.deepEqual(fautesDuRecensement([...recensement(), ...donnee], true), [], verdict);
    }
  });

  test('a gesture on a character without a whole token door awaits the personnages assistant, and none is a gap', () => {
    const personnage = /^\S+ \/api\/univers\/:id\/outils\/swn\/personnages\//;
    const gestesPersonnage = [...routes].filter((r) => personnage.test(r));
    // The gestures of the screen, so that a pattern that matches nothing cannot pass.
    for (const r of ['PUT /api/univers/:id/outils/swn/personnages/:pid/jeu', 'DELETE /api/univers/:id/outils/swn/personnages/:pid']) {
      assert.ok(gestesPersonnage.includes(r), r);
    }
    const lignes = recensement() as { route: string; verdict: string; detail: string }[];
    for (const route of gestesPersonnage) {
      const ligne = lignes.find((l) => l.route === route);
      assert.ok(ligne, route);
      if (ligne.verdict === 'door') continue;
      assert.equal(ligne.verdict, 'exception', route);
      assert.match(ligne.detail, /^awaited: kanevas-personnages-assistant, /, route);
    }
    assert.deepEqual(MANQUES_CONNUS.filter((r) => personnage.test(r)), []);
  });

  test('a line taken out of a lot is a fault naming its route', () => {
    const lignes = recensement();
    const route = 'DELETE /api/univers/:id/fiches/:fid';
    uneFaute(fautesDuRecensement(lignes.filter((l: { route: string }) => l.route !== route)), /no line in the census/, route);
  });

  test('the census says what the handlers do for a session, a sheet and a member', () => {
    const lignes = new Map<string, { verdict: string; detail: string }>(recensement().map((l: { route: string; verdict: string; detail: string }) => [l.route, l]));
    const ligneDe = (route: string) => lignes.get(route)!;
    assert.equal(ligneDe('POST /api/auth/logout').verdict, 'exception');
    assert.match(ligneDe('POST /api/auth/logout').detail, /^session:/);
    assert.equal(ligneDe('DELETE /api/univers/:id/fiches/:fid').verdict, 'door');
    assert.match(ligneDe('DELETE /api/univers/:id/fiches/:fid').detail, /^API `DELETE \/api\/v1\/univers\/:id\/fiches\/:cle`/);
    assert.equal(ligneDe('POST /api/univers/:id/membres').verdict, 'missing');
  });
});
