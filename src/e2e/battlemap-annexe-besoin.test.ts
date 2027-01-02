// ecrans: cartes
// sujet: cadre
// Black-box tests of kanevas-navigation-univers-annexe on the battle map (E-29 play, E-43 annex panel, E-9 whole sheet, E-44),
// written from the besoins B-166 / B-167 / B-168, the journeys P-44 / P-47 and the exit criterion of the feature.
// Real server in stub mode + real Chromium; every expected text is a literal of the besoin.
//
// TEST PLAN
//   nominal  : a click selects the token, no panel opens; « Fiche » opens E-43 with the map unmoved; a link of the sheet
//              navigates inside the panel and its arrow returns to the NPC; « Ouvrir la fiche » leads to E-9 whose
//              « Retour à la battle map » gives back the same zoom, the same selected token, the panel closed.
//   bords    : the browser's back does the same; a reload on the whole sheet keeps the return; a token with no
//              readable sheet has no « Fiche »; `/` on the surface opens a chosen sheet in E-43.
//   échec    : the sheet fails to load -> « Impossible de charger la fiche. » + « Réessayer » reads it; unknown -> « Introuvable. ».
//   exclusions : a player's E-43 shows no GM block; a click never opens a panel by itself.
// Failure named: the click opening the sheet again (old E-28/E-29 panel), « Fiche » moving the camera, the return
// losing the zoom or the selection, the panel left open at the return.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { ajouterMembre, allerMembres, attendre, connecte, launch, rx, rxExact, startServer, texte, type Any, type Server } from './harnais.test.js';

const opts = { timeout: 180000 };
let srv: Server;
let browser: Any;
let antor: Any;
let lea: Any;
let uid = 0;
let api = '';
let aldric = 0;
let port = 0;
let fantome = 0;

async function appel(page: Any, method: string, path: string, data?: unknown) {
  const r = await page.request.fetch(path, { method, data });
  return { status: r.status(), body: await r.json().catch(() => null) };
}

async function sectionLisible(fid: number, contenu: string) {
  const s = (await appel(antor, 'POST', `/api/univers/${uid}/fiches/${fid}/sections`, { titre: 'Présentation', contenu })).body;
  assert.equal((await appel(antor, 'PATCH', `/api/univers/${uid}/fiches/${fid}/sections/${s.id}`, { joueursLisent: true })).status, 200);
}

before(async () => {
  srv = await startServer({ KANEVAS_SANS_SEMIS: '', KANEVAS_SANS_SEMIS_BATTLEMAP: '1' });
  browser = await launch();
  antor = (await connecte(browser, srv.base, 'Antor')).page;
  lea = (await connecte(browser, srv.base, 'Léa')).page;
  const u = ((await (await antor.request.get('/api/univers')).json()) as Any[]).find((x) => x.nom === "Éneria d'essai");
  uid = u.id;
  const sid = u.systemeId ?? u.systeme_id ?? u.systeme?.id;
  for (const outil of ['assets', 'cartes']) {
    for (const [c, d] of [['activation', { active: true }], ['visibilite', { mj: true, joueur: true }]] as const) {
      assert.ok((await antor.request.put(`/api/systemes/${sid}/outils/battlemap/${outil}/${c}`, { data: d })).status() < 300);
    }
  }
  api = `/api/univers/${uid}/outils/battlemap`;
  await antor.goto(`/univers/${uid}`);
  await attendre(antor);
  await allerMembres(antor);
  await ajouterMembre(antor, 'lea');
  await antor.getByText('lea', { exact: true }).first().waitFor();
  port = (await appel(antor, 'POST', `/api/univers/${uid}/fiches`, { type: 'lieu', titre: 'Port Brumeux' })).body.id;
  await sectionLisible(port, 'Un port de sel et de brume.');
  aldric = (await appel(antor, 'POST', `/api/univers/${uid}/fiches`, { type: 'personnage', titre: 'Maître Aldric', charge: { pj: false } })).body.id;
  await sectionLisible(aldric, `Il vit au [[${port}|Port Brumeux]].\n\n:::mj\nSecret du MJ\n:::`);
  fantome = (await appel(antor, 'POST', `/api/univers/${uid}/fiches`, { type: 'personnage', titre: 'Le Fantôme', charge: { pj: false } })).body.id;
}, { timeout: 150000 });

after(async () => {
  await browser?.close();
  srv?.stop();
});

