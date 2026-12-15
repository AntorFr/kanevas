// ecrans: administration, bibliotheque-agentique
// Ensemble screen tests of kanevas-agentique-livres (E-39, entry of E-5, P-39 steps 1-2, B-146), written from the fiche,
// docs/parcours.md, docs/ecrans.md (E-39) and docs/maquettes/e39-bibliotheque-agentique.html only.
// What the route answers is proved in src/routes/agentique-livres-ensemble-besoin.test.ts; here: what the user sees.
// Real server in stub mode + real Chromium. Screenshots: $E2E_SHOTS or the OS temp dir.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import { type Any, attendre, connecte, launch, skipBrowser, startServer, texte, type Server } from './harnais.test.js';

let srv: Server;
let browser: Any;
const SHOTS = process.env.E2E_SHOTS ?? join(tmpdir(), 'kanevas-e2e-shots');
const LISTE = '/api/instance/agentique/elements';
const BASE_TEXTE = 'Tu réponds toujours en français, brièvement.';

before(async () => {
  if (skipBrowser) return;
  mkdirSync(SHOTS, { recursive: true });
  srv = await startServer();
  browser = await launch();
  // A universe so that antor is a GM and lea a player (neither is the instance administrator).
  for (const c of ['Léa', 'Mira', 'Admin']) await connecte(browser, srv.base, c); // the accounts exist once they have signed in
  const antor = (await connecte(browser, srv.base, 'antor')).page;
  const r = await antor.request.fetch(`${srv.base}/api/univers`, { method: 'POST', data: { nom: 'Lame' } });
  const U = (await r.json()).id;
  await antor.request.fetch(`${srv.base}/api/univers/${U}/membres`, { method: 'POST', data: { username: 'lea', role: 'joueur' } });
});
after(async () => {
  await browser?.close();
  srv?.stop();
});

async function ouvrir(page: Any): Promise<void> {
  const rep = page.waitForResponse((x: Any) => x.url().endsWith(LISTE) && x.request().method() === 'GET');
  await page.goto('/administration/bibliotheque');
  await rep;
  await page.getByText('Instruction de base', { exact: true }).first().waitFor();
}
const ligne = (page: Any, nom: string) => page.getByRole('row', { name: new RegExp(nom) });
const filtre = (page: Any, nom: string) => page.locator('button, [role=radio], [role=tab]').filter({ hasText: new RegExp(`^${nom}$`) }).first();

