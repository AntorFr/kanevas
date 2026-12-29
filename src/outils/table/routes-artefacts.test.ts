// The doors of the animated displays: the deposit, the way a frame takes to the bytes, their headers, and who may read them.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
const racine = mkdtempSync(join(tmpdir(), 'kanevas-routes-artefacts-'));
process.env.ATTACHMENTS_DIR = racine;
const { ARCHIVE_ESSAI, mondeTable, SEANCE } = await import('./monde-table.js');
const { archiveEssai, FICHIERS_ESSAI } = await import('./archive-essai.js');
const { politiqueArtefact, RACINE_AFFICHAGES } = await import('./routes-artefacts.js');
const { schemaArtefactLu, schemaVueLue } = await import('./seance/portes.js');
const { ARTEFACT_EXEMPLE: CLE, MANIFESTE_EXEMPLE } = await import('./seance/exemples/seance-exemple.js');
const { poserVisibilite } = await import('../../services/outils.js');
const { CLE_SOCLE_SEANCE } = await import('./activation.js');

const S = `/seances/${SEANCE}`;
const MJ = `/artefacts/${CLE}/fichiers`;
const VUE = `${S}/vue/artefacts/${CLE}`;
let w: Awaited<ReturnType<typeof mondeTable>>;
before(async () => { w = await mondeTable(); await w.ouvrir(); w.ouvrirAux('membres'); });
after(async () => { await w.app.close(); rmSync(racine, { recursive: true, force: true }); });

/** What a frame does: its own address with the cookie, then where it is sent, with NO cookie, as another site would ask. */
const ouverte = (url: string, headers: Record<string, string> = {}) => w.app.inject({ method: 'GET', url, headers: { origin: 'null', 'sec-fetch-site': 'cross-site', ...headers } });
const renvoi = (r: { statusCode: number; headers: Record<string, unknown>; body: string }): string => {
  assert.equal(r.statusCode, 302, r.body);
  assert.equal(r.headers['cache-control'], 'no-store');
  return r.headers.location as string;
};
const montrer = (reglages: object = { titre: 'Course des épaves' }) => w.jouer({ sorte: 'table/fil:montrer', donnees: { vue: { genre: 'artefact', artefact: CLE, reglages } } });
const cacher = () => w.jouer({ sorte: 'table/fil:montrer', donnees: { vue: { genre: 'rien' } } });

test('déposer aux deux portes : la forme du contrat, la version, les refus avec leur champ', async () => {
  for (const [i, porte] of (['session', 'jeton'] as const).entries()) {
    const appel = w.portes[porte];
    const cle = `depot-${porte}`;
    const r = await appel('PUT', `/artefacts/${cle}`, { fichier: ARCHIVE_ESSAI });
    assert.equal(r.statusCode, 200, r.body);
    const lu = schemaArtefactLu.parse(r.json());
    assert.deepEqual([lu.cle, lu.fichier, lu.version], [cle, ARCHIVE_ESSAI, 1]);
    assert.deepEqual((await appel('PUT', `/artefacts/${cle}`, { fichier: ARCHIVE_ESSAI, version_lue: 1 })).json(), lu);
    const refus = async (corps: object, statut: number, code: string) => {
      const x = await appel('PUT', `/artefacts/${cle}`, corps);
      assert.deepEqual([x.statusCode, (x.json() as { code: string }).code], [statut, code], x.body);
    };
    await refus({ fichier: ARCHIVE_ESSAI }, 409, 'artefact_existant');
    await refus({ fichier: ARCHIVE_ESSAI, version_lue: 7 }, 409, 'artefact_perime');
    await refus({ fichier: 'plan-du-quai', version_lue: 1 }, 400, 'archive_refusee');
    await refus({ fichier: 'absent', version_lue: 1 }, 400, 'fichier_inconnu');
    await refus({ fichier: ARCHIVE_ESSAI, version_lue: 1, manifeste: {} }, 400, 'demande_invalide');
    await appel('DELETE', `/artefacts/${cle}`);
    assert.equal(((await appel('GET', '/artefacts')).json() as { artefacts: unknown[] }).artefacts.length, 1, String(i));
  }
});

