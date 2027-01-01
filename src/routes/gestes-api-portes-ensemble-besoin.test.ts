// B-gestes-ecran-1, set test (written from the need, `docs/systemes/api/gestes-ecran.md`): where the census says `door`, the
// gesture made on the screen can be made with a token of the same GM, on the very object the screen made, through the door the
// census names. Screen: the session routes. Token: `/api/v1` and the MCP door. The doors expected are written here by hand.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
// Only the subsystems the doors exercised here belong to (AD-sous-systeme-3).
const { monterApp } = await import('../app-socle.js');
const { registerBouchonRoutes } = await import('./bouchon.js');
const { registerMcpRoutes } = await import('./mcp.js');
const { enregistrerImportContenu } = await import('./import-contenu.js');
const { enregistrerImportSons } = await import('./import-sons-api.js');
const { enregistrerImportCarteSpatiale } = await import('./import-carte-spatiale.js');
const { enregistrerRoutesSystemes } = await import('./import-systemes.js');
const { registerUniversRoutes } = await import('./univers.js');
const { registerFichesRoutes } = await import('./fiches.js');
const { registerFichiersRoutes } = await import('./fichiers.js');
const { registerSystemesRoutes } = await import('./systemes.js');
const { registerSonsRoutes } = await import('./sons.js');
const { registerOutilsRoutes } = await import('./outils.js');
const { swn } = await import('../outils/swn/index.js');
const { battlemap } = await import('../outils/battlemap/index.js');
const { table } = await import('../outils/table/index.js');
const { cleDeUnivers } = await import('../services/cles.js');
const { trouverCompte } = await import('../services/comptes.js');
const { creerJeton } = await import('../services/jetons.js');
const { ajouterMJSysteme } = await import('../services/instance.js');
const { poserActivation } = await import('../services/outils.js');
const MODULES = [swn, battlemap, table];

const RACINE = fileURLToPath(new URL('../../', import.meta.url));

type App = Awaited<ReturnType<typeof monterApp>>;
let app: App;
let cookie: string;
let jeton: string;
let univers: number;
let systeme: number;
let mcp: InstanceType<typeof Client>;

/** The census line of a screen route, read from the lots. */
function porteDeclaree(route: string): string {
  const dossier = `${RACINE}docs/guides/gestes-api`;
  const trouvees = readdirSync(dossier)
    .flatMap((f) => readFileSync(`${dossier}/${f}`, 'utf8').split('\n'))
    .filter((l) => l.startsWith(`| \`${route}\` |`));
  assert.equal(trouvees.length, 1, `${route}: one census line expected, found ${trouvees.length}`);
  const [, , , verdict, detail] = trouvees[0]!.split('|').map((c) => c.trim());
  return `${verdict}: ${detail!.split(' — ')[0]}`;
}
const declare = (route: string, porte: string) => assert.equal(porteDeclaree(route), `door: ${porte}`, route);

async function ecran(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, payload?: unknown, statut?: number) {
  const r = await app.inject({ method, url, headers: { cookie }, ...(payload === undefined ? {} : { payload: payload as object }) });
  if (statut !== undefined) assert.equal(r.statusCode, statut, `screen ${method} ${url}: ${r.body}`);
  else assert.ok(r.statusCode < 300, `screen ${method} ${url}: ${r.statusCode} ${r.body}`);
  return (r.body && r.headers['content-type']?.toString().includes('json') ? r.json() : undefined) as any;
}

async function api(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, payload?: unknown, statut?: number) {
  const r = await app.inject({
    method, url, headers: { authorization: `Bearer ${jeton}` }, ...(payload === undefined ? {} : { payload: payload as object }),
  });
  if (statut !== undefined) assert.equal(r.statusCode, statut, `token ${method} ${url}: ${r.body}`);
  else assert.ok(r.statusCode < 300, `token ${method} ${url}: ${r.statusCode} ${r.body}`);
  return (r.body && r.headers['content-type']?.toString().includes('json') ? r.json() : undefined) as any;
}