/** A played map (E-29) with « Gobelin » (sheet: Maître Aldric) at (15,10) and « Passant » (no sheet) at (19,10). */
async function table(titre: string, pions: Any[] = []): Promise<number> {
  const r = await antor.request.post(`${api}/cartes`, { data: { titre, largeur: 30, hauteur: 20 } });
  assert.equal(r.status(), 201);
  const c = ((await r.json()) as Any).id;
  assert.ok((await antor.request.post(`${api}/cartes/${c}/table`)).status() < 300);
  const version = ((await (await antor.request.get(`${api}/cartes/${c}/table`)).json()) as Any).version;
  const base = [
    { type: 'ajouter_pion', id: 'gob', nom: 'Gobelin', x: 15, y: 10, fiche_id: String(aldric) },
    { type: 'ajouter_pion', id: 'pas', nom: 'Passant', x: 19, y: 10 },
  ];
  const cmd = await antor.request.post(`${api}/cartes/${c}/table/commandes`, { data: { version, commandes: [...base, ...pions, { type: 'reveler_rect', x: 0, y: 0, l: 30, h: 20 }] } });
  assert.ok(cmd.status() < 300, await cmd.text());
  assert.equal((await antor.request.patch(`${api}/cartes/${c}`, { data: { version: 1, visible: true } })).status(), 200);
  return c;
}
const adresse = (c: number) => `/univers/${uid}/outils/battlemap/cartes/${c}/jeu`;
async function ouvrir(page: Any, c: number) {
  await page.goto(adresse(c));
  await page.locator('canvas').first().waitFor();
  await attendre(page);
}
/** Clicks the canvas on the cell (x, y) of a 30 x 20 map shown fitted; the pions sit at the middle of their cell. */
async function clic(page: Any, x: number, y: number) {
  const b = (await page.locator('canvas').first().boundingBox()) as Any;
  const cote = 70 * Math.min(b.width / (30 * 70), b.height / (20 * 70)) * 0.92;
  await page.mouse.click(b.x + b.width / 2 + (x - 15 + 0.5) * cote, b.y + b.height / 2 + (y - 10 + 0.5) * cote);
}
const fiche = (page: Any) => page.getByRole('button', { name: 'Fiche', exact: true });
const panneau = (page: Any) => page.locator('.panneau-annexe');
const zoom = async (page: Any) => (await page.locator('.canevas-zoom-valeur').innerText()).trim();
async function zoomer(page: Any) {
  const avant = await zoom(page);
  await page.getByRole('button', { name: 'Zoom avant' }).click();
  await page.waitForFunction((v: string) => document.querySelector('.canevas-zoom-valeur')?.textContent?.trim() !== v, avant);
}
async function ouvrirAldric(page: Any) {
  await clic(page, 15, 10);
  await fiche(page).waitFor();
  await fiche(page).click();
  await panneau(page).getByRole('heading', { name: 'Maître Aldric', level: 2 }).waitFor();
}

test('E-29 Antor clique le pion : il est sélectionné et aucun panneau ne s’ouvre ; « Fiche » ouvre E-43 et la carte ne bouge pas', opts, async () => {
  const c = await table('Sélection');
  await ouvrir(antor, c);
  await clic(antor, 15, 10);
  await fiche(antor).waitFor();
  await zoomer(antor);
  const avant = await zoom(antor);
  assert.notEqual(avant, '47 %', 'le zoom a bougé avant l’ouverture');
  assert.equal(await panneau(antor).count(), 0, 'un clic ne fait que sélectionner');
  assert.equal(await antor.getByRole('button', { name: rxExact('Ouvrir la fiche') }).count(), 0);
  await fiche(antor).click();
  await panneau(antor).getByRole('heading', { name: 'Maître Aldric', level: 2 }).waitFor();
  assert.ok((await texte(antor)).includes('Il vit au'), 'la fiche est lue à côté');
  assert.ok(antor.url().endsWith('/jeu'), 'E-43 ne change pas de page');
  assert.equal(await zoom(antor), avant, 'la carte ne bouge pas');
  await antor.screenshot({ path: '/tmp/battlemap-annexe-e43.png' });
});

