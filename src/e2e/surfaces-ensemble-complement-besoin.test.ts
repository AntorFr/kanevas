// ecrans: cartes, carte
// sujet: cadre
// Complement of the ensemble tests of kanevas-navigation-univers-surfaces, written from docs/ecrans.md
// (« Screen details for `kanevas-navigation-univers-surfaces` »: the mode control, « Commandes », the matrix), never from the diff.
// Stub mode, real server, real Chromium.
//
// TEST PLAN
//   B-169 nominal  : E-28 at 1280 px, Antor: the row holds « Annuler » and « Rétablir »; « Commandes » holds « Raccourcis », « Taille de la carte… », « Visible des joueurs »
//   B-169 bords    : the arrow keys move between « Préparer » and « Jouer » as in any radio group
//   B-172 nominal  : E-29 at 390 px, Antor: « Commandes » holds the mode control, « Réinitialiser la table… », « Ouvrir l’écran joueurs », « Copier l’adresse »
//   B-172 exclusion: E-29 at 390 px, Léa: nothing to fold, so no « Commandes » button and no « Panneau »; the assistant is the only command
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { type Any, attendre, connecte, launch, skipBrowser, startServer, type Server } from './harnais.test.js';

describe('Surfaces : compléments du contrôle de modes et du menu « Commandes » (E-28, E-29)', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let antor: Any;
  let lea: Any;
  let uid = 0;
  let carte = 0;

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
        const r = await antor.request.put(`/api/systemes/${sid}/outils/battlemap/${outil}/${c}`, { data: d });
        assert.ok(r.status() < 300, `${outil} ${c}: ${r.status()}`);
      }
    }
    const bm = `/api/univers/${uid}/outils/battlemap`;
    const c = await antor.request.post(`${bm}/cartes`, { data: { titre: 'Station Orak', largeur: 30, hauteur: 20 } });
    assert.equal(c.status(), 201);
    carte = ((await c.json()) as Any).id;
    const doc = (await (await antor.request.get(`${bm}/cartes/${carte}`)).json()) as Any;
    const v = await antor.request.patch(`${bm}/cartes/${carte}`, { data: { version: doc.version, visible: true } });
    assert.equal(v.status(), 200, 'carte visible aux joueurs');
  }, { timeout: 240000 });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  const editeur = () => `/univers/${uid}/outils/battlemap/cartes/${carte}`;
  const ouvrir = async (page: Any, chemin: string) => {
    await page.goto(chemin);
    await page.getByLabel('Carte', { exact: true }).waitFor();
    await attendre(page);
  };

  it('E-28 · 1280 px : la rangée porte « Annuler » et « Rétablir », « Commandes » porte « Raccourcis », « Taille de la carte… » et « Visible des joueurs »', async () => {
    await antor.setViewportSize({ width: 1280, height: 800 });
    await ouvrir(antor, editeur());
    const rangee = antor.locator('.commandes');
    assert.equal(await rangee.getByRole('button', { name: 'Annuler' }).count(), 1);
    assert.equal(await rangee.getByRole('button', { name: 'Rétablir' }).count(), 1);
    await rangee.getByRole('button', { name: 'Commandes' }).click();
    const menu = antor.getByRole('menu');
    await menu.waitFor();
    const texte = ((await menu.innerText()) as string).replace(/\s+/g, ' ');
    assert.match(texte, /Raccourcis/);
    assert.match(texte, /Taille de la carte…/);
    assert.match(texte, /Visible des joueurs/);
    await antor.keyboard.press('Escape');
  });

  it('B-169 · les flèches passent de « Préparer » à « Jouer » dans le contrôle de modes, comme dans tout groupe de boutons radio', async () => {
    await antor.setViewportSize({ width: 1280, height: 800 });
    await ouvrir(antor, editeur());
    const groupe = antor.getByRole('radiogroup', { name: /Mode de l.outil/ });
    await groupe.getByRole('radio', { name: 'Préparer' }).focus();
    await antor.keyboard.press('ArrowRight');
    const jouer = groupe.getByRole('radio', { name: 'Jouer' });
    assert.equal(await jouer.evaluate((e: HTMLElement) => e === document.activeElement), true, '« Jouer » a le focus');
  });

  it('B-172 · 390 px, E-29, Antor : « Commandes » porte le contrôle de modes, « Réinitialiser la table… », « Ouvrir l’écran joueurs » et « Copier l’adresse »', async () => {
    await antor.setViewportSize({ width: 390, height: 800 });
    await ouvrir(antor, `${editeur()}/jeu`);
    await antor.locator('.commandes').getByRole('button', { name: 'Commandes' }).click();
    const menu = antor.getByRole('menu');
    await menu.waitFor();
    assert.equal(await menu.getByRole('radio', { name: 'Préparer' }).count(), 1);
    assert.equal(await menu.getByRole('radio', { name: 'Jouer' }).count(), 1);
    const texte = ((await menu.innerText()) as string).replace(/\s+/g, ' ');
    assert.match(texte, /Réinitialiser la table…/);
    assert.match(texte, /Ouvrir l’écran joueurs/);
    assert.match(texte, /Copier l’adresse/);
    await antor.keyboard.press('Escape');
  });

  it('B-172 · 390 px, E-29, Léa : ni « Commandes » ni « Panneau », l’assistant est la seule commande', async () => {
    await lea.setViewportSize({ width: 390, height: 800 });
    await ouvrir(lea, `${editeur()}/jeu`);
    assert.equal(await lea.getByRole('button', { name: 'Commandes' }).count(), 0);
    assert.equal(await lea.getByRole('button', { name: 'Panneau' }).count(), 0);
    const visibles = await lea.locator('.commandes').evaluate((e: HTMLElement) => [...e.querySelectorAll('button, [role="radio"], a')].filter((b) => (b as HTMLElement).offsetParent !== null).map((b) => `${b.getAttribute('aria-label') ?? ''}|${(b.textContent ?? '').trim()}`));
    assert.equal(visibles.length, 1, `commandes visibles : ${visibles.join(' ; ')}`);
    assert.match(visibles[0], /Demander à Kanevas/);
  });
});
