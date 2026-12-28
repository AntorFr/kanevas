// ecrans: outil
// Browser review of kanevas-personnages-monter-ecran (E-45 levelling), written from the fiche's exit criterion and
// docs/systemes/outils/personnages-monter.md. The writes, guards and verdicts are proved at the route and at the module;
// here, what the person sees. Every character is placed by the test, the seed's two stay for the other files.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { openDb } from '../db/db.js';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const CAPTURES = process.env.CAPTURES_MONTER;

describe('E-45, le passage de niveau dans la fiche', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let marta = 0;
  let n = 0;
  const fichier = join(mkdtempSync(join(tmpdir(), 'kanevas-monter-')), 'k.db');
  const page45 = (id: number) => `/univers/${univers}/outils/swn/personnages/${id}`;
  const API = (id: number) => `/api/univers/${univers}/outils/swn/personnages/${id}`;

  const base = <T>(f: (db: Any) => T): T => {
    const db = openDb(fichier);
    try { return f(db); } finally { db.close(); }
  };
  const compte = (db: Any, u: string) => (db.prepare('SELECT id FROM comptes WHERE username = ?').get(u) as Any).id as number;
  /** A character linked to Léa: Marta's history, renamed, at the levels given. */
  const poser = (niveaux: Any[], xp: number, histoire?: Any) => base((db) => {
    const l = db.prepare('SELECT histoire FROM swn_personnages WHERE id = ?').get(marta) as Any;
    const nom = `Essai ${++n}`;
    const h = histoire ?? { ...JSON.parse(l.histoire), niveaux };
    // Written as is: a level in progress keeps its steps left, which an import would refuse.
    return Number(db.prepare(`INSERT INTO swn_personnages
      (univers_id, cle, compte_id, histoire, etat_jeu, xp, credits, version_reglages, version_catalogue, resultat)
      SELECT univers_id, ?, ?, ?, '{}', ?, credits, version_reglages, version_catalogue, resultat FROM swn_personnages WHERE id = ?`)
      .run(`essai-${n}`, compte(db, 'lea'), JSON.stringify({ ...h, identite: { nom } }), xp, marta).lastInsertRowid);
  });
  const NIVEAU2 = { niveau: 2, talent: { id: 'sportif' }, achats: [{ type: 'competence', id: 'conduite' }], des: [3, 4] };
  const NIVEAU3 = { niveau: 3, achats: [{ type: 'competence', id: 'bagarre' }], des: [2, 5, 6] };

  const ouvre = async (qui: string, id: number, options: Any = {}) => {
    const ctx = await browser.newContext({ baseURL: srv.base, viewport: { width: 834, height: 1100 }, ...options });
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    const ecritures: string[] = [];
    page.on('request', (r: Any) => { if (r.method() !== 'GET' && r.url().includes('/outils/swn/personnages/')) ecritures.push(`${r.method()} ${r.postData()}`); });
    await page.goto('/connexion-bouchon');
    await page.getByRole('button', { name: new RegExp(`^Se connecter en tant que ${qui}$`, 'i') }).click();
    await page.waitForURL((u: Any) => !u.pathname.startsWith('/connexion'));
    await page.goto(page45(id));
    await page.getByRole('heading', { level: 1 }).waitFor();
    return { page, ctx, ecritures };
  };
  const bandeau = (page: Any, niveau: number) => page.getByRole('region', { name: `Passage au niveau ${niveau}` });
  const bouton = (page: Any, nom: string | RegExp) => page.getByRole('button', { name: nom, exact: typeof nom === 'string' });
  const ligne = (page: Any, comp: string) => page.getByRole('list', { name: 'Compétences' }).getByRole('listitem').filter({ has: page.getByRole('button', { name: comp, exact: true }) });
  const capture = async (page: Any, nom: string) => {
    if (!CAPTURES) return;
    mkdirSync(CAPTURES, { recursive: true });
    await page.screenshot({ path: join(CAPTURES, `${nom}.png`), fullPage: true });
  };
  const GESTES = /^(\+1 · |apprendre · |annuler,|Lancer pour moi|Relancer)/;

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: fichier });
    browser = await launch();
    base((db) => {
      univers = (db.prepare('SELECT id FROM univers WHERE nom = ?').get("Éneria d'essai") as Any).id;
      marta = (db.prepare("SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").get() as Any).id;
    });
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Léa passe Marta au niveau 2, achète, annule, rachète, lance ses dés ; Mira relance ; l’annulation rend le niveau 1', async () => {
    const mira = await ouvre('Mira', marta);
    const version = (await (await mira.page.request.get(API(marta))).json()).version;
    const don = await mira.page.request.post(`${API(marta)}/xp`, { data: { ajout: 1, version } });
    assert.equal(don.status(), 200);

    const { page, ctx } = await ouvre('Léa', marta);
    await page.getByText('niveau 2 atteint').waitFor();
    await bouton(page, 'Passer au niveau 2').click();
    const b = bandeau(page, 2);
    await b.waitFor();
    assert.equal(await bouton(page, 'Passer au niveau 2').count(), 0);
    assert.equal(await bouton(page, 'C\'est fini').isDisabled(), true);
    await capture(page, 'a-lancer-clair');

    await bouton(page, /^(\+1|apprendre) · \d pts?, Furtivité$/).click();
    await bouton(page, 'annuler, Furtivité').waitFor();
    await bouton(page, 'annuler, Furtivité').click();
    await bouton(page, 'annuler, Furtivité').waitFor({ state: 'detached' });
    await bouton(page, /^(\+1|apprendre) · \d pts?, Furtivité$/).click();
    await bouton(page, 'annuler, Furtivité').waitFor();

    // Spend until one point is left, then a skill that costs 2 says so and has no button.
    const libres = async () => Number(/(\d+) libres/.exec((await b.innerText()).replace(/\s+/g, ' '))![1]);
    for (const nom of ['Conduite', 'Discrétion', 'Perception', 'Survie', 'Bagarre']) {
      if ((await libres()) <= 1) break;
      const achat = bouton(page, new RegExp(`^(\\+1|apprendre) · 1 pt, ${nom}$`));
      if (await achat.count()) {
        await achat.click();
        await bouton(page, `annuler, ${nom}`).waitFor();
      }
    }
    const chere = page.getByRole('list', { name: 'Compétences' }).getByRole('listitem').filter({ hasText: 'il faut 2 points, il en reste 1' }).first();
    await chere.waitFor();
    assert.equal(await chere.getByRole('button', { name: /^(\+1|apprendre) · / }).count(), 0);

    await bouton(page, 'Lancer pour moi').click();
    await page.getByText(/^\d \+ \d, CON .* = \d+ : /).waitFor();
    await bouton(page, 'Lancer pour moi').waitFor({ state: 'detached' });
    assert.match(await page.getByLabel('Dé 1').inputValue(), /^[1-6]$/);
    assert.match(await page.getByLabel('Dé 2').inputValue(), /^[1-6]$/);
    assert.equal(await bouton(page, 'C\'est fini').isDisabled(), true, 'the talent is left');
    assert.equal(await bouton(page, 'Relancer').count(), 0);
    await capture(page, 'en-cours-clair');
    await page.emulateMedia({ colorScheme: 'dark' });
    await capture(page, 'en-cours-sombre');

    await mira.page.goto(page45(marta));
    await bandeau(mira.page, 2).waitFor();
    await bouton(mira.page, 'Relancer').waitFor();
    await capture(mira.page, 'mj-clair');
    await bouton(mira.page, 'Relancer').click();
    await mira.page.getByRole('tab', { name: 'Journal' }).click();
    await mira.page.getByText('Dés de PV du niveau 2 relancés par le MJ').waitFor();
    await mira.page.getByText('Dés de PV du niveau 2 posés').waitFor();
    await mira.page.getByText('Niveau 2 passé').waitFor();
    await mira.page.getByText('Achat annulé : Furtivité-1').first().waitFor();
    await mira.ctx.close();

    await page.reload();
    await bouton(page, 'Annuler le passage au niveau 2').click();
    await page.getByRole('alertdialog').getByText('Annuler le niveau 2 ? Ses points de vie et ses achats seront effacés.').waitFor();
    await bouton(page, 'Annuler le niveau').click();
    await b.waitFor({ state: 'detached' });
    await page.getByText(/· niveau 1$/).waitFor();
    assert.equal(await bouton(page, /Changer les choix/).count(), 0);
    await ctx.close();
  });

  it('un niveau 3 : bandeau fermé sans aucun geste, rouvert par « Changer les choix », annulé il recule au niveau 2', async () => {
    const id = poser([NIVEAU2, NIVEAU3], 7);
    const { page, ctx } = await ouvre('Léa', id);
    await bouton(page, 'Changer les choix du niveau 3').waitFor();
    assert.equal(await bandeau(page, 3).count(), 0);
    assert.equal(await bouton(page, GESTES).count(), 0);
    assert.equal(await page.getByLabel('Dé 1').count(), 0);
    await bouton(page, 'Changer les choix du niveau 3').click();
    await bandeau(page, 3).waitFor();
    assert.equal(await bandeau(page, 3).getByText('Un talent').count(), 0);
    await bouton(page, 'C\'est fini').click();
    await bandeau(page, 3).waitFor({ state: 'detached' });
    assert.equal(await bouton(page, GESTES).count(), 0);
    await bouton(page, 'Changer les choix du niveau 3').click();
    await bouton(page, 'Annuler le passage au niveau 3').click();
    await bouton(page, 'Annuler le niveau').click();
    await bandeau(page, 2).waitFor();
    await ctx.close();
  });

  it('un dé à 7 et un maximum « 2,5 » disent leurs mots et n’envoient rien', async () => {
    const id = poser([{ niveau: 2 }], 2);
    const { page, ctx, ecritures } = await ouvre('Léa', id);
    await page.getByLabel('Dé 1').fill('7');
    await page.getByLabel('Dé 2').fill('3');
    await page.getByText('Un dé va de 1 à 6.').waitFor();
    await page.getByLabel('Dé 2').press('Enter');
    await bouton(page, 'Saisir le maximum directement').click();
    await page.getByLabel('Maximum').fill('2,5');
    await page.getByText('Saisissez un nombre entier.').waitFor();
    await page.getByLabel('Maximum').press('Enter');
    await page.getByRole('heading', { level: 1 }).click();
    assert.deepEqual(ecritures, []);
    await ctx.close();
  });

  it('une écriture en attente occupe son bouton et aucune seconde ne part ; serveur en échec, « Réessayer »', async () => {
    const id = poser([{ niveau: 2 }], 2);
    const { page, ctx, ecritures } = await ouvre('Léa', id);
    let lacher: () => void = () => {};
    const porte = new Promise<void>((r) => { lacher = r; });
    await page.route('**/actions', async (route: Any) => { await porte; await route.fulfill({ status: 500, body: '{}' }); });
    const achat = bouton(page, /^(\+1|apprendre) · \d pts?, Furtivité$/);
    await achat.click();
    await page.locator('.bouton.achat[aria-disabled="true"] .bouton-attente').waitFor();
    await achat.or(page.locator('.bouton.achat .bouton-attente')).first().click({ force: true });
    assert.equal(await bouton(page, 'Lancer pour moi').isDisabled(), true);
    assert.equal(await bouton(page, 'Annuler le passage au niveau 2').isDisabled(), true);
    lacher();
    await bandeau(page, 2).getByText('Impossible d\'enregistrer ce choix.').waitFor();
    assert.equal(ecritures.length, 1);
    await page.unroute('**/actions');
    await bouton(page, 'Réessayer').click();
    await bouton(page, 'annuler, Furtivité').waitFor();
    assert.equal(await page.getByText('Impossible d\'enregistrer ce choix.').count(), 0);
    await ctx.close();
  });

  it('conflit : « Cette fiche a changé » et « Recharger », le bandeau reste ; lien défait : le refus ferme le bandeau', async () => {
    const id = poser([{ niveau: 2 }], 2);
    const { page, ctx } = await ouvre('Léa', id);
    await bandeau(page, 2).waitFor();
    base((db) => db.prepare('UPDATE swn_personnages SET version = version + 1 WHERE id = ?').run(id));
    await bouton(page, /^(\+1|apprendre) · \d pts?, Furtivité$/).click();
    await page.getByText('Cette fiche a changé').waitFor();
    await bouton(page, 'Recharger').click();
    await page.getByText('Cette fiche a changé').waitFor({ state: 'detached' });
    await bandeau(page, 2).waitFor();
    assert.equal(await bouton(page, 'annuler, Furtivité').count(), 0);

    base((db) => db.prepare('UPDATE swn_personnages SET compte_id = NULL WHERE id = ?').run(id));
    await bouton(page, /^(\+1|apprendre) · \d pts?, Furtivité$/).click();
    await page.getByText('Vous ne pouvez pas modifier ce personnage.').waitFor();
    await bandeau(page, 2).waitFor({ state: 'detached' });
    assert.equal(await bouton(page, GESTES).count(), 0);
    await ctx.close();
  });

  it('hors connexion : les deux messages, les commandes inertes, « C’est fini » reste ; l’événement online rend le niveau', async () => {
    const id = poser([{ niveau: 2 }], 2);
    const { page, ctx, ecritures } = await ouvre('Léa', id);
    await bandeau(page, 2).waitFor();
    await ctx.setOffline(true);
    await page.getByText('Connexion perdue — rien n\'a été enregistré.').waitFor();
    await page.getByText('Hors connexion : les choix du niveau attendent la connexion.').waitFor();
    assert.equal(await bouton(page, /^(\+1|apprendre) · \d pts?, Furtivité$/).isDisabled(), true);
    assert.equal(await bouton(page, 'Lancer pour moi').isDisabled(), true);
    assert.equal(await page.getByLabel('Dé 1').isDisabled(), true);
    assert.equal(await bouton(page, 'Annuler le passage au niveau 2').isDisabled(), true);
    assert.equal(await bouton(page, 'C\'est fini').count(), 1);
    await ctx.setOffline(false);
    await page.getByText('Hors connexion : les choix du niveau attendent la connexion.').waitFor({ state: 'detached' });
    assert.equal(await page.getByText('Connexion perdue — rien n\'a été enregistré.').count(), 0);
    assert.deepEqual(ecritures, []);
    await ctx.close();
  });

  it('seule la route est coupée : les messages restent tant que la lecture échoue, « Vérifier la connexion » rend le niveau', async () => {
    const id = poser([{ niveau: 2 }], 2);
    // Mira: her « Menu du MJ » has an entry that shows whether the application believes the connection is back.
    const { page, ctx } = await ouvre('Mira', id);
    await bandeau(page, 2).waitFor();
    const coupe = new RegExp(`/outils/swn/personnages/${id}(/actions)?$`);
    await page.route(coupe, (route: Any) => (route.request().resourceType() === 'document' ? route.continue() : route.abort()));
    await bouton(page, /^(\+1|apprendre) · \d pts?, Furtivité$/).click();
    const perdue = page.getByText('Connexion perdue — rien n\'a été enregistré.');
    await perdue.waitFor();
    const lecture = page.waitForEvent('requestfailed', (r: Any) => r.method() === 'GET');
    await bouton(page, 'Vérifier la connexion').click();
    await lecture;
    // The application's probe of /healthz then gives the connection back, while the read of the view still fails.
    await bouton(page, 'Menu du MJ').click();
    const libre = page.getByRole('menuitemcheckbox', { name: /Modification libre/ });
    await libre.and(page.locator('[aria-disabled="true"]')).waitFor();
    await libre.and(page.locator(':not([aria-disabled])')).waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await perdue.count(), 1, 'the message stays while the read of the view fails');
    assert.equal(await bouton(page, /^(\+1|apprendre) · \d pts?, Furtivité$/).isDisabled(), true);
    await page.unroute(coupe);
    await bouton(page, 'Vérifier la connexion').click();
    await perdue.waitFor({ state: 'detached' });
    assert.equal(await bouton(page, /^(\+1|apprendre) · \d pts?, Furtivité$/).isDisabled(), false);
    await ctx.close();
  });

  it('psychique importé : la discipline s’achète sur sa ligne de « Compétences » et l’étape de la technique gratuite paraît', async () => {
    const attributs = { FOR: 10, DEX: 10, CON: 10, INT: 10, SAG: 10, CHA: 10 };
    const id = poser([], 2, { classe: 'medium', niveaux: [], creation: { methode: 'import', instantane: { niveau: 1, attributs, competences: { resonance: 0 }, talents: [], techniques: [], pv_max: 6 } } });
    const { page, ctx } = await ouvre('Léa', id);
    await bouton(page, 'Passer au niveau 2').click();
    const b = bandeau(page, 2);
    await b.waitFor();
    assert.equal(await b.getByText(/technique gratuite/i).count(), 0);
    await bouton(page, /^\+1 · \d pts?, Résonance$/).click();
    await b.getByText('Une technique gratuite').waitFor();
    await bouton(page, 'annuler, Résonance').click();
    await b.getByText('Une technique gratuite').waitFor({ state: 'detached' });
    await ctx.close();
  });

  it('sous pointeur grossier : commandes du niveau à 44 px, aucune recouverte, bandeau en deux rangées à 834 et 700 px', async () => {
    const id = poser([NIVEAU2, { niveau: 3, achats: [{ type: 'competence', id: 'bagarre' }] }], 7);
    for (const [largeur, plafond] of [[834, 230], [700, 270]] as const) {
      const { page, ctx } = await ouvre('Mira', id, { hasTouch: true, isMobile: true, viewport: { width: largeur, height: 1000 } });
      const b = bandeau(page, 3);
      await b.waitFor();
      const h = (await b.boundingBox()).height;
      assert.ok(h <= plafond, `banner ${h} px at ${largeur}`);
      const commandes = page.locator('.bouton.achat, .pj-annuler, .pj-lien, .pj-pv-niveau .bouton, .pj-pv-des input, .bandeau-etapes .bouton');
      const total = await commandes.count();
      assert.ok(total > 10);
      for (let i = 0; i < total; i++) {
        const c = commandes.nth(i);
        const r = await c.boundingBox();
        assert.ok(r.height >= 44, `${await c.evaluate((e: Any) => e.outerHTML.slice(0, 90))} : ${r.height} px`);
      }
      for (const ou of [0, 0.5, 1]) {
        await page.evaluate((k: number) => { const w = globalThis as Any; w.scrollTo(0, k * (w.document.documentElement.scrollHeight - w.innerHeight)); }, ou);
        const couvertes = await commandes.evaluateAll((es: Any[]) => es.filter((e) => {
          const w = globalThis as Any;
          const r = e.getBoundingClientRect();
          const haut = w.document.querySelector('.bandeau-etapes').getBoundingClientRect().bottom;
          if (e.closest('.bandeau-etapes') === null && r.top < haut) return false;
          if (r.bottom > w.innerHeight || r.top < 0) return false;
          const vu = w.document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return vu !== null && vu !== e && !e.contains(vu);
        }).map((e) => e.outerHTML.slice(0, 90)));
        assert.deepEqual(couvertes, [], `${largeur} px, scroll ${ou}`);
      }
      await ctx.close();
    }
  });

  it('les dés saisis partent quand on les quitte, puis le maximum saisi : le calcul le dit', async () => {
    const id = poser([{ niveau: 2 }], 2);
    const { page, ctx } = await ouvre('Léa', id);
    await page.getByLabel('Dé 1').fill('5');
    await page.getByLabel('Dé 2').fill('2');
    await page.getByRole('heading', { level: 1 }).click();
    await page.getByText(/^5 \+ 2, CON .* = 7 : /).waitFor();
    await bouton(page, 'Saisir le maximum directement').click();
    await page.getByLabel('Maximum').fill('12');
    await page.getByLabel('Maximum').press('Enter');
    await page.getByText(/^Maximum saisi : le maximum passe de \d+ à 12$/).waitFor();
    await bouton(page, 'Revenir aux dés').click();
    await page.getByLabel('Dé 1').waitFor();
    await ctx.close();
  });

  it('au niveau 20 (vue inventée) : « Niveau maximum » et jamais « Passer au niveau »', async () => {
    const id = poser([NIVEAU2], 500);
    const { page, ctx } = await ouvre('Léa', id);
    await bouton(page, 'Passer au niveau 3').waitFor();
    await page.route(`**${API(id)}`, async (route: Any) => {
      const reponse = await route.fetch();
      const vue = await reponse.json();
      vue.fiche.niveau = 20;
      await route.fulfill({ response: reponse, json: vue });
    });
    await page.reload();
    await page.getByText('Niveau maximum').waitFor();
    assert.equal(await bouton(page, /Passer au niveau/).count(), 0);
    await ctx.close();
  });

  it('bandeau fermé, sous pointeur grossier : « Passer au niveau » et « Changer les choix » font 44 px', async () => {
    const id = poser([NIVEAU2], 500);
    const { page, ctx } = await ouvre('Léa', id, { hasTouch: true, isMobile: true });
    for (const nom of ['Passer au niveau 3', 'Changer les choix du niveau 2']) {
      await bouton(page, nom).waitFor();
      assert.ok((await bouton(page, nom).boundingBox()).height >= 44, nom);
    }
    await ctx.close();
  });

  it('personnage rompu sous « Modification libre » : aucun achat, chaque option dit le problème ; annulé, la marque redevient verte', async () => {
    const achats = [...NIVEAU3.achats, { type: 'attribut', id: 'FOR' }];
    const id = poser([NIVEAU2, { ...NIVEAU3, achats }], 7);
    base((db) => {
      db.prepare('UPDATE swn_personnages SET libre = 1 WHERE id = ?').run(id);
      const c = db.prepare("SELECT donnees FROM swn_catalogue_competences WHERE univers_id = ? AND cle = 'bagarre'").get(univers) as Any;
      db.prepare("UPDATE swn_catalogue_competences SET donnees = ? WHERE univers_id = ? AND cle = 'bagarre'")
        .run(JSON.stringify({ ...JSON.parse(c.donnees), psychique: true }), univers);
    });
    const probleme = "Le niveau 3 achète Bagarre-0, qui n'est plus possible.";
    const { page, ctx } = await ouvre('Léa', id);
    await page.getByRole('button', { name: '1 problème de règles', exact: true }).waitFor();
    await page.getByText('Modification libre', { exact: true }).waitFor();
    assert.equal(await bouton(page, 'Passer au niveau 4').count(), 0);
    await bouton(page, 'Changer les choix du niveau 3').click();
    await bandeau(page, 3).waitFor();
    assert.equal(await bouton(page, /^(\+1|apprendre) · /).count(), 0);
    await ligne(page, 'Conduite').getByText(probleme).waitFor();
    // The six attributes too, the one this level raised included.
    assert.equal(await page.locator('.pj-achat-l').filter({ hasText: probleme }).count(), 6);
    const muettes = await page.getByRole('list', { name: 'Compétences' }).getByRole('listitem').filter({ hasNotText: probleme }).allInnerTexts();
    await bouton(page, 'Annuler le passage au niveau 3').click();
    await bouton(page, 'Annuler le niveau').click();
    await page.getByRole('button', { name: 'Conforme aux règles', exact: true }).waitFor();
    await bandeau(page, 2).waitFor();
    assert.equal(await bouton(page, 'C\'est fini').isDisabled(), false);
    await bouton(page, 'C\'est fini').click();
    await bouton(page, 'Passer au niveau 3').waitFor();
    assert.deepEqual(muettes, [], 'skill rows that do not give the problem as their reason');
    await ctx.close();
  });
});