test('E-43 un lien de la fiche navigue dans le panneau, sa flèche revient au PNJ ; « Ouvrir la fiche » mène à E-9', opts, async () => {
  const c = await table('Liens');
  await ouvrir(antor, c);
  await ouvrirAldric(antor);
  assert.equal(await panneau(antor).getByRole('button', { name: rxExact('Retour') }).count(), 0, 'pas de flèche quand la pile tient une fiche');
  await panneau(antor).getByRole('link', { name: 'Port Brumeux' }).click();
  await panneau(antor).getByRole('heading', { name: 'Port Brumeux', level: 2 }).waitFor();
  assert.ok(antor.url().endsWith('/jeu'), 'le lien navigue dans le panneau, pas dans la page');
  await panneau(antor).getByRole('button', { name: rx('Retour') }).first().click();
  await panneau(antor).getByRole('heading', { name: 'Maître Aldric', level: 2 }).waitFor();
  await panneau(antor).getByRole('button', { name: rxExact('Ouvrir la fiche') }).click();
  await antor.waitForURL(rx(`/fiche/${aldric}`));
  await antor.getByRole('heading', { name: 'Maître Aldric', level: 1 }).waitFor();
});

test('P-44 « Retour à la battle map » rend le même zoom, le même pion sélectionné, le panneau fermé ; le retour du navigateur aussi', opts, async () => {
  const c = await table('Retour');
  await ouvrir(antor, c);
  await clic(antor, 15, 10);
  await fiche(antor).waitFor();
  await zoomer(antor);
  await zoomer(antor);
  const vu = await zoom(antor);
  await fiche(antor).click();
  await panneau(antor).getByRole('button', { name: rxExact('Ouvrir la fiche') }).click();
  await antor.waitForURL(rx(`/fiche/${aldric}`));
  const retour = antor.getByRole('link', { name: rxExact('Retour à la battle map') }).or(antor.getByRole('button', { name: rxExact('Retour à la battle map') })).first();
  await retour.waitFor();
  await antor.screenshot({ path: '/tmp/battlemap-annexe-e9-retour.png' });
  await retour.click();
  await antor.waitForURL(rx(`/cartes/${c}/jeu`));
  await fiche(antor).waitFor();
  assert.equal(await zoom(antor), vu, 'même zoom');
  assert.equal(await panneau(antor).count(), 0, 'panneau fermé');
  // the same pion is still the selected one: « Fiche » opens Maître Aldric's sheet without a new click
  await fiche(antor).click();
  await panneau(antor).getByRole('heading', { name: 'Maître Aldric', level: 2 }).waitFor();
  await antor.screenshot({ path: '/tmp/battlemap-annexe-retour.png' });
});

test('P-44 le retour du navigateur depuis la fiche entière rend le même zoom, le pion sélectionné, le panneau fermé', opts, async () => {
  const c = await table('Retour navigateur');
  await ouvrir(antor, c);
  await clic(antor, 15, 10);
  await fiche(antor).waitFor();
  await zoomer(antor);
  const vu = await zoom(antor);
  await fiche(antor).click();
  await panneau(antor).getByRole('button', { name: rxExact('Ouvrir la fiche') }).click();
  await antor.waitForURL(rx(`/fiche/${aldric}`));
  await antor.getByRole('heading', { name: 'Maître Aldric', level: 1 }).waitFor();
  await antor.goBack();
  await antor.waitForURL(rx(`/cartes/${c}/jeu`));
  await fiche(antor).waitFor();
  assert.equal(await zoom(antor), vu, 'même zoom au retour du navigateur');
  assert.equal(await panneau(antor).count(), 0, 'panneau fermé au retour du navigateur');
});

test('P-44 le retour tient après un rechargement de la fiche entière : « Retour à la battle map » rend zoom et pion', opts, async () => {
  const c = await table('Rechargement');
  await ouvrir(antor, c);
  await clic(antor, 15, 10);
  await fiche(antor).waitFor();
  await zoomer(antor);
  await zoomer(antor);
  const vu = await zoom(antor);
  await fiche(antor).click();
  await panneau(antor).getByRole('button', { name: rxExact('Ouvrir la fiche') }).click();
  await antor.waitForURL(rx(`/fiche/${aldric}`));
  await antor.waitForURL(rx('/personnage/maitre-aldric'));
  await antor.getByRole('link', { name: rxExact('Retour à la battle map') }).or(antor.getByRole('button', { name: rxExact('Retour à la battle map') })).first().waitFor();
  await antor.reload();
  await antor.getByRole('heading', { name: 'Maître Aldric', level: 1 }).waitFor();
  await attendre(antor);
  const retour = antor.getByRole('link', { name: rxExact('Retour à la battle map') }).or(antor.getByRole('button', { name: rxExact('Retour à la battle map') })).first();
  await retour.waitFor();
  await retour.click();
  await antor.waitForURL(rx(`/cartes/${c}/jeu`));
  await fiche(antor).waitFor();
  assert.equal(await zoom(antor), vu, 'même zoom après rechargement');
  assert.equal(await panneau(antor).count(), 0);
});