function multipart(champs: Record<string, string>, nom: string, octets: Buffer) {
  const b = 'XkanevasX';
  const debut = Object.entries(champs)
    .map(([k, v]) => `--${b}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`).join('');
  return {
    headers: { 'content-type': `multipart/form-data; boundary=${b}` },
    payload: Buffer.concat([
      Buffer.from(`${debut}--${b}\r\nContent-Disposition: form-data; name="fichier"; filename="${nom}"\r\nContent-Type: application/octet-stream\r\n\r\n`),
      octets, Buffer.from(`\r\n--${b}--\r\n`),
    ]),
  };
}
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

async function outil(nom: string, args: Record<string, unknown>): Promise<any> {
  const r = (await mcp.callTool({ name: nom, arguments: args })) as { isError?: boolean; content: { text: string }[] };
  const texte = r.content[0]!.text;
  assert.ok(!r.isError, `${nom} ${JSON.stringify(args)}: ${texte}`);
  return JSON.parse(texte);
}

before(async () => {
  app = await monterApp({
    modules: MODULES,
    ouvertes: [registerBouchonRoutes, registerMcpRoutes],
    api: [(scope, racine) => enregistrerRoutesSystemes(scope, racine), enregistrerImportContenu, enregistrerImportSons, enregistrerImportCarteSpatiale],
    gardees: [registerUniversRoutes, registerFichesRoutes, registerFichiersRoutes, registerSystemesRoutes, registerSonsRoutes, registerOutilsRoutes],
  });
  await app.listen({ port: 0, host: '127.0.0.1' });
  const r = await app.inject({
    method: 'POST', url: '/connexion-bouchon',
    headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: 'compte=antor',
  });
  cookie = r.cookies.map((c) => `${c.name}=${c.value}`).join('; ');
  const gm = trouverCompte(app.db, 'antor')!.id;
  univers = (await ecran('POST', '/api/univers', { nom: 'Portes' })).id;
  systeme = (await ecran('POST', `/api/univers/${univers}/systeme-nouveau`, { nom: 'Système des portes' })).id;
  // The same GM also masters the game system: its elements are written on the screen and by the token.
  ajouterMJSysteme(app.db, { compteId: gm, admin: true }, systeme, 'antor');
  let restants = MODULES.flatMap((m) => m.outils).map((o) => o.cle);
  while (restants.length > 0) {
    const refuses = restants.filter((cle) => {
      try { poserActivation(app.db, gm, { niveau: 'univers', id: univers }, cle, true); return false; } catch { return true; }
    });
    assert.ok(refuses.length < restants.length, `tools that cannot be enabled: ${refuses.join(', ')}`);
    restants = refuses;
  }
  jeton = creerJeton(app.db, gm, {
    nom: 'Script', dureeJours: 30, contenu: true,
    acces: { tous: true, niveauTous: 'ecriture' },
    outils: ['swn/galaxie', 'battlemap/cartes'],
    systemes: [{ id: systeme, niveau: 'ecriture' }],
  }, app.horloge()).valeur;
  mcp = new Client({ name: 'portes', version: '1' });
  await mcp.connect(new StreamableHTTPClientTransport(
    new URL(`http://127.0.0.1:${(app.server.address() as { port: number }).port}/mcp/${cleDeUnivers(app.db, univers)}`),
    { requestInit: { headers: { authorization: `Bearer ${jeton}` } } },
  ));
});
after(async () => {
  await mcp.close();
  await app.close();
});

const fiches = () => `/api/univers/${univers}/fiches`;
const v1 = () => `/api/v1/univers/${univers}`;
/** A sheet made on the screen, with the key a token addresses it by. */
async function ficheDeLEcran(titre: string, type = 'lieu') {
  const id = (await ecran('POST', fiches(), { type, titre })).id as number;
  const cle = (await api('GET', `${v1()}/fiches/id/${id}`)).cle as string;
  return { id, cle: encodeURIComponent(cle) };
}