test('le cadre du MJ : renvoyé vers une adresse ouverte où chaque fichier frère se lit sans cookie, avec ses en-têtes', async () => {
  const page = renvoi(await w.portes.session('GET', `${MJ}/`));
  assert.match(page, new RegExp(`^${RACINE_AFFICHAGES}/[A-Za-z0-9._-]+/index\\.html$`), 'a path a proxy cannot read otherwise');
  assert.equal(renvoi(await w.portes.session('GET', `${MJ}/index.html`)), page, 'the page of entry, and the same address: the cache serves');
  for (const [chemin, type] of [['index.html', 'text/html; charset=utf-8'], ['tableau.js', 'text/javascript; charset=utf-8'], ['style/tableau.css', 'text/css; charset=utf-8'], ['manifeste.json', 'application/json; charset=utf-8']] as const) {
    const r = await ouverte(new URL(chemin, `http://site${page}`).pathname);
    assert.equal(r.statusCode, 200, `${chemin} ${r.body}`);
    if (chemin !== 'manifeste.json') assert.equal(r.body, FICHIERS_ESSAI[chemin]);
    const h = r.headers;
    assert.deepEqual([h['content-type'], h['x-content-type-options'], h['access-control-allow-origin'], h['referrer-policy'], h['cache-control'], h['set-cookie']], [type, 'nosniff', '*', 'no-referrer', 'private, no-cache', undefined]);
    assert.equal(h['content-security-policy'], politiqueArtefact());
    const encore = await ouverte(new URL(chemin, `http://site${page}`).pathname, { 'if-none-match': h.etag as string });
    assert.deepEqual([encore.statusCode, encore.body], [304, '']);
  }
});

test('la politique du cadre : des scripts, aucune origine, rien vers le dehors ; dans l’app, la source est son schéma', () => {
  const p = politiqueArtefact();
  assert.match(p, /^sandbox allow-scripts; default-src 'none';/);
  assert.doesNotMatch(p, /allow-same-origin|allow-top|allow-popups|allow-forms|unsafe-eval|https?:|\*/);
  for (const d of ["connect-src 'none'", "form-action 'none'", "base-uri 'none'", "frame-ancestors 'self'"]) assert.ok(p.includes(d), d);
  assert.doesNotMatch(politiqueArtefact('kanevas-local:'), /'self'/);
});

test('par jeton : les octets à l’adresse même, sans renvoi ; sans chemin, la page d’entrée', async () => {
  const r = await w.portes.jeton('GET', `${MJ}/tableau.js`);
  assert.deepEqual([r.statusCode, r.body, r.headers['content-security-policy']], [200, FICHIERS_ESSAI['tableau.js'], politiqueArtefact()]);
  const page = await w.portes.jeton('GET', `${MJ}/`);
  assert.deepEqual([page.statusCode, page.headers.location], [302, './index.html']);
});

test('le cadre des joueurs : ouvert seulement tant que la vue montre cet affichage, et jamais le manifeste', async () => {
  const lea = w.session('lea');
  assert.equal((await lea('GET', `${VUE}/`)).statusCode, 404, 'nothing shows it');
  await montrer();
  const page = renvoi(await lea('GET', `${VUE}/`));
  assert.equal((await ouverte(page)).body, FICHIERS_ESSAI['index.html']);
  const billet = page.slice(0, page.lastIndexOf('/'));
  for (const chemin of ['manifeste.json', 'absent.js', '../index.html', '%2e%2e/index.html', '__proto__']) {
    assert.equal((await ouverte(`${billet}/${chemin}`)).statusCode, 404, chemin);
    assert.equal((await lea('GET', `${VUE}/${chemin}`)).statusCode, 404, chemin);
  }
  assert.equal((await lea('GET', `${MJ}/index.html`)).statusCode, 404, 'the door of the GM');
  assert.equal((await w.session('mira')('GET', `${VUE}/index.html`)).statusCode, 404);
  // Another picture on the screen: the same ticket opens nothing.
  await cacher();
  assert.equal((await ouverte(page)).statusCode, 404);
  await montrer();
  assert.equal((await ouverte(page)).statusCode, 200);
});

