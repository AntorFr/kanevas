// ecrans: systemes, systeme, parametres
// kanevas-outils-sans-systeme-creer-systeme (B-sans-systeme-3, E-16): what the user sees of « Créer un système ». The rights
// are proved through the routes (src/routes/systemes-responsable-revue.test.ts).
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';

import { type Any, attendre, connecte, launch, rx, startServer, texte, type Server } from './harnais.test.js';

const opts = { timeout: 90000 };

describe('créer un système depuis « Systèmes de jeu »', { timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let antor: Any;
  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
    browser = await launch();
    antor = (await connecte(browser, srv.base, 'Antor')).page;
  }, { timeout: 180000 });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  const bouton = () => antor.getByRole('button', { name: 'Créer un système', exact: true });
  const fenetre = () => antor.getByRole('dialog', { name: 'Créer un système de jeu' });
  const champ = () => fenetre().getByLabel('Nom du système');
  const valider = () => fenetre().getByRole('button', { name: 'Créer le système' });
  const lire = async (url: string) => JSON.parse(await (await antor.request.get(srv.base + url)).text());
  const aller = async (url = '/systemes') => {
    await antor.goto(url);
    await antor.getByRole('heading', { level: 1 }).waitFor();
    await attendre(antor);
  };
  const ouvrir = async () => {
    await aller();
    await bouton().click();
    await fenetre().waitFor();
  };

  test('E-16 : la fenêtre s’ouvre champ actif, avec sa note ; nom vide, trop long ou pris est dit sous le champ, saisie gardée', opts, async () => {
    await ouvrir();
    assert.equal(await champ().evaluate((e: Any) => e === e.ownerDocument.activeElement), true);
    await fenetre().getByText(rx('Il ne sera rattaché à aucun univers')).waitFor();
    await valider().click();
    await fenetre().getByText('Erreur : Le nom est obligatoire.').waitFor();
    await champ().fill('x'.repeat(81));
    await fenetre().getByText('Erreur : 80 caractères au plus.').waitFor();
    await valider().click();
    assert.equal(await champ().inputValue(), 'x'.repeat(81));
    await champ().fill('CoF Mini');
    await valider().click();
    await fenetre().getByText('Erreur : Un système porte déjà ce nom.').waitFor();
    assert.equal(await champ().inputValue(), 'CoF Mini');
  });

  test('E-16 : panne et perte du droit sont dites dans la fenêtre, saisie gardée ; « Création… » pendant la requête', opts, async () => {
    await ouvrir();
    await champ().fill('Cendres');
    let statut = 500;
    let lacher: () => void = () => {};
    const retenue = new Promise<void>((ok) => { lacher = ok; });
    await antor.route('**/api/systemes', async (route: Any) => {
      if (route.request().method() !== 'POST') return route.fallback();
      if (statut === 500) await retenue;
      await route.fulfill({ status: statut, contentType: 'application/json', body: JSON.stringify({ message: 'x' }) });
    });
    try {
      await valider().click();
      const enCours = fenetre().getByRole('button', { name: 'Création…' });
      await enCours.waitFor();
      assert.equal(await enCours.isDisabled(), true);
      await antor.keyboard.press('Escape');
      assert.equal(await fenetre().count(), 1);
      lacher();
      await fenetre().getByRole('alert').getByText(rx('L’action n’a pas abouti. Réessayez.')).waitFor();
      assert.equal(await champ().inputValue(), 'Cendres');
      statut = 403;
      await valider().click();
      await fenetre().getByRole('alert').getByText(rx('Vous n’êtes plus MJ d’aucun univers : vous ne pouvez pas créer de système.')).waitFor();
      assert.equal(await champ().inputValue(), 'Cendres');
    } finally {
      lacher();
      await antor.unroute('**/api/systemes');
    }
  });

  test('E-16 : connexion perdue, « Créer le système » est désactivé et la saisie reste', opts, async () => {
    await ouvrir();
    await champ().fill('Hors ligne');
    await antor.context().setOffline(true);
    try {
      await antor.evaluate(() => (globalThis as Any).dispatchEvent(new Event('offline')));
      await antor.getByText(/Connexion perdue/).first().waitFor();
      assert.equal(await valider().isDisabled() || (await valider().getAttribute('aria-disabled')) === 'true', true);
      assert.equal(await champ().inputValue(), 'Hors ligne');
    } finally {
      await antor.context().setOffline(false);
    }
  });

  test('créer « Dés & Dragons » : fenêtre fermée, message, carte « 0 univers » et « Lecture seule » ; aucun univers ne change ; la carte s’ouvre', opts, async () => {
    const liste = async () => {
      const u = await lire('/api/univers');
      const ids = ((u.univers ?? u) as Any[]).map((x) => x.id);
      return Promise.all(ids.map(async (id) => [id, (await lire(`/api/univers/${id}`)).systeme?.id ?? null]));
    };
    const avant = await liste();
    await ouvrir();
    await champ().fill('Dés & Dragons');
    await champ().press('Enter');
    await antor.getByText(rx('« Dés & Dragons » créé')).waitFor();
    await fenetre().waitFor({ state: 'hidden' });
    const carte = antor.getByRole('article').filter({ hasText: 'Dés & Dragons' });
    await carte.getByText('Utilisé par 0 univers').waitFor();
    await carte.getByText('Lecture seule').waitFor();
    assert.equal(await bouton().evaluate((e: Any) => e === e.ownerDocument.activeElement), true, 'le focus revient au bouton');
    assert.deepEqual(await liste(), avant);

    await carte.getByRole('link', { name: 'Dés & Dragons' }).click();
    await antor.getByRole('heading', { level: 1, name: 'Dés & Dragons' }).waitFor();
    await attendre(antor);
    const page = await texte(antor);
    assert.match(page, /utilisé par 0 univers/i);
    assert.match(page, /Lecture seule/);
    assert.doesNotMatch(page, /Page introuvable|Vos univers\n|Nouvel élément|Membres|Paramètres/);
  });

  test('E-14 : le panneau « Système de jeu » propose le système créé, sans l’avoir rattaché', opts, async () => {
    const u = await lire('/api/univers');
    const lame = ((u.univers ?? u) as Any[]).find((x) => x.nom === "Lame d'Ébène");
    await aller(`/univers/${lame.id}/parametres`);
    await antor.locator('option', { hasText: 'Dés & Dragons' }).first().waitFor({ state: 'attached' });
    assert.notEqual((await lire(`/api/univers/${lame.id}`)).systeme?.nom, 'Dés & Dragons');
  });

  test('E-16 vide : le MJ lit « Créez-en un… », avec le bouton et « Mes univers »', opts, async () => {
    await antor.route('**/api/systemes', (route: Any) =>
      route.request().method() === 'GET' ? route.fulfill({ contentType: 'application/json', body: '[]' }) : route.fallback());
    try {
      await aller();
      await antor.getByText(rx('Créez-en un, puis rattachez-le depuis les paramètres d’un univers que vous menez.')).waitFor();
      assert.equal(await bouton().count(), 1);
      assert.equal(await antor.getByRole('main').getByRole('link', { name: 'Mes univers' }).count(), 1);
    } finally {
      await antor.unroute('**/api/systemes');
    }
  });

  test('à 390 px, le bouton, la fenêtre et la carte d’un nom de 80 caractères tiennent sans défilement horizontal', opts, async () => {
    await antor.setViewportSize({ width: 390, height: 760 });
    try {
      const debord = () => antor.evaluate(() => {
        const d = (globalThis as Any).document.documentElement;
        return d.scrollWidth - d.clientWidth;
      });
      await ouvrir();
      for (const cible of [champ(), valider(), fenetre().getByRole('button', { name: 'Annuler' })]) {
        const b = await cible.boundingBox();
        assert.ok(b.x >= 0 && b.x + b.width <= 390, `hors écran : ${b.x} + ${b.width}`);
      }
      assert.ok((await debord()) <= 0);
      await champ().fill('W'.repeat(80));
      await valider().click();
      await fenetre().waitFor({ state: 'hidden' });
      await antor.getByRole('link', { name: 'W'.repeat(80) }).waitFor();
      await attendre(antor);
      assert.ok((await debord()) <= 0);
    } finally {
      await antor.setViewportSize({ width: 1280, height: 720 });
    }
  });

  test('une joueuse n’a pas « Créer un système »', opts, async () => {
    const { page: lea, ctx } = await connecte(browser, srv.base, 'Léa');
    try {
      await lea.goto('/systemes');
      await lea.getByRole('article').first().waitFor();
      await attendre(lea);
      assert.equal(await lea.getByRole('button', { name: 'Créer un système' }).count(), 0);
    } finally {
      await ctx.close();
    }
  });
});