describe('sheets made on the screen, written by a token', () => {
  test('a sheet, a section added and written, a type, aliases and labels, then the deletion', async () => {
    declare('DELETE /api/univers/:id/fiches/:fid', 'API `DELETE /api/v1/univers/:id/fiches/:cle`');
    declare('POST /api/univers/:id/fiches/:fid/type', 'API `PATCH /api/v1/univers/:id/fiches/:cle`');
    declare('PUT /api/univers/:id/fiches/:fid/etiquetage', 'API `PATCH /api/v1/univers/:id/fiches/:cle`');
    declare('POST /api/univers/:id/fiches/:fid/sections', 'API `PUT /api/v1/univers/:id/fiches/:cle/sections/:scle`');
    declare('PUT /api/univers/:id/fiches/:fid/sections/:sid/contenu', 'API `PUT /api/v1/univers/:id/fiches/:cle/sections/:scle`');
    const f = await ficheDeLEcran('Port Vert');
    await api('PUT', `${v1()}/fiches/${f.cle}/sections/neuve`, { titre: 'Neuve', contenu: 'Texte du script.' });
    let vue = await ecran('GET', `${fiches()}/${f.id}`);
    assert.ok(vue.sections.some((s: any) => s.titre === 'Neuve'), 'the screen shows the section the token added');

    const s = await ecran('POST', `${fiches()}/${f.id}/sections`, { titre: 'De l’écran' });
    const lue = await api('GET', `${v1()}/fiches/id/${f.id}`);
    const scle = lue.sections.find((x: any) => x.id === s.id).cle as string;
    await api('PUT', `${v1()}/fiches/${f.cle}/sections/${encodeURIComponent(scle)}`, { contenu: 'Écrit par jeton.' });
    assert.equal((await ecran('GET', `${fiches()}/${f.id}/sections/${s.id}`)).contenu, 'Écrit par jeton.');

    await api('PATCH', `${v1()}/fiches/${f.cle}`, { type: 'personnage', pj: true });
    await api('PATCH', `${v1()}/fiches/${f.cle}`, { alias: ['Le Vert'], etiquettes: ['port'] });
    vue = await ecran('GET', `${fiches()}/${f.id}`);
    assert.equal(vue.type, 'personnage');
    assert.match(JSON.stringify(vue), /Le Vert/);
    assert.match(JSON.stringify(vue), /"port"/);

    await api('DELETE', `${v1()}/fiches/${f.cle}`);
    await ecran('GET', `${fiches()}/${f.id}`, undefined, 404);
  });

  test('a relation linked on the screen is removed by a token, and one linked by token shows on the screen', async () => {
    declare('POST /api/univers/:id/fiches/:fid/sections/:sid/relations', 'API `POST /api/v1/univers/:id/fiches/:cle/relations`');
    declare('DELETE /api/univers/:id/fiches/relations/:rid', 'API `DELETE /api/v1/univers/:id/relations/:rid`');
    const a = await ficheDeLEcran('La Tour');
    const b = await ficheDeLEcran('Le Pont');
    const s = await ecran('POST', `${fiches()}/${a.id}/sections`, { titre: 'Liens' });
    const r = await ecran('POST', `${fiches()}/${a.id}/sections/${s.id}/relations`, { cibleFicheId: b.id, qualificatif: 'voisine' });
    const liste = async () => (await ecran('GET', `${fiches()}/${a.id}/sections/${s.id}/relations`)).relations as unknown[];
    assert.equal((await liste()).length, 1);
    await api('DELETE', `${v1()}/relations/${r.id}`);
    assert.equal((await liste()).length, 0);
  });

  test('an illustration and a file added on the screen are removed by a token', async () => {
    declare('DELETE /api/univers/:id/fiches/:fid/illustration', 'API `PATCH /api/v1/univers/:id/fiches/:cle`');
    declare('DELETE /api/univers/:id/fichiers/:fid', 'API `DELETE /api/v1/univers/:id/fichiers/:cle`');
    const f = await ficheDeLEcran('Le Phare');
    const m = multipart({ fiche: String(f.id) }, 'phare.png', PNG);
    const r = await app.inject({ method: 'POST', url: `/api/univers/${univers}/fichiers`, headers: { cookie, ...m.headers }, payload: m.payload });
    assert.equal(r.statusCode, 201, r.body);
    const fichier = r.json().id as number;
    assert.ok((await ecran('GET', `${fiches()}/${f.id}`)).illustration, 'the screen set the illustration');
    await api('PATCH', `${v1()}/fiches/${f.cle}`, { illustration: null });
    assert.ok(!(await ecran('GET', `${fiches()}/${f.id}`)).illustration);
    await api('DELETE', `${v1()}/fichiers/${fichier}`);
    await ecran('GET', `/api/univers/${univers}/fichiers/${fichier}/detail`, undefined, 404);
  });
});