test('un billet ne donne aucun droit : le compte qui le perd ne lit plus rien ; un billet retouché, étranger ou passé non plus', async () => {
  await montrer();
  const page = renvoi(await w.session('lea')('GET', `${VUE}/`));
  const [, , , billet] = page.split('/') as [string, string, string, string];
  const lire = async (b: string) => (await ouverte(`${RACINE_AFFICHAGES}/${b}/index.html`)).statusCode;
  assert.equal(await lire(billet), 200);

  const [corps, signature] = billet.split('.') as [string, string];
  const autre = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(corps, 'base64url').toString()) as object, compte: w.comptes.antor, seance: undefined })).toString('base64url');
  for (const faux of [`${autre}.${signature}`, corps, `${corps}.`, 'x', `${corps}.${signature.slice(1)}a`]) assert.equal(await lire(faux), 404, faux);
  // The session cookie is signed by the same key: it is no ticket, and a ticket is no session.
  assert.equal(await lire(decodeURIComponent(w.entetes.antor!.cookie.split('=')[1]!).replaceAll('+', '-').replaceAll('/', '_')), 404);
  assert.equal((await w.app.inject({ method: 'GET', url: '/api/moi', headers: { cookie: `kanevas_session=${encodeURIComponent(billet)}` } })).statusCode, 401);

  const role = (r: string) => w.db.prepare('UPDATE membres SET role = ? WHERE compte_id = ? AND univers_id = ?').run(r, w.comptes.antor, w.u);
  const duMj = renvoi(await w.portes.session('GET', `${MJ}/`)).split('/')[3]!;
  assert.equal(await lire(duMj), 200);
  role('joueur');
  assert.equal(await lire(duMj), 404, 'no longer a GM');
  role('mj');
  poserVisibilite(w.db, w.comptes.antor, { niveau: 'univers', id: w.u }, CLE_SOCLE_SEANCE, { mj: true, joueur: false });
  assert.equal(await lire(billet), 404, 'the tool closed to the players');
  poserVisibilite(w.db, w.comptes.antor, { niveau: 'univers', id: w.u }, CLE_SOCLE_SEANCE, { mj: true, joueur: true });
  assert.equal(await lire(billet), 200);
  const horloge = w.app.horloge;
  w.app.horloge = () => new Date(Date.now() + 12 * 3600 * 1000);
  assert.equal(await lire(billet), 404, 'over');
  w.app.horloge = horloge;
});

test('un champ réservé au MJ n’est dans aucun octet envoyé aux joueurs, ni par la vue, ni par les fichiers', async () => {
  const secret = 'La Mante triche au deuxième tour.';
  await w.fichier('archive-du-secret', 'secret.zip', archiveEssai({ ...MANIFESTE_EXEMPLE, etat_depart: { classement: [], tour: 0, note_mj: secret } }));
  assert.equal((await w.portes.session('PUT', `/artefacts/${CLE}`, { fichier: 'archive-du-secret', version_lue: 1 })).statusCode, 200);
  await w.jouer({ sorte: 'table/fil:artefact', donnees: { artefact: CLE, etat: { note_mj: secret } } });
  await montrer();
  for (const appel of [w.session('lea'), w.session('antor', { joueur: true }), w.portes.session]) {
    const vue = await appel('GET', `${S}/vue`);
    const { vue: v } = schemaVueLue.parse(vue.json()).vue;
    assert.ok(v.genre === 'artefact' && !('note_mj' in v.etat) && v.etat.tour === 0);
    assert.ok(!vue.body.includes('Mante') && !vue.body.includes('note_mj'));
  }
  const page = renvoi(await w.session('lea')('GET', `${VUE}/`));
  for (const chemin of ['index.html', 'tableau.js', 'style/tableau.css', 'manifeste.json']) assert.ok(!(await ouverte(new URL(chemin, `http://site${page}`).pathname)).body.includes('Mante'), chemin);
  // The GM reads the very same archive with its manifest.
  assert.ok((await w.portes.jeton('GET', `${MJ}/manifeste.json`)).body.includes('Mante'));
});

test('un réglage ou un état hors du schéma est refusé', async () => {
  const joue = (sorte: string, donnees: object) => w.portes.session('POST', `${S}/commandes`, w.lot({ sorte, donnees }));
  for (const [sorte, donnees, code] of [
    ['table/fil:montrer', { vue: { genre: 'artefact', artefact: CLE, reglages: { couleur: 'rouge' } } }, 'reglages_invalides'],
    ['table/fil:montrer', { vue: { genre: 'artefact', artefact: CLE, reglages: { titre: 3 } } }, 'reglages_invalides'],
    ['table/fil:artefact', { artefact: CLE, etat: { tour: -1 } }, 'etat_invalide'],
    ['table/fil:artefact', { artefact: CLE, etat: { podium: [] } }, 'etat_invalide'],
  ] as const) {
    const r = await joue(sorte, donnees);
    assert.ok(r.statusCode >= 400 && r.statusCode < 500, r.body);
    assert.equal((r.json() as { code: string }).code, code);
  }
});