test('E-29 un pion sans fiche lisible n’a pas « Fiche » ; un pion dont la fiche est sans section lisible à la joueuse non plus', opts, async () => {
  const c = await table('Sans fiche', [{ type: 'ajouter_pion', id: 'fan', nom: 'Spectre', x: 11, y: 10, fiche_id: String(fantome) }]);
  await ouvrir(antor, c);
  await clic(antor, 19, 10);
  await antor.getByText('Passant, case 19, 10').first().waitFor();
  await antor.getByText('Passant', { exact: true }).first().waitFor();
  assert.equal(await fiche(antor).count(), 0, 'Passant n’a pas de fiche');
  await ouvrir(lea, c);
  await clic(lea, 11, 10);
  await lea.getByText('Spectre', { exact: true }).first().waitFor();
  assert.equal(await fiche(lea).count(), 0, 'Léa ne lit aucune section du Spectre');
  assert.equal(await panneau(lea).count(), 0);
});

test('E-43 Léa : « Fiche » ouvre la fiche sans aucun bloc MJ, la joueuse sélectionne comme le MJ', opts, async () => {
  const c = await table('Joueuse');
  await ouvrir(lea, c);
  await clic(lea, 15, 10);
  await fiche(lea).waitFor();
  assert.equal(await panneau(lea).count(), 0);
  await fiche(lea).click();
  await panneau(lea).getByRole('heading', { name: 'Maître Aldric', level: 2 }).waitFor();
  const t = await texte(lea);
  assert.ok(t.includes('Il vit au'), 'la joueuse lit le texte public');
  assert.ok(!t.includes('Secret du MJ'), 'aucun bloc MJ pour la joueuse');
  await lea.screenshot({ path: '/tmp/battlemap-annexe-lea.png' });
});

test('E-44 `/` sur la battle map ouvre la fiche choisie dans E-43, la carte reste là', opts, async () => {
  const c = await table('Ouverture rapide');
  await ouvrir(antor, c);
  await antor.keyboard.press('/');
  await antor.keyboard.type('Port Brumeux');
  const ligne = antor.getByRole('option', { name: /^Port Brumeux/ }).first();
  await ligne.waitFor();
  await ligne.click();
  await panneau(antor).getByRole('heading', { name: 'Port Brumeux', level: 2 }).waitFor();
  assert.ok((await texte(antor)).includes('Un port de sel et de brume.'));
  assert.ok(antor.url().endsWith('/jeu'), 'on reste sur la battle map');
});

test('E-43 erreur : « Impossible de charger la fiche. » puis « Réessayer » lit la fiche ; fiche inconnue : « Introuvable. »', opts, async () => {
  const c = await table('Erreurs');
  await ouvrir(antor, c);
  await clic(antor, 15, 10);
  await fiche(antor).waitFor();
  let echoue = true;
  await antor.route(new RegExp(`/api/univers/[^/]+/fiches/${aldric}(\\?|$)`), (r: Any) => (echoue ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"x"}' }) : r.continue()));
  await fiche(antor).click();
  await panneau(antor).getByText('Impossible de charger la fiche.').waitFor();
  echoue = false;
  await panneau(antor).getByRole('button', { name: rxExact('Réessayer') }).click();
  await panneau(antor).getByRole('heading', { name: 'Maître Aldric', level: 2 }).waitFor();
  await antor.screenshot({ path: '/tmp/battlemap-annexe-reessai.png' });

  await antor.unroute(new RegExp(`/api/univers/[^/]+/fiches/${aldric}(\\?|$)`));
  await antor.route(new RegExp(`/api/univers/[^/]+/fiches/${aldric}(\\?|$)`), (r: Any) => r.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"introuvable"}' }));
  await panneau(antor).getByRole('button', { name: rxExact('Fermer') }).click();
  await panneau(antor).waitFor({ state: 'detached' });
  await fiche(antor).click();
  await panneau(antor).getByText('Introuvable.').waitFor();
});