describe('elements of a game system made on the screen, written by a token', () => {
  test('sections added, reordered, closed, written and deleted, then type, labels and deletion', async () => {
    const e = '/api/v1/systemes/:sid/fiches/:fid';
    declare('PUT /api/systemes/:sys/fiches/:fid/ordre', `API \`PUT ${e}/sections/:scle\``);
    declare('PATCH /api/systemes/:sys/fiches/:fid/sections/:sid', `API \`PUT ${e}/sections/:scle\``);
    declare('PUT /api/systemes/:sys/fiches/:fid/sections/:sid/contenu', `API \`PUT ${e}/sections/:scle\``);
    declare('DELETE /api/systemes/:sys/fiches/:fid/sections/:sid', `API \`DELETE ${e}/sections/:scle\``);
    declare('POST /api/systemes/:sys/fiches/:fid/type', `API \`PATCH ${e}\``);
    declare('PUT /api/systemes/:sys/fiches/:fid/etiquetage', `API \`PATCH ${e}\``);
    declare('DELETE /api/systemes/:sys/fiches/:fid', `API \`DELETE ${e}\``);
    const ecranBase = `/api/systemes/${systeme}/fiches`;
    const id = (await ecran('POST', ecranBase, { type: 'lieu', titre: 'Arche' })).id as number;
    const base = `/api/v1/systemes/${systeme}/fiches/${id}`;
    const un = await ecran('POST', `${ecranBase}/${id}/sections`, { titre: 'Un' });
    const deux = await ecran('POST', `${ecranBase}/${id}/sections`, { titre: 'Deux' });
    const sections = async () => (await ecran('GET', `${ecranBase}/${id}`)).sections as { id: number; titre: string }[];
    const cles = (await api('GET', base)).sections as { id: number; cle: string }[];
    const cle = (sid: number) => encodeURIComponent(cles.find((s) => s.id === sid)!.cle);
    const rang = (await sections()).findIndex((s) => s.id === un.id);
    await api('PUT', `${base}/sections/${cle(deux.id)}`, { position: rang + 1 });
    const ordre = (await sections()).map((s) => s.titre);
    assert.ok(ordre.indexOf('Deux') < ordre.indexOf('Un'), `« Deux » first: ${ordre.join(', ')}`);
    await api('PUT', `${base}/sections/${cle(un.id)}`, { titre: 'Premier', joueursLisent: true, contenu: 'Du jeton.' });
    const lue = await ecran('GET', `${ecranBase}/${id}/sections/${un.id}`);
    assert.equal(lue.titre, 'Premier');
    assert.equal(lue.contenu, 'Du jeton.');
    await api('DELETE', `${base}/sections/${cle(deux.id)}`);
    assert.ok(!(await sections()).some((s) => s.id === deux.id));
    await api('PATCH', base, { type: 'faction' });
    await api('PATCH', base, { alias: ['Nef'], etiquettes: ['relique'] });
    const vue = await ecran('GET', `${ecranBase}/${id}`);
    assert.equal(vue.type, 'faction');
    assert.match(JSON.stringify(vue), /Nef/);
    assert.match(JSON.stringify(vue), /relique/);
    await api('DELETE', base);
    await ecran('GET', `${ecranBase}/${id}`, undefined, 404);
  });
});

