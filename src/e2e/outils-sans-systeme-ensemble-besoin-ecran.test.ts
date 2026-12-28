// ecrans: systemes, parametres, jetons, cartes
// kanevas-outils-sans-systeme, from the need alone (verification): the exit criterion on screen — Antor creates a system from
// « Systèmes de jeu », enables the battle map tools in a universe without a game system, creates a token limited to it with
// Génération and Cartes while Galaxie is greyed with its reason, and the token uses them. The effects are proved at their doors
// (src/routes/outils-sans-systeme-ensemble-besoin.test.ts).
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import { type Any, attendre, connecte, launch, rx, rxExact, startServer, type Server } from './harnais.test.js';

const opts = { timeout: 180000 };
const CAP = join(tmpdir(), 'captures-outils-sans-systeme');
mkdirSync(CAP, { recursive: true });

describe('outils sans système, de bout en bout', { timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let antor: Any;
  let brume: number;
  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
    browser = await launch();
    antor = (await connecte(browser, srv.base, 'Antor')).page;
    const r = await antor.request.post(srv.base + '/api/univers', { data: { nom: 'Brume' } });
    assert.equal(r.status(), 201, await r.text());
    brume = (await r.json()).id;
  }, { timeout: 180000 });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  const aller = async (url: string) => {
    await antor.goto(url);
    await antor.getByRole('heading', { level: 1 }).first().waitFor();
    await attendre(antor);
  };
  const sansDefilement = () => antor.evaluate(() => (globalThis as Any).document.documentElement.scrollWidth <= (globalThis as Any).innerWidth);

  test('E-16 : « Créer un système » ; la carte « Dés & Dragons » est là, « 0 univers », « Lecture seule », et s’ouvre', opts, async () => {
    await aller('/systemes');
    await antor.getByRole('button', { name: rxExact('Créer un système') }).click();
    const d = antor.getByRole('dialog', { name: 'Créer un système de jeu' });
    await d.getByLabel('Nom du système').fill('Dés & Dragons');
    await d.getByRole('button', { name: rxExact('Créer le système') }).click();
    await d.waitFor({ state: 'hidden' });
    await antor.getByText(rx('« Dés & Dragons » créé')).waitFor();
    const carte = antor.getByRole('listitem').filter({ hasText: 'Dés & Dragons' });
    await carte.getByText('Utilisé par 0 univers').waitFor();
    await carte.getByText('Lecture seule').waitFor();
    await antor.screenshot({ path: `${CAP}/systeme-cree.png` });
    await antor.setViewportSize({ width: 390, height: 800 });
    assert.equal(await sansDefilement(), true, 'E-16 à 390 px');
    await antor.screenshot({ path: `${CAP}/systemes-390.png` });
    await antor.setViewportSize({ width: 1280, height: 800 });
    await carte.getByRole('link', { name: rx('Dés & Dragons') }).click();
    await antor.waitForURL(/\/systemes\/\d+/);
    await antor.getByRole('heading', { level: 1, name: rx('Dés & Dragons') }).waitFor();
  });

  const outil = (titre: string) => antor.getByRole('region', { name: titre, exact: true });
  const choisir = async (titre: string, valeur: 'Activé' | 'Désactivé') => {
    const reponse = antor.waitForResponse((r: Any) => r.request().method() === 'PUT' && /\/activation$/.test(r.url()));
    await outil(titre).getByRole('radio', { name: valeur, exact: true }).click();
    return (await reponse).status() as number;
  };

  test('E-20 : un univers sans système propose ses outils sans parler d’un système ; Génération attend Bibliothèque ; « Cartes » sert', opts, async () => {
    await aller(`/univers/${brume}/parametres?onglet=outils`);
    await antor.getByText(rx('Cet univers n’a pas de système de jeu : seuls les outils valables pour tous les jeux sont proposés.')).waitFor();
    for (const t of ['Bibliothèque', 'Génération', 'Cartes']) await outil(t).waitFor();
    for (const t of ['Galaxie', 'Concepteur de vaisseaux']) assert.equal(await outil(t).count(), 0, t);
    assert.equal(await antor.getByText(rx('Suit le système')).count(), 0);
    assert.equal(await antor.getByText(rx('Catalogue du système')).count(), 0);
    assert.equal(await outil('Cartes').getByRole('radio', { name: 'Désactivé', exact: true }).isChecked(), true);

    assert.ok((await choisir('Génération', 'Activé')) >= 400);
    await outil('Génération').getByRole('alert').getByText(rx('Génération demande Bibliothèque : activez-le d\'abord.')).waitFor();
    assert.equal(await outil('Génération').getByRole('radio', { name: 'Désactivé', exact: true }).isChecked(), true);
    await antor.screenshot({ path: `${CAP}/outils-refus.png`, fullPage: true });

    for (const t of ['Bibliothèque', 'Génération', 'Cartes']) {
      assert.ok((await choisir(t, 'Activé')) < 300, t);
      await outil(t).locator('input[type=radio]:checked').locator('xpath=..').getByText('Activé', { exact: true }).waitFor();
    }
    // an overridden setting goes back to the declared default
    const ecrit = () => antor.waitForResponse((r: Any) => r.request().method() === 'PUT' && /\/battlemap\/cartes\/reglages$/.test(r.url()));
    await outil('Cartes').getByRole('button', { name: rx('Remplacer pour l’univers') }).click();
    await outil('Cartes').getByLabel('Taille de case par défaut').fill('90');
    let reponse = ecrit();
    await outil('Cartes').getByRole('button', { name: rxExact('Enregistrer') }).click();
    assert.equal((await reponse).status() < 300, true);
    await outil('Cartes').getByText(rx('Univers · 90')).waitFor();
    reponse = ecrit();
    await outil('Cartes').getByRole('button', { name: rxExact('Revenir à la valeur par défaut') }).click();
    assert.equal((await reponse).status() < 300, true);
    await outil('Cartes').getByText(rx('Par défaut · 70')).waitFor();
    await antor.screenshot({ path: `${CAP}/outils-actives.png`, fullPage: true });
    await antor.setViewportSize({ width: 390, height: 800 });
    assert.equal(await sansDefilement(), true, 'E-20 à 390 px');
    await antor.screenshot({ path: `${CAP}/outils-390.png`, fullPage: true });
    await antor.setViewportSize({ width: 1280, height: 800 });

    await aller(`/univers/${brume}`);
    await antor.getByRole('complementary', { name: 'Barre latérale' }).getByRole('link', { name: rxExact('Cartes') }).click();
    await antor.getByRole('heading', { name: 'Cartes', level: 1 }).waitFor();
    await antor.getByRole('button', { name: rxExact('Nouvelle carte') }).first().click();
    await antor.getByRole('menuitem', { name: rxExact('Carte composée') }).click();
    const d = antor.getByRole('dialog');
    await d.getByLabel(/Nom/).fill('Pont de Brume');
    const creee = antor.waitForResponse((r: Any) => r.request().method() === 'POST' && /\/battlemap\/cartes$/.test(r.url()));
    await d.getByRole('button', { name: rxExact('Créer') }).click();
    assert.equal((await creee).status(), 201);
    await aller(`/univers/${brume}`);
    await antor.getByRole('complementary', { name: 'Barre latérale' }).getByRole('link', { name: rxExact('Cartes') }).click();
    await antor.getByRole('heading', { name: 'Cartes', level: 1 }).waitFor();
    await antor.getByText('Pont de Brume').first().waitFor();
  });

  test('E-23 : « Galaxie » grisée avec sa raison ; le jeton limité à « Brume » porte Génération et Cartes et s’en sert', opts, async () => {
    await aller('/compte/jetons');
    await antor.getByRole('button', { name: 'Créer un jeton' }).first().click();
    await antor.getByLabel('Nom').fill('Script battle map');
    await antor.getByRole('radio', { name: 'Une liste d’univers' }).click();
    const groupe = antor.getByRole('group', { name: 'Ce que le jeton peut faire' });
    const boite = (n: string) => groupe.getByRole('checkbox', { name: new RegExp(`^${n}`) });
    await groupe.getByText(rx('Choisissez d’abord un univers.')).first().waitFor();
    await antor.getByRole('list', { name: /par univers/ }).getByRole('listitem').filter({ hasText: 'Brume' })
      .getByRole('radio', { name: 'Lecture + écriture', exact: true }).click();
    await groupe.getByText('Stars Without Number · Demande un univers qui a un système de jeu.').first().waitFor();
    assert.equal(await boite('Galaxie').getAttribute('aria-disabled'), 'true');
    await boite('Galaxie').click({ force: true });
    assert.equal(await boite('Galaxie').isChecked(), false);
    await groupe.getByRole('checkbox', { name: /^Contenu/ }).uncheck();
    await boite('Génération').check();
    await boite('Cartes').check();
    await groupe.evaluate((e: Any) => e.scrollIntoView({ block: 'start' }));
    await antor.screenshot({ path: `${CAP}/jeton-grise.png` });
    await antor.setViewportSize({ width: 390, height: 800 });
    const dialogue = antor.getByRole('dialog');
    assert.equal(await dialogue.evaluate((e: Any) => e.scrollWidth <= e.clientWidth), true, 'fenêtre de jeton à 390 px');
    await antor.screenshot({ path: `${CAP}/jeton-390.png` });
    await antor.setViewportSize({ width: 1280, height: 800 });

    const reponse = antor.waitForResponse((r: Any) => r.request().method() === 'POST' && /\/api\/compte\/jetons$/.test(r.url()));
    await antor.getByRole('button', { name: rxExact('Créer le jeton') }).click();
    const r = await reponse;
    assert.equal(r.status(), 201);
    const { valeur, jeton } = await r.json();
    assert.deepEqual([...jeton.outils].sort(), ['battlemap/cartes', 'battlemap/generation']);
    await antor.getByText(valeur).first().waitFor();
    await antor.getByRole('button', { name: rx('J’ai copié le jeton') }).click();

    const R = `${srv.base}/api/v1/univers/${brume}/outils/battlemap`;
    const headers = { authorization: `Bearer ${valeur}` };
    const carte = await fetch(`${R}/cartes`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ titre: 'Cale', largeur: 10, hauteur: 10 }) });
    assert.equal(carte.status, 201, await carte.text());
    assert.equal((await fetch(`${R}/lots`, { headers })).status, 200);
  });

  test('E-14 : un système rattaché, l’onglet « Outils » reprend sa forme à trois choix', opts, async () => {
    await aller(`/univers/${brume}/parametres`);
    await antor.getByLabel('Système du catalogue').selectOption({ label: 'Dés & Dragons' });
    const rattache = antor.waitForResponse((r: Any) => r.request().method() === 'PUT' && /\/systeme$/.test(r.url()));
    await antor.getByRole('button', { name: rxExact('Rattacher') }).click();
    assert.equal((await rattache).status(), 204);
    await aller(`/univers/${brume}/parametres?onglet=outils`);
    await outil('Cartes').getByRole('radio', { name: rx('Suit le système') }).waitFor();
    assert.equal(await outil('Cartes').getByRole('radio', { name: 'Activé', exact: true }).isChecked(), true);
    assert.equal(await antor.getByText(rx('n’a pas de système de jeu')).count(), 0);
    await outil('Galaxie').waitFor();
  });

  const poster = async (url: string, data: object) => {
    const r = await antor.request.post(srv.base + url, { data });
    assert.ok(r.status() < 300, `${url} ${r.status()} ${await r.text()}`);
    return r.status() === 204 ? null : r.json();
  };
  // A universe without a game system, and one attached to a system of its own.
  const deuxUnivers = async (sans: string, avec: string) => {
    const lande = (await poster('/api/univers', { nom: sans })).id as number;
    const port = (await poster('/api/univers', { nom: avec })).id as number;
    const sys = (await poster('/api/systemes', { nom: `Système de ${avec}` })).id as number;
    const r = await antor.request.put(`${srv.base}/api/univers/${port}/systeme`, { data: { systemeId: sys } });
    assert.ok(r.status() < 300, await r.text());
    return { lande, port };
  };
  const niveau = (univers: string, valeur: '—' | 'Lecture + écriture') => antor.getByRole('list', { name: /par univers/ })
    .getByRole('listitem').filter({ hasText: univers }).getByRole('radio', { name: valeur, exact: true }).click();
  const cases = () => antor.getByRole('group', { name: 'Ce que le jeton peut faire' });
  const caseDe = (n: string) => cases().getByRole('checkbox', { name: new RegExp(`^${n}`) });
  const nouveauJeton = async (nom: string) => {
    await aller('/compte/jetons');
    await antor.getByRole('button', { name: 'Créer un jeton' }).first().click();
    await antor.getByLabel('Nom').fill(nom);
    await antor.getByRole('radio', { name: 'Une liste d’univers' }).click();
  };
  const grisee = async (n: string) => (await caseDe(n).getAttribute('aria-disabled')) === 'true';

  test('E-16 : un nom déjà pris ou vide est dit sous le champ, la saisie gardée', opts, async () => {
    await aller('/systemes');
    await antor.getByRole('button', { name: rxExact('Créer un système') }).click();
    const d = antor.getByRole('dialog', { name: 'Créer un système de jeu' });
    await d.getByRole('button', { name: rxExact('Créer le système') }).click();
    await d.getByText('Erreur : Le nom est obligatoire.').waitFor();
    await d.getByLabel('Nom du système').fill('CoF Mini');
    await d.getByRole('button', { name: rxExact('Créer le système') }).click();
    await d.getByText('Erreur : Un système porte déjà ce nom.').waitFor();
    assert.equal(await d.getByLabel('Nom du système').inputValue(), 'CoF Mini');
    await antor.screenshot({ path: `${CAP}/systeme-nom-pris.png` });
  });

  test('E-23 : le choix suit les univers cochés ; la case grisée se rejoint au clavier et Espace ne la coche pas', opts, async () => {
    await deuxUnivers('Landegrise', 'Portneuf');
    await nouveauJeton('Suit les univers');
    for (const n of ['Galaxie', 'Génération', 'Cartes']) assert.equal(await grisee(n), true, `sans univers : ${n}`);
    await niveau('Landegrise', 'Lecture + écriture');
    assert.equal(await grisee('Cartes'), false);
    assert.equal(await grisee('Galaxie'), true);
    // Tab reaches the greyed box; Space changes nothing
    await caseDe('Contenu').focus();
    let atteinte = false;
    for (let i = 0; i < 12 && !atteinte; i++) {
      await antor.keyboard.press('Tab');
      atteinte = await caseDe('Galaxie').evaluate((e: Any) => e === e.ownerDocument.activeElement);
    }
    assert.equal(atteinte, true, 'Tab atteint « Galaxie »');
    await antor.keyboard.press('Space');
    assert.equal(await caseDe('Galaxie').isChecked(), false);

    await niveau('Portneuf', 'Lecture + écriture');
    assert.equal(await grisee('Galaxie'), false);
    await caseDe('Galaxie').check();
    await niveau('Portneuf', '—');
    assert.equal(await grisee('Galaxie'), true);
    assert.equal(await caseDe('Galaxie').isChecked(), false, 'retiré : décochée');
    await cases().getByText('Stars Without Number · Demande un univers qui a un système de jeu.').first().waitFor();
    await niveau('Portneuf', 'Lecture + écriture');
    assert.equal(await caseDe('Galaxie').isChecked(), true, 'remis : cochée de nouveau');
  });

  test('E-23 : un refus du serveur montre sa raison sans « Réessayer », saisie gardée ; une panne garde « Impossible d’enregistrer. »', opts, async () => {
    const { lande } = await deuxUnivers('Marnesable', 'Portvieux');
    const mira = (await connecte(browser, srv.base, 'Mira')).page;
    await poster(`/api/univers/${lande}/membres`, { username: 'mira', role: 'mj' });
    await nouveauJeton('Jeton refusé');
    await niveau('Marnesable', 'Lecture + écriture');
    await caseDe('Génération').check();
    await caseDe('Cartes').check();

    await antor.route('**/api/compte/jetons', (route: Any) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
    const dialogue = antor.getByRole('dialog');
    await antor.getByRole('button', { name: rxExact('Créer le jeton') }).click();
    await dialogue.getByText(rx('Impossible d’enregistrer.')).waitFor();
    await dialogue.getByRole('button', { name: rxExact('Réessayer') }).waitFor();
    await antor.unroute('**/api/compte/jetons');

    // the role of GM is lost while the box is open
    const moi = ((await (await mira.request.get(`${srv.base}/api/univers/${lande}/membres`)).json()) as Any);
    const liste = (Array.isArray(moi) ? moi : moi.membres) as Any[];
    const ligne = liste.find((m) => m.username === 'antor');
    const patch = await mira.request.patch(`${srv.base}/api/univers/${lande}/membres/${ligne.compteId ?? ligne.id}`, { data: { role: 'joueur' } });
    assert.ok(patch.status() < 300, await patch.text());
    const reponse = antor.waitForResponse((r: Any) => r.request().method() === 'POST' && /\/api\/compte\/jetons$/.test(r.url()));
    await dialogue.getByRole('button', { name: rxExact('Réessayer') }).click();
    assert.equal((await reponse).status(), 400);
    await dialogue.getByText(rx('Indisponible dans les univers choisis : Génération, Cartes.')).waitFor();
    assert.equal(await dialogue.getByRole('button', { name: rxExact('Réessayer') }).count(), 0);
    assert.equal(await dialogue.getByText(rx('Impossible d’enregistrer.')).count(), 0);
    assert.equal(await antor.getByLabel('Nom').inputValue(), 'Jeton refusé');
    await cases().getByText(rx('Vous n’êtes MJ d’aucun des univers choisis.')).first().waitFor();
    await antor.screenshot({ path: `${CAP}/jeton-refus.png` });
    await mira.context().close();
  });

  test('« Modifier les accès » : un outil porté devenu indisponible reste coché avec sa raison et se décoche', opts, async () => {
    const { port } = await deuxUnivers('Haute-Lune', 'Portlune');
    await poster('/api/compte/jetons', { nom: 'Porte Galaxie', dureeJours: 30, contenu: true, outils: ['swn/galaxie'],
      acces: { tous: false, univers: [{ universId: port, niveau: 'ecriture' }] } });
    await aller('/compte/jetons');
    await antor.getByRole('button', { name: 'Modifier les accès de Porte Galaxie' }).click();
    await niveau('Portlune', '—');
    await niveau('Haute-Lune', 'Lecture + écriture');
    await cases().getByText('Stars Without Number · Demande un univers qui a un système de jeu.').first().waitFor();
    assert.equal(await caseDe('Galaxie').isChecked(), true);
    await antor.screenshot({ path: `${CAP}/jeton-porte.png` });
    await caseDe('Galaxie').click();
    assert.equal(await caseDe('Galaxie').isChecked(), false);
    assert.equal(await grisee('Galaxie'), true);
  });

  test('une joueuse n’a pas « Créer un système »', opts, async () => {
    const lea = (await connecte(browser, srv.base, 'Léa')).page;
    await lea.goto('/systemes');
    await lea.getByRole('heading', { name: 'Systèmes de jeu', level: 1 }).waitFor();
    await attendre(lea);
    assert.equal(await lea.getByRole('button', { name: rxExact('Créer un système') }).count(), 0);
    await lea.context().close();
  });
});
