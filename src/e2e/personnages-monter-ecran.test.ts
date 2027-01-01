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

  /** Bagarre psychic or not for the time of `corps`: psychic, what level 3 bought is no longer possible. */
  const bagarrePsychique = async (corps: () => Promise<void>, psychique = true) => {
    const lit = (db: Any) => db.prepare("SELECT donnees FROM swn_catalogue_competences WHERE univers_id = ? AND cle = 'bagarre'").get(univers) as Any;
    const ecrit = (d: string) => base((db) => db.prepare("UPDATE swn_catalogue_competences SET donnees = ? WHERE univers_id = ? AND cle = 'bagarre'").run(d, univers));
    const avant = base(lit).donnees as string;
    ecrit(JSON.stringify({ ...JSON.parse(avant), psychique }));
    try { await corps(); } finally { ecrit(avant); }
  };

  it('personnage rompu sous « Modification libre » : aucun achat, chaque option dit le problème ; annulé, la marque redevient verte', async () => {
    const achats = [...NIVEAU3.achats, { type: 'attribut', id: 'FOR' }];
    const id = poser([NIVEAU2, { ...NIVEAU3, achats }], 7);
    base((db) => db.prepare('UPDATE swn_personnages SET libre = 1 WHERE id = ?').run(id));
    await bagarrePsychique(async () => {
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

  // « Talents et classe » at a level and the free techniques (kanevas-personnages-monter-talents).
  const carte = (page: Any, nom: string) => page.getByRole('article', { name: nom, exact: true });
  const cartes = (page: Any) => page.getByRole('article');
  const etape = (page: Any, niveau: number, nom: string, etat: 'fait' | 'à faire') =>
    bandeau(page, niveau).getByRole('listitem').filter({ hasText: new RegExp(`${nom}.*, ${etat}`) });
  const aFaire = (page: Any) => page.getByRole('tab', { name: /Talents et classe.*à faire/ });
  const PSY = {
    classe: 'medium', niveaux: [],
    creation: { methode: 'import', instantane: { niveau: 1, attributs: { FOR: 10, DEX: 10, CON: 10, INT: 10, SAG: 10, CHA: 10 }, competences: { resonance: 0 }, talents: [], techniques: [], pv_max: 6 } },
  };
  /** Changes entries of the universe's talents for the time of `corps`, the server reading them at each request. */
  const avecTalents = async (changes: Record<string, Any>, corps: () => Promise<void>) => {
    const avant = base((db) => Object.entries(changes).map(([cle, c]) => {
      const l = db.prepare('SELECT donnees FROM swn_catalogue_talents WHERE univers_id = ? AND cle = ?').get(univers, cle) as Any;
      db.prepare('UPDATE swn_catalogue_talents SET donnees = ? WHERE univers_id = ? AND cle = ?').run(JSON.stringify({ ...JSON.parse(l.donnees), ...c }), univers, cle);
      return [cle, l.donnees] as const;
    }));
    try { await corps(); } finally {
      base((db) => { for (const [cle, d] of avant) db.prepare('UPDATE swn_catalogue_talents SET donnees = ? WHERE univers_id = ? AND cle = ?').run(d, univers, cle); });
    }
  };
  /** Serves the view of `id` as `change` rewrites it. */
  const inventer = async (page: Any, id: number, change: (vue: Any) => void) => {
    await page.route(`**${API(id)}`, async (route: Any) => {
      const reponse = await route.fetch();
      const vue = await reponse.json();
      change(vue);
      await route.fulfill({ response: reponse, json: vue });
    });
    await page.reload();
    await page.getByRole('heading', { level: 1 }).waitFor();
  };
  const offre = (nom: string, plus: Any = {}) => ({
    id: nom.toLowerCase().replaceAll(' ', '-'), nom, niveau: 1, type: 'non_combat', competence: null, bonus: [], nouveau: true, texte: `Ce que fait ${nom}.`, resume: null, description: null, ...plus,
  });
  const sansDefilement = async (page: Any, quoi: string) =>
    assert.ok(await page.evaluate(() => { const d = (globalThis as Any).document.documentElement; return d.scrollWidth <= d.clientWidth; }), `sideways scroll: ${quoi}`);

  it('Léa achète, prend Sportif par le lien « choisir », lance ses PV, finit : niveau 2, et la page rechargée ne rouvre rien', async () => {
    const id = poser([], 2);
    const { page, ctx } = await ouvre('Léa', id);
    await bouton(page, 'Passer au niveau 2').click();
    const b = bandeau(page, 2);
    await b.waitFor();
    await aFaire(page).waitFor();
    await bouton(page, /^(\+1|apprendre) · \d pts?, Furtivité$/).click();
    await etape(page, 2, 'Les points de compétence', 'fait').waitFor();
    await etape(page, 2, 'Un talent', 'à faire').getByRole('button', { name: /choisir/ }).click();
    await page.getByText('niveau 2 : un talent à prendre').waitFor();
    for (const nom of ['Coriace', 'Tireur d\'élite']) await carte(page, nom).getByText('✓ pris au niveau 1').waitFor();
    await carte(page, 'Sportif').getByRole('button', { name: /^Prendre/ }).click();
    await carte(page, 'Sportif').getByText('✓ pris au niveau 2').waitFor();
    await etape(page, 2, 'Un talent', 'fait').waitFor();
    await aFaire(page).waitFor({ state: 'detached' });
    assert.equal(await carte(page, 'Beau parleur').count(), 0, 'the other offers leave');
    assert.equal(await cartes(page).first().getAttribute('aria-labelledby'), await carte(page, 'Sportif').getAttribute('aria-labelledby'), 'the talent taken comes first');
    await bouton(page, 'Choisir un autre talent').click();
    await carte(page, 'Beau parleur').getByRole('button', { name: /^Prendre/ }).click();
    await carte(page, 'Beau parleur').getByText('✓ pris au niveau 2').waitFor();
    assert.equal(await carte(page, 'Sportif').count(), 0);
    await bouton(page, 'Choisir un autre talent').click();
    await carte(page, 'Sportif').getByRole('button', { name: /^Prendre/ }).click();
    await carte(page, 'Sportif').getByText('✓ pris au niveau 2').waitFor();
    await page.getByRole('tab', { name: 'Fiche' }).click();
    await bouton(page, 'Lancer pour moi').click();
    await etape(page, 2, 'Points de vie', 'fait').waitFor();
    await bouton(page, 'C\'est fini').click();
    await b.waitFor({ state: 'detached' });
    await page.getByText(/· niveau 2$/).waitFor();
    await bouton(page, 'Changer les choix du niveau 2').waitFor();
    await page.reload();
    await bouton(page, 'Changer les choix du niveau 2').waitFor();
    assert.equal(await b.count(), 0);
    await page.getByRole('tab', { name: 'Talents et classe' }).click();
    await page.getByRole('list', { name: 'Talents', exact: true }).getByText('Sportif').waitFor();
    assert.equal(await cartes(page).count(), 0);
    await ctx.close();
  });

  it('psychique inventé : « Prendre gratuitement » coche l’étape, « Retirer » la décoche ; la discipline annulée, tout disparaît', async () => {
    const id = poser([], 2, PSY);
    const { page, ctx } = await ouvre('Léa', id);
    await bouton(page, 'Passer au niveau 2').click();
    await bandeau(page, 2).waitFor();
    await page.getByRole('tab', { name: 'Pouvoirs psy' }).click();
    await bouton(page, /^\+1 · \d pts?, Résonance$/).click();
    await etape(page, 2, 'Une technique gratuite', 'à faire').getByRole('button', { name: /choisir/ }).click();
    await page.getByRole('heading', { name: /^Technique gratuite — une à prendre en Résonance$/ }).waitFor();
    await aFaire(page).waitFor();
    const prendre = bouton(page, /^Prendre gratuitement, /).first();
    const technique = (await prendre.getAttribute('aria-label')).replace('Prendre gratuitement, ', '');
    await prendre.click();
    await etape(page, 2, 'Une technique gratuite', 'fait').waitFor();
    assert.equal(await bouton(page, /^Prendre gratuitement, /).count(), 0);
    await bouton(page, `Retirer, ${technique}`).click();
    await etape(page, 2, 'Une technique gratuite', 'à faire').waitFor();
    await bouton(page, `Prendre gratuitement, ${technique}`).click();
    await etape(page, 2, 'Une technique gratuite', 'fait').waitFor();
    await page.getByRole('tab', { name: 'Pouvoirs psy' }).click();
    const liste = page.getByRole('list', { name: 'Techniques', exact: true });
    await liste.getByRole('listitem').filter({ hasText: technique }).waitFor();
    await bouton(page, 'annuler, Résonance').click();
    await etape(page, 2, 'Une technique gratuite', 'fait').waitFor({ state: 'detached' });
    assert.equal(await etape(page, 2, 'Une technique gratuite', 'à faire').count(), 0);
    assert.equal(await bouton(page, `annuler, ${technique}`).count(), 0);
    await page.getByRole('tab', { name: 'Talents et classe' }).click();
    await page.getByText('niveau 2 : un talent à prendre').waitFor();
    assert.equal(await page.getByRole('heading', { name: /^Technique gratuite/ }).count(), 0);
    const vue = await (await page.request.get(API(id))).json();
    assert.ok(!vue.fiche.techniques.some((t: Any) => t.nom === technique), 'the free technique left the sheet');
    await ctx.close();
  });

  it('onglet « Pouvoirs psy » : « Acheter » une technique, puis l’annuler', async () => {
    const id = poser([], 2, { ...PSY, creation: { ...PSY.creation, instantane: { ...PSY.creation.instantane, competences: { resonance: 1 } } } });
    const { page, ctx } = await ouvre('Léa', id);
    await bouton(page, 'Passer au niveau 2').click();
    await bandeau(page, 2).waitFor();
    await page.getByRole('tab', { name: 'Pouvoirs psy' }).click();
    const acheter = bouton(page, /^Acheter · \d pts?, /).first();
    const technique = (await acheter.getAttribute('aria-label')).replace(/^Acheter · \d pts?, /, '');
    await acheter.click();
    await bouton(page, `annuler, ${technique}`).click();
    await bouton(page, `annuler, ${technique}`).waitFor({ state: 'detached' });
    await bouton(page, new RegExp(`^Acheter · \\d pts?, ${technique}$`)).waitFor();
    await ctx.close();
  });

  it('une carte demande sa compétence avant « Prendre », le talent pris dit « +3 points vers » et peut changer de compétence', async () => {
    await avecTalents({ 'beau-parleur': { competence_bonus: ['conduite', 'furtivite'] } }, async () => {
      const id = poser([{ niveau: 2 }], 2);
      const { page, ctx } = await ouvre('Léa', id);
      await page.getByRole('tab', { name: /Talents et classe/ }).click();
      const c = carte(page, 'Beau parleur');
      const prendre = c.getByRole('button', { name: /^Prendre/ });
      await prendre.waitFor();
      assert.equal(await prendre.isDisabled(), true);
      await c.getByRole('combobox').selectOption('conduite');
      await prendre.click();
      await c.getByText('+3 points vers Conduite').waitFor();
      await bouton(page, 'Choisir un autre talent').click();
      await c.getByRole('combobox').selectOption('furtivite');
      const ecrite = page.waitForResponse((r: Any) => r.url().endsWith(`${API(id)}/actions`));
      await prendre.click();
      assert.equal((await (await ecrite).json()).fiche.talents.find((t: Any) => t.cle === 'beau-parleur').bonus, 'furtivite', 'the route took the new skill');
      // The new choice is taken: its card says it, the other offers leave again.
      await c.getByText('+3 points vers Furtivité').waitFor();
      await carte(page, 'Sportif').waitFor({ state: 'detached' });
      await ctx.close();
    });
  });

  /** Takes « Beau parleur » with a skill, takes it again with the same one, then with another. */
  const reprendreBeauParleur = async (change: Record<string, Any>) => {
    await avecTalents({ 'beau-parleur': { ...change, competence_bonus: ['conduite', 'furtivite'] } }, async () => {
      const id = poser([{ niveau: 2 }], 2);
      const { page, ctx, ecritures } = await ouvre('Léa', id);
      await page.getByRole('tab', { name: /Talents et classe/ }).click();
      const c = carte(page, 'Beau parleur');
      const prendre = async (competence: string) => {
        await c.getByRole('combobox').selectOption(competence);
        await c.getByRole('button', { name: /^Prendre/ }).click();
      };
      // A repeatable talent's taken card carries its skill in its name, the offer does not.
      const ferme = async (skill: string) => {
        await carte(page, change.repetable ? `Beau parleur (${skill})` : 'Beau parleur').getByText(`+3 points vers ${skill}`).waitFor();
        await carte(page, 'Sportif').waitFor({ state: 'detached' });
      };
      await prendre('conduite');
      await ferme('Conduite');
      assert.equal(ecritures.length, 1);
      await bouton(page, 'Choisir un autre talent').click();
      await carte(page, 'Sportif').waitFor();
      await prendre('conduite');
      await ferme('Conduite');
      assert.equal(ecritures.length, 1, 'the same choice again writes nothing');
      await bouton(page, 'Choisir un autre talent').click();
      await prendre('furtivite');
      await ferme('Furtivité');
      assert.equal(ecritures.length, 2);
      for (const theme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme: theme });
        await capture(page, `talent-change-${change.repetable ? 'repetable' : 'bonus'}-${theme}`);
      }
      const vue = await (await page.request.get(API(id))).json();
      assert.deepEqual(vue.fiche.talents.filter((t: Any) => t.cle.startsWith('beau-parleur')).map((t: Any) => t.bonus), ['furtivite']);
      await ctx.close();
    });
  };

  it('talent à compétence bonus : reprendre la même compétence n’écrit rien et referme le choix, une autre le remplace', async () => {
    await reprendreBeauParleur({});
  });

  it('talent répétable pris : reprendre la même compétence n’écrit rien et referme le choix, une autre le remplace', async () => {
    await reprendreBeauParleur({ repetable: true });
  });

  it('un talent tenu qui peut monter n’a qu’une carte, marquée et avec « Prendre » ; « Monter un talent » ne montre qu’elle', async () => {
    await avecTalents({ coriace: { niveau_2: 'Deux points de vie de plus par niveau' } }, async () => {
      const id = poser([{ niveau: 2 }], 2);
      const { page, ctx } = await ouvre('Léa', id);
      await page.getByRole('tab', { name: /Talents et classe/ }).click();
      const c = carte(page, 'Coriace');
      await c.getByText('✓ pris au niveau 1').waitFor();
      assert.equal(await c.count(), 1);
      await page.getByRole('radio', { name: 'Monter un talent' }).click();
      assert.equal(await cartes(page).count(), 1);
      await c.getByRole('button', { name: /^Prendre/ }).click();
      await c.getByText('✓ pris au niveau 2').waitFor();
      await ctx.close();
    });
  });

  it('vue inventée : filtre sans carte, 40 cartes et un nom de 60 caractères sans défilement de côté', async () => {
    const id = poser([{ niveau: 2 }], 2);
    const long = 'Maître des interminables négociations interstellaires avancé'.padEnd(60, 'x').slice(0, 60);
    const { page, ctx } = await ouvre('Léa', id);
    await inventer(page, id, (vue) => {
      vue.options.talents.permis = [offre(long), ...Array.from({ length: 39 }, (_, i) => offre(`Talent ${i + 1}`))];
      vue.options.talents.exclus = [offre('Refusé', { raison: 'réservé aux psychiques' })];
      vue.fiche.talents = [];
    });
    await page.getByRole('tab', { name: /Talents et classe/ }).click();
    await carte(page, long).waitFor();
    assert.equal(await cartes(page).count(), 41);
    await carte(page, 'Refusé').getByText('réservé aux psychiques').waitFor();
    assert.equal(await carte(page, 'Refusé').getByRole('button', { name: /^Prendre/ }).count(), 0);
    for (const width of [834, 700]) {
      await page.setViewportSize({ width, height: 1000 });
      await sansDefilement(page, `40 cards at ${width}`);
    }
    await page.getByRole('radio', { name: 'Combat', exact: true }).click();
    await page.getByText('Aucun talent de ce genre à prendre.').waitFor();
    assert.equal(await cartes(page).count(), 0);
    await page.getByRole('radio', { name: 'Tous' }).click();
    await carte(page, long).waitFor();
    await ctx.close();
  });

  it('vue inventée : deux techniques gratuites dues, et le pouvoir du Psychique sauvage', async () => {
    const id = poser([{ niveau: 2 }], 2);
    const choix = (nom: string, plus: Any = {}) => ({ id: nom, nom, discipline: 'Résonance', id_discipline: 'resonance', niveau: 1, choisie: false, ok: true, resume: null, description: null, ...plus });
    const { page, ctx } = await ouvre('Léa', id);
    await inventer(page, id, (vue) => {
      vue.options.gratuites = { dues: 2, par_discipline: { resonance: 2 }, choisies: ['Écho'], choix: [choix('Écho', { choisie: true, ok: false }), choix('Onde')], retraits: [{ id: 'Écho', ok: true }] };
    });
    await page.getByRole('tab', { name: /Talents et classe/ }).click();
    await page.getByRole('heading', { name: 'Techniques gratuites — 2 à prendre en Résonance' }).waitFor();
    await bouton(page, 'Retirer, Écho').waitFor();
    await bouton(page, 'Prendre gratuitement, Onde').waitFor();
    await page.unroute(`**${API(id)}`);
    await inventer(page, id, (vue) => {
      vue.options.gratuites = { dues: 1, par_discipline: { '*': 1 }, choisies: [], choix: [choix('Onde')], retraits: [] };
    });
    await page.getByRole('tab', { name: /Talents et classe/ }).click();
    await page.getByRole('heading', { name: 'Pouvoir du Psychique sauvage — une à prendre', exact: true }).waitFor();
    await bouton(page, 'Prendre gratuitement, Onde').waitFor();
    await ctx.close();
  });

  it('sous pointeur grossier, talents et technique gratuite : 44 px, rien de recouvert, quatre étapes en deux rangées à 834 et 700 px', async () => {
    const id = poser([], 2, PSY);
    const mira = await ouvre('Mira', id);
    await bouton(mira.page, 'Passer au niveau 2').click();
    await bandeau(mira.page, 2).waitFor();
    await bouton(mira.page, /^\+1 · \d pts?, Résonance$/).click();
    await bandeau(mira.page, 2).getByText('Une technique gratuite').waitFor();
    await mira.ctx.close();
    for (const theme of ['light', 'dark'] as const) {
      for (const [largeur, plafond] of [[834, 230], [700, 270]] as const) {
        const { page, ctx } = await ouvre('Léa', id, { hasTouch: true, isMobile: true, colorScheme: theme, viewport: { width: largeur, height: 1000 } });
        const b = bandeau(page, 2);
        await b.waitFor();
        await page.getByRole('tab', { name: /Talents et classe/ }).click();
        await bouton(page, /^Prendre gratuitement, /).first().waitFor();
        assert.equal(await b.getByRole('listitem').count(), 4);
        const h = (await b.boundingBox()).height;
        assert.ok(h <= plafond, `banner ${h} px at ${largeur}`);
        const commandes = page.locator('.carte-talent button, .carte-talent select, .pj-gratuites button, .pj-filtres [role="radio"], .bandeau-etapes button');
        const petites = await commandes.evaluateAll((es: Any[]) => es.map((e) => ({ nom: e.getAttribute('aria-label') ?? e.textContent, h: e.getBoundingClientRect().height }))
          .filter((x) => x.h < 44));
        assert.deepEqual(petites, [], `${largeur} px`);
        await sansDefilement(page, `${largeur} px`);
        // Scrolled to its end, nothing covers a command of the page.
        await page.evaluate(() => { const w = globalThis as Any; w.scrollTo(0, w.document.documentElement.scrollHeight); });
        const couvertes = await commandes.evaluateAll((es: Any[]) => es.filter((e) => {
          const w = globalThis as Any;
          const r = e.getBoundingClientRect();
          const haut = w.document.querySelector('.bandeau-etapes').getBoundingClientRect().bottom;
          if (e.closest('.bandeau-etapes') === null && r.top < haut) return false;
          if (r.bottom > w.innerHeight || r.top < 0) return false;
          const vu = w.document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return vu !== null && vu !== e && !e.contains(vu);
        }).map((e) => e.getAttribute('aria-label') ?? e.textContent));
        assert.deepEqual(couvertes, [], `${largeur} px, end of page`);
        await capture(page, `talents-psy-${largeur}-${theme}`);
        await ctx.close();
      }
    }
  });

  it('niveau rompu : aucun dé offert ni saisissable, pour la joueuse comme pour le MJ, et la boîte des PV dit le problème', async () => {
    const sansDes = poser([NIVEAU2, { ...NIVEAU3, des: undefined }], 7);
    const avecDes = poser([NIVEAU2, NIVEAU3], 7);
    await bagarrePsychique(async () => {
      for (const [qui, id] of [['Léa', sansDes], ['Mira', sansDes], ['Mira', avecDes]] as const) {
        const { page, ctx, ecritures } = await ouvre(qui, id);
        await bouton(page, /^Changer les choix|^Annuler le passage/).first().waitFor();
        if (await bandeau(page, 3).count() === 0) await bouton(page, 'Changer les choix du niveau 3').click();
        await bandeau(page, 3).waitFor();
        const boite = page.locator('.pj-pv-niveau');
        await boite.getByText("Le niveau 3 achète Bagarre-0, qui n'est plus possible.").waitFor();
        assert.equal(await bouton(page, /^(Lancer pour moi|Relancer)$/).count(), 0, `${qui}: a die is offered`);
        for (const i of [1, 2, 3]) assert.equal(await page.getByLabel(`Dé ${i}`).isDisabled(), true);
        assert.equal(await boite.getByText('Les dés restent modifiables').count(), 0);
        await bouton(page, 'Saisir le maximum directement').click();
        assert.equal(await page.getByLabel('Maximum').isDisabled(), true);
        assert.deepEqual(ecritures, []);
        await ctx.close();
      }
    });
  });

  /** The rows of the sheet's lists where a word of the name is cut across two lines. */
  const motsCoupes = (page: Any) => page.locator('.bloc-famille .ligne-valeur-nom').evaluateAll((es: Any[]) => es.flatMap((e) => {
    const w = globalThis as Any;
    const texte = w.document.createTreeWalker(e, 4);
    const coupes: string[] = [];
    for (let t = texte.nextNode(); t; t = texte.nextNode()) {
      for (const m of t.textContent.matchAll(/[^\s-]+/g)) {
        const r = w.document.createRange();
        r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length);
        if (r.getClientRects().length > 1) coupes.push(m[0]);
      }
    }
    return coupes;
  }));
  // The widths the page and the verification name: a phone, the two tablet widths, and the three columns.
  const LARGEURS = [390, 700, 834, 1024, 1180, 1440];
  const balayer = async (page: Any, onglet: string) => {
    const fautes: string[] = [];
    for (const width of LARGEURS) {
      await page.setViewportSize({ width, height: 1000 });
      const coupes = await motsCoupes(page);
      if (coupes.length) fautes.push(`${onglet} ${width}: ${coupes.join(', ')}`);
      await capture(page, `largeur-${onglet}-${width}`);
    }
    return fautes;
  };

  it('listes étroites : aucun nom n’est coupé au milieu d’un mot, raisons, achats et « annuler » compris, rompu ou non', async () => {
    const sain = poser([NIVEAU2, NIVEAU3], 7);
    const fautes: string[] = [];
    for (const [rompu, tactile] of [[false, false], [true, false], [false, true], [true, true]] as const) {
      const joue = async () => {
        const { page, ctx } = await ouvre('Léa', sain, { hasTouch: tactile, isMobile: tactile });
        await bouton(page, 'Changer les choix du niveau 3').click();
        await bandeau(page, 3).waitFor();
        await bouton(page, 'annuler, Bagarre').waitFor();
        assert.ok(await page.getByRole('list', { name: 'Compétences' }).getByRole('listitem').count() > 5);
        fautes.push(...await balayer(page, `${rompu ? 'rompu' : 'sain'}${tactile ? '-tactile' : ''}`));
        await ctx.close();
      };
      await bagarrePsychique(joue, rompu);
    }
    assert.deepEqual(fautes, []);
  });

  it('listes étroites d’un psychique : disciplines, techniques et technique gratuite gardent les mots entiers', async () => {
    const id = poser([], 2, PSY);
    const { page, ctx } = await ouvre('Léa', id);
    await bouton(page, 'Passer au niveau 2').click();
    await bandeau(page, 2).waitFor();
    await bouton(page, /^\+1 · \d pts?, Résonance$/).click();
    await bouton(page, 'annuler, Résonance').waitFor();
    const fautes = await balayer(page, 'psy-fiche');
    await page.getByRole('tab', { name: 'Pouvoirs psy' }).click();
    await page.getByRole('list', { name: 'Techniques', exact: true }).waitFor();
    fautes.push(...await balayer(page, 'psy-pouvoirs'));
    await page.getByRole('tab', { name: /Talents et classe/ }).click();
    await bouton(page, /^Prendre gratuitement, /).first().waitFor();
    fautes.push(...await balayer(page, 'psy-talents'));
    assert.deepEqual(fautes, []);
    await ctx.close();
  });

  it('« Relancer » suit les dés, sur leur rangée, au-dessus de « Saisir le maximum directement »', async () => {
    const id = poser([NIVEAU2], 2);
    for (const width of [834, 1440]) {
      const { page, ctx } = await ouvre('Mira', id, { viewport: { width, height: 1000 } });
      await bouton(page, 'Changer les choix du niveau 2').click();
      await bandeau(page, 2).waitFor();
      const de = await page.getByLabel('Dé 2').boundingBox();
      const relancer = await bouton(page, 'Relancer').boundingBox();
      const lien = await bouton(page, 'Saisir le maximum directement').boundingBox();
      const milieu = relancer.y + relancer.height / 2;
      assert.ok(relancer.x >= de.x + de.width && milieu > de.y && milieu < de.y + de.height, `${width}: not after the dice`);
      assert.ok(relancer.y + relancer.height <= lien.y, `${width}: not above the link`);
      await capture(page, `relancer-${width}`);
      await ctx.close();
    }
  });

  it('entrée absente du catalogue : aucun dé offert que la route refuserait (B-177)', async () => {
    const id = poser([{ niveau: 2, talent: { id: 'sportif' }, achats: [{ type: 'competence', id: 'disparue' }] }], 2);
    const { page, ctx } = await ouvre('Léa', id);
    // The banner opens by itself on a step left, or by the header's button.
    const rouvrir = bouton(page, 'Changer les choix du niveau 2');
    await rouvrir.or(bandeau(page, 2)).first().waitFor();
    if (await bandeau(page, 2).count() === 0) await rouvrir.click();
    await bandeau(page, 2).waitFor();
    await page.locator('.pj-pv-niveau').waitFor();
    const lancer = bouton(page, 'Lancer pour moi');
    await capture(page, 'entree-absente');
    if (await lancer.count() && !(await lancer.isDisabled())) {
      const reponse = page.waitForResponse((r: Any) => r.url().endsWith(`/personnages/${id}/actions`));
      await lancer.click();
      const r = await reponse;
      assert.equal(r.status(), 200, `« Lancer pour moi » offered then refused: ${await r.text()}`);
    }
    await ctx.close();
  });

  it('entrée absente, dés posés : ni « Passer au niveau », ni « Relancer » au MJ, dés et maximum inertes, le refus écrit', async () => {
    const id = poser([{ niveau: 2, talent: { id: 'sportif' }, achats: [{ type: 'competence', id: 'disparue' }], des: [3, 4] }], 100);
    const refus = 'compétence inconnue « disparue » : absente du catalogue';
    for (const qui of ['Léa', 'Mira']) {
      const { page, ctx, ecritures } = await ouvre(qui, id);
      const rouvrir = bouton(page, 'Changer les choix du niveau 2');
      await rouvrir.waitFor();
      assert.equal(await bouton(page, 'Passer au niveau 3').count(), 0, `${qui} : le passage serait refusé`);
      await rouvrir.click();
      const boite = page.locator('.pj-pv-niveau');
      await boite.getByText(refus).waitFor();
      assert.equal(await bouton(page, 'Relancer').count(), 0, qui);
      assert.equal(await bouton(page, 'Lancer pour moi').count(), 0, qui);
      assert.equal(await page.getByLabel('Dé 1').isDisabled(), true, qui);
      assert.equal(await page.getByLabel('Dé 2').isDisabled(), true, qui);
      await bouton(page, 'Saisir le maximum directement').click();
      assert.equal(await page.getByLabel('Maximum').isDisabled(), true, qui);
      assert.deepEqual(ecritures, [], qui);
      await ctx.close();
    }
  });

  const PERDUE_ECRITURE = 'Connexion perdue — rien n\'a été enregistré.';
  const HORS_CONNEXION = 'Hors connexion : les choix du niveau attendent la connexion.';
  const ACHAT = /^(\+1|apprendre) · \d pts?, Furtivité$/;

  it('a read that never reaches the server locks the level, and the loss ends by itself once the server answers again', async () => {
    const id = poser([{ niveau: 2 }], 2);
    const { page, ctx, ecritures } = await ouvre('Léa', id);
    await bandeau(page, 2).waitFor();
    // The journal's read and the application's probe are both cut: no write of the level has been tried.
    await page.route('**/journal**', (route: Any) => route.abort());
    await page.route('**/healthz', (route: Any) => route.abort());
    await page.getByRole('tab', { name: 'Journal' }).click();
    await page.getByText(PERDUE_ECRITURE).waitFor();
    await page.getByText(HORS_CONNEXION).waitFor();
    await page.getByRole('tab', { name: 'Fiche' }).click();
    assert.equal(await bouton(page, ACHAT).isDisabled(), true);
    assert.equal(await bouton(page, 'Lancer pour moi').isDisabled(), true);
    assert.equal(await bouton(page, 'Annuler le passage au niveau 2').isDisabled(), true);
    assert.equal(await bouton(page, 'C\'est fini').count(), 1);
    await page.unroute('**/healthz');
    await page.getByText(HORS_CONNEXION).waitFor({ state: 'detached' });
    assert.equal(await page.getByText(PERDUE_ECRITURE).count(), 0);
    assert.equal(await bouton(page, ACHAT).isDisabled(), false);
    assert.deepEqual(ecritures, []);
    await ctx.close();
  });

  it('connection lost with the banner closed: the page says « Connexion perdue. » and the level buttons that write wait', async () => {
    const id = poser([NIVEAU2], 5);
    const { page, ctx, ecritures } = await ouvre('Léa', id);
    const passer = bouton(page, 'Passer au niveau 3');
    await passer.waitFor();
    assert.equal(await bandeau(page, 2).count(), 0);
    await ctx.setOffline(true);
    await page.getByText('Connexion perdue.', { exact: true }).waitFor();
    assert.equal(await passer.isDisabled(), true);
    assert.equal(await page.getByText(PERDUE_ECRITURE).count(), 0);
    await ctx.setOffline(false);
    await page.getByText('Connexion perdue.', { exact: true }).waitFor({ state: 'detached' });
    assert.equal(await passer.isDisabled(), false);
    assert.deepEqual(ecritures, []);
    await ctx.close();
  });

  it('connection lost while « Annuler le passage » asks: the confirmation waits, and works again once the connection is back', async () => {
    const id = poser([{ niveau: 2 }], 2);
    const { page, ctx, ecritures } = await ouvre('Léa', id);
    await bouton(page, 'Annuler le passage au niveau 2').click();
    const confirmer = bouton(page, 'Annuler le niveau');
    await confirmer.waitFor();
    await ctx.setOffline(true);
    await page.getByRole('alertdialog').locator('button[disabled], button[aria-disabled="true"]').filter({ hasText: 'Annuler le niveau' }).waitFor();
    assert.deepEqual(ecritures, []);
    await ctx.setOffline(false);
    await page.getByText(HORS_CONNEXION).waitFor({ state: 'detached' });
    await confirmer.click();
    await bandeau(page, 2).waitFor({ state: 'detached' });
    await page.getByText(/· niveau 1$/).waitFor();
    assert.equal(ecritures.length, 1);
    await ctx.close();
  });
});