describe('sounds added on the screen, written by a token', () => {
  test('edited and taken out of the library', async () => {
    declare('PATCH /api/univers/:id/sons/:cle', 'API `PATCH /api/v1/univers/:id/sons/:cle`');
    declare('DELETE /api/univers/:id/sons/:cle', 'API `DELETE /api/v1/univers/:id/sons/:cle`');
    const octets = Buffer.concat([Buffer.from('OggS'), Buffer.alloc(200, 1)]);
    const m = multipart({ nom: 'Pluie', type: 'fond' }, 'pluie.ogg', octets);
    const r = await app.inject({ method: 'POST', url: `/api/univers/${univers}/sons`, headers: { cookie, ...m.headers }, payload: m.payload });
    assert.equal(r.statusCode, 200, r.body);
    const cle = r.json().cle ?? r.json().son.cle;
    const url = `/api/v1/univers/${univers}/sons/${encodeURIComponent(cle)}`;
    const lu = await api('GET', url);
    await api('PATCH', url, { commun: { version: lu.version, nom: 'Averse' } });
    assert.equal((await ecran('GET', `/api/univers/${univers}/sons/${encodeURIComponent(cle)}`)).nom, 'Averse');
    await api('DELETE', url);
    await ecran('GET', `/api/univers/${univers}/sons/${encodeURIComponent(cle)}`, undefined, 404);
  });
});