describe('E-39 bibliothèque agentique : l’administrateur', { skip: skipBrowser }, () => {
  test('depuis E-5, l’entrée « Bibliothèque agentique » mène à E-39 : deux lignes livrées, Partout et Là où l’outil Galaxie est activé', async () => {
    const { page } = await connecte(browser, srv.base, 'admin');
    await page.goto('/administration');
    await attendre(page);
    const rep = page.waitForResponse((x: Any) => x.url().endsWith(LISTE) && x.request().method() === 'GET');
    await page.getByRole('link', { name: /Bibliothèque agentique/ }).first().click();
    await rep;
    await page.getByText('Instruction de base', { exact: true }).first().waitFor();
    assert.match(page.url(), /\/administration\/bibliotheque$/);
    await page.getByRole('heading', { name: 'Bibliothèque agentique' }).waitFor();
    const base = ligne(page, 'Instruction de base');
    for (const t of ['Instruction', 'Livré', 'Globale', 'Partout']) assert.ok(await base.getByText(t, { exact: true }).count() > 0, `base : ${t}`);
    const skill = ligne(page, 'Trajet dans la galaxie');
    for (const t of ['Skill', 'Livré', 'Non globale']) assert.ok(await skill.getByText(t, { exact: true }).count() > 0, `skill : ${t}`);
    assert.match(await skill.innerText(), /Là où l.outil .?Galaxie.? est activé/);
    const t = await texte(page);
    assert.match(t, /L'ajout, la modification et l'import se font par l'API ou le MCP\./);
    assert.match(t, /Instance\s+Administration\s+Bibliothèque agentique\s+(?:AD\s+admin\s+)?Bibliothèque agentique/);
    for (const interdit of ['Ajouter', 'Importer', 'Modifier', 'Retirer', 'Supprimer']) {
      assert.equal(await page.getByRole('button', { name: new RegExp(`^${interdit}`) }).count(), 0, `aucun bouton « ${interdit} »`);
    }
    await page.screenshot({ path: join(SHOTS, 'e39-liste.png') });
  });

  for (const [theme, largeur] of [['light', 1280], ['dark', 1280], ['light', 390], ['dark', 390]] as const) {
    test(`E-39 (${theme}, ${largeur} px) : le corps de base et celui de la skill s’ouvrent, « Livré avec le produit »`, async () => {
      const { page: p0 } = await connecte(browser, srv.base, 'admin');
      const ctx = await browser.newContext({ storageState: await p0.context().storageState(), colorScheme: theme, baseURL: srv.base, viewport: { width: largeur, height: 844 } });
      const page = await ctx.newPage();
      page.setDefaultTimeout(30000);
      await ouvrir(page);
      const det = page.waitForResponse((x: Any) => decodeURIComponent(x.url()).endsWith(`${LISTE}/livre:base`));
      await page.getByText('Instruction de base', { exact: true }).first().click();
      await det;
      await page.getByText(BASE_TEXTE).first().waitFor();
      assert.match(await texte(page), /Livré avec le produit/);
      await page.screenshot({ path: join(SHOTS, `e39-base-${theme}-${largeur}.png`) });
      const det2 = page.waitForResponse((x: Any) => decodeURIComponent(x.url()).includes(`${LISTE}/livre:`) && !decodeURIComponent(x.url()).endsWith('livre:base'));
      await page.getByText('Trajet dans la galaxie', { exact: true }).first().click();
      await det2;
      await page.getByText(/swn_galaxie_trajet/).first().waitFor();
      assert.match(await texte(page), /Livré avec le produit/);
      const debord = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert.equal(debord, false, 'aucun débordement horizontal de la page');
      await page.screenshot({ path: join(SHOTS, `e39-skill-${theme}-${largeur}.png`) });
      await ctx.close();
    });
  }

  test('filtres : « Ajouté » sans rien d’ajouté → « Aucun élément ajouté. » ; « Agent » → « Aucun élément ne correspond. » ; « Livré » garde les deux', async () => {
    const { page } = await connecte(browser, srv.base, 'admin');
    await ouvrir(page);
    await filtre(page, 'Ajouté').click();
    await page.getByText('Aucun élément ajouté.').first().waitFor();
    await filtre(page, 'Livré').click();
    await page.getByText('Trajet dans la galaxie', { exact: true }).first().waitFor();
    assert.ok(await page.getByText('Instruction de base', { exact: true }).count() > 0);
    await filtre(page, 'Toute origine').click();
    await filtre(page, 'Agent').click();
    await page.getByText('Aucun élément ne correspond.').first().waitFor();
    assert.equal(await page.getByText('Instruction de base', { exact: true }).count(), 0);
    await page.screenshot({ path: join(SHOTS, 'e39-filtres.png') });
  });

  test('états : « Chargement de la bibliothèque… » puis, la route en échec, « Impossible de charger la bibliothèque. » et « Réessayer » qui recharge', async () => {
    const { page } = await connecte(browser, srv.base, 'admin');
    let echec = true;
    let liberer!: () => void;
    const porte = new Promise<void>((r) => (liberer = r));
    await page.route(`**${LISTE}`, async (route: Any) => {
      await porte;
      if (echec) await route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"x"}' });
      else await route.continue();
    });
    await page.goto('/administration/bibliotheque');
    await page.getByText('Chargement de la bibliothèque…').first().waitFor();
    await page.screenshot({ path: join(SHOTS, 'e39-chargement.png') });
    liberer();
    await page.getByText('Impossible de charger la bibliothèque.').first().waitFor();
    assert.equal(await page.getByText('Instruction de base', { exact: true }).count(), 0);
    await page.screenshot({ path: join(SHOTS, 'e39-erreur.png') });
    echec = false;
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await page.getByText('Instruction de base', { exact: true }).first().waitFor();
    assert.equal(await page.getByText('Impossible de charger la bibliothèque.').count(), 0);
  });

  test('états du panneau : le détail en échec → « Impossible de charger l’élément. » avec « Réessayer », la liste reste', async () => {
    const { page } = await connecte(browser, srv.base, 'admin');
    await ouvrir(page);
    await page.route(/\/elements\/livre(:|%3A)base$/, (route: Any) => route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"x"}' }));
    await page.getByText('Instruction de base', { exact: true }).first().click();
    await page.getByText(/Impossible de charger l.élément\./).first().waitFor();
    assert.ok(await page.getByText('Trajet dans la galaxie', { exact: true }).count() > 0, 'la liste reste');
    await page.unroute(/\/elements\/livre(:|%3A)base$/);
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await page.getByText(BASE_TEXTE).first().waitFor();
  });
});

describe('E-39 bibliothèque agentique : tous les autres', { skip: skipBrowser }, () => {
  for (const compte of ['antor', 'Léa', 'mira']) {
    test(`${compte}, qui tape l’adresse, lit « Page introuvable. » et rien de la bibliothèque`, async () => {
      const { page } = await connecte(browser, srv.base, compte);
      await page.goto('/administration/bibliotheque');
      await page.getByText('Page introuvable.').first().waitFor();
      const t = await texte(page);
      for (const absent of ['Instruction de base', 'Trajet dans la galaxie', 'Bibliothèque agentique']) {
        assert.equal(t.includes(absent), false, `${compte} : « ${absent} » absent`);
      }
      await page.screenshot({ path: join(SHOTS, `e39-refus-${compte.normalize('NFD').replace(/[^a-z]/gi, '')}.png`) });
    });
  }

  test('E-5 : l’entrée « Bibliothèque agentique » n’est montrée qu’à l’administrateur', async () => {
    const { page } = await connecte(browser, srv.base, 'antor');
    await page.goto('/');
    await attendre(page);
    assert.equal(await page.getByRole('link', { name: /Bibliothèque agentique/ }).count(), 0);
  });
});

describe('E-39 bibliothèque agentique : maquette et navigation (revérification)', { skip: skipBrowser }, () => {
  test('E-39 : l’en-tête du panneau d’une skill livrée porte les pastilles « Skill », « Livré » et « Non globale »', async () => {
    const { page } = await connecte(browser, srv.base, 'admin');
    await ouvrir(page);
    const det = page.waitForResponse((x: Any) => decodeURIComponent(x.url()).includes(`${LISTE}/livre:`) && !decodeURIComponent(x.url()).endsWith('livre:base'));
    await page.getByText('Trajet dans la galaxie', { exact: true }).first().click();
    await det;
    const panneau = page.locator('[aria-label="Élément Trajet dans la galaxie"]');
    await panneau.getByText(/swn_galaxie_trajet/).first().waitFor();
    // The pills sit in the header of the panel, above the description and the body (maquette e39, l. 46).
    const entete = await page.evaluate(`(() => {
      const el = document.querySelector('[aria-label="Élément Trajet dans la galaxie"]');
      const feuilles = [...el.querySelectorAll('*')].filter((n) => n.children.length === 0);
      const haut = (t) => {
        const n = feuilles.find((f) => (typeof t === 'string' ? f.textContent.trim() === t : t.test(f.textContent)));
        return n ? n.getBoundingClientRect().top : null;
      };
      return { ys: [haut('Skill'), haut('Livré'), haut('Non globale')], corps: haut(/swn_galaxie_trajet/) };
    })()`);
    for (const y of entete.ys) assert.notEqual(y, null, 'les trois pastilles sont dans le panneau');
    for (const y of entete.ys) assert.ok(y < entete.corps, 'chaque pastille est au-dessus du corps');
    await page.screenshot({ path: join(SHOTS, 'e39-panneau-pastilles.png') });
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`E-39 (${theme}, 390 px) : le fil d’Ariane montre « Bibliothèque agentique » en entier, sans troncature`, async () => {
      const { page: p0 } = await connecte(browser, srv.base, 'admin');
      const ctx = await browser.newContext({ storageState: await p0.context().storageState(), colorScheme: theme, baseURL: srv.base, viewport: { width: 390, height: 844 } });
      const page = await ctx.newPage();
      page.setDefaultTimeout(30000);
      await ouvrir(page);
      const ariane = page.getByRole('navigation', { name: 'Fil d’Ariane' });
      const courant = ariane.locator('[aria-current=page]');
      await courant.waitFor();
      assert.equal((await courant.innerText()).trim(), 'Bibliothèque agentique');
      // The current name and its wrappers clip nothing: text-overflow ellipsis or hidden overflow. An ancestor gives way to it (it keeps 8 characters, then ellipses: `.ariane` of the top bar) — « Administration » is 7 px short of its width next to the account.
      const coupes = await page.evaluate(`[...document.querySelectorAll('nav[aria-label="Fil d’Ariane"] [aria-current=page], nav[aria-label="Fil d’Ariane"] [aria-current=page] *')].filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent.trim())`);
      assert.deepEqual(coupes, [], 'aucun élément du nom courant ne coupe son contenu');
      const rendu = await page.evaluate(`(() => { const el = document.querySelector('nav[aria-label="Fil d’Ariane"] [aria-current=page]'); const range = document.createRange(); range.selectNodeContents(el); return { visible: el.clientWidth, texte: range.getBoundingClientRect().width }; })()`);
      assert.ok(rendu.visible + 1 >= rendu.texte, `le texte (${rendu.texte} px) tient dans son élément (${rendu.visible} px)`);
      const r = await courant.boundingBox();
      assert.ok(r.x >= 0 && r.x + r.width <= 390, 'le nom tient dans la largeur de 390 px');
      await page.screenshot({ path: join(SHOTS, `e39-ariane-${theme}-390.png`) });
      await ctx.close();
    });
  }

  test('E-39 : « Bibliothèque agentique » est un sous-item décalé sous « Administration », qui reste marquée', async () => {
    const { page } = await connecte(browser, srv.base, 'admin');
    await page.setViewportSize({ width: 1280, height: 800 });
    await ouvrir(page);
    const parent = page.getByRole('link', { name: 'Administration', exact: true }).first();
    const sous = page.getByRole('link', { name: 'Bibliothèque agentique', exact: true }).first();
    await sous.waitFor();
    assert.equal(await sous.getAttribute('aria-current'), 'page', 'le sous-item est la page courante');
    assert.notEqual(await parent.getAttribute('aria-current'), null, '« Administration » reste marquée sur E-39');
    const bp = await parent.boundingBox();
    const bs = await sous.boundingBox();
    assert.ok(bs.y > bp.y, 'le sous-item est sous « Administration »');
    const dx = await page.evaluate(`(() => {
      const gauche = (s) => {
        const a = [...document.querySelectorAll('a')].find((n) => n.textContent.trim() === s);
        const w = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
        const r = document.createRange();
        r.selectNodeContents(w.nextNode());
        return r.getBoundingClientRect().left;
      };
      return gauche('Bibliothèque agentique') - gauche('Administration');
    })()`);
    assert.ok(dx >= 8, `le texte du sous-item est en retrait d’au moins 8 px (obtenu ${dx})`);
    await page.screenshot({ path: join(SHOTS, 'e39-sous-item.png') });
  });
});