describe('the galaxy made on the screen, written by a token', () => {
  const galaxies = () => `/api/univers/${univers}/outils/swn/galaxie/galaxies`;
  let gid: number;
  before(async () => {
    gid = (await ecran('POST', galaxies(), { titre: 'Portail' })).id as number;
  });

  test('a territory given by the import carries every field the screen sets', async () => {
    declare('POST /api/univers/:id/outils/swn/galaxie/galaxies/:gid/zones', 'API `PUT /api/v1/univers/:id/outils/:module/:outil/galaxies/:gid`');
    const champs = { contour: [[0, 0], [2, 0], [2, 2], [0, 2]], couleur: 'accent', densite: 0.5, secret: true, affichage_defaut: false };
    await ecran('POST', `${galaxies()}/${gid}/zones`, { nom: 'Écran', ...champs });
    const rapport = await api('PUT', `${v1()}/outils/swn/galaxie/galaxies/${gid}`, { zones: [{ cle: 'jeton', nom: 'Jeton', ...champs }] });
    // The stored territory, field by field: the screen lists none by itself.
    const lue = (nom: string) => app.db
      .prepare('SELECT contour, plages, couleur, densite, secret, affichage_defaut FROM swn_zones WHERE galaxie_id = ? AND nom = ?')
      .get(gid, nom) as Record<string, unknown> | undefined;
    assert.ok(lue('Jeton'), JSON.stringify(rapport));
    assert.equal(lue('Jeton')!.densite, 0.5);
    assert.equal(lue('Jeton')!.secret, 1);
    assert.equal(lue('Jeton')!.affichage_defaut, 0);
    assert.deepEqual(lue('Jeton'), lue('Écran'));
  });

  test('a body, a formation and an element made on the screen are moved, edited and removed by the MCP tools', async () => {
    const int = '/api/univers/:id/outils/swn/galaxie/galaxies/:gid/interieur/:q/:r';
    declare(`PATCH ${int}/astres/:cle`, 'MCP `swn_completer_astre` ; MCP `swn_deplacer_astre`');
    declare(`DELETE ${int}/astres/:cle`, 'MCP `swn_retirer`');
    declare(`PATCH ${int}/zones/:cle`, 'MCP `swn_tracer_formation`');
    declare(`DELETE ${int}/zones/:cle`, 'MCP `swn_retirer`');
    declare(`PATCH ${int}/elements/:cle`, 'MCP `swn_completer_element`');
    declare(`PUT ${int}/elements/:cle/place`, 'MCP `swn_completer_element`');
    declare(`PUT ${int}/elements/:cle/secret`, 'MCP `swn_completer_element`');
    declare(`DELETE ${int}/elements/:cle`, 'MCP `swn_retirer`');
    // A drawn system of the galaxy: the first hexagon that has a star.
    let hex: { q: number; r: number } | undefined;
    for (let q = 0; q < 12 && !hex; q++) {
      for (let r = 0; r < 12 && !hex; r++) {
        const rep = (await mcp.callTool({ name: 'swn_lire_systeme', arguments: { galaxie: 'Portail', q, r } })) as { isError?: boolean; content: { text: string }[] };
        if (!rep.isError && JSON.parse(rep.content[0]!.text).corps.some((c: any) => c.genre === 'etoile')) hex = { q, r };
      }
    }
    assert.ok(hex, 'a drawn system with a star');
    const ecranInt = `${galaxies()}/${gid}/interieur/${hex.q}/${hex.r}`;
    const lire = () => outil('swn_lire_systeme', { galaxie: 'Portail', ...hex });
    let sys = await lire();
    const jv = () => ({ versionSysteme: sys.version_systeme });
    await ecran('POST', `${ecranInt}/ancrage`, jv());
    sys = await lire();
    await ecran('POST', `${ecranInt}/astres`, { ...jv(), genre: 'planete', nom: 'Orme', orbite: 3, heure: 1 });
    sys = await lire();
    await ecran('POST', `${ecranInt}/zones`, { ...jv(), forme: 'anneau', nom: 'Ceinture' });
    sys = await lire();
    await ecran('POST', `${ecranInt}/elements`, { ...jv(), genre: 'station', nom: 'Relais', orbite: 4, heure: 2 });
    sys = await lire();
    const pos = () => ({ galaxie: 'Portail', ...hex, version_systeme: sys.version_systeme });
    const corps = () => sys.corps.find((x: any) => x.nom === 'Orme' || x.nom === 'Orme II');
    const formation = () => sys.formations.find((x: any) => x.nom === 'Ceinture' || x.nom === 'Ceinture II');
    const element = () => sys.elements.find((x: any) => x.nom === 'Relais' || x.nom === 'Relais II');

    await outil('swn_completer_astre', { ...pos(), cle: corps().cle, version_lue: corps().version, nom: 'Orme II' });
    sys = await lire();
    await outil('swn_deplacer_astre', { ...pos(), cle: corps().cle, version_lue: corps().version, orbite: 6, heure: 3 });
    sys = await lire();
    assert.equal(corps().nom, 'Orme II');
    assert.equal(corps().interieur.orbite, 6);
    await outil('swn_tracer_formation', { ...pos(), cle: formation().cle, version_lue: formation().version, nom: 'Ceinture II' });
    sys = await lire();
    assert.equal(formation().nom, 'Ceinture II');
    await outil('swn_completer_element', {
      ...pos(), cle: element().cle, version_lue: element().version, nom: 'Relais II', orbite: 7, heure: 5, secret: true,
    });
    sys = await lire();
    assert.equal(element().nom, 'Relais II');
    assert.equal(element().interieur.orbite, 7);
    assert.equal(element().secret, true);
    for (const trouver of [element, formation, corps]) {
      const x = trouver();
      await outil('swn_retirer', { ...pos(), cle: x.cle, version_lue: x.version });
      sys = await lire();
      assert.equal(trouver(), undefined);
    }
  });
});
