// ecrans: outil
// Browser tests of kanevas-personnages-jouer (E-45 en jeu), complement of personnages-jouer-besoin.test.ts, written from the fiche's criterion and
// docs/ecrans.md « E-45 in play » (roles, states, criteria) — not from the code. Seed « Éneria d'essai »: Marta Venn (Léa), 7 hit points at most,
// strain max 11, a Pistolet d'essai with 10 charges, no Effort (not psychic); Orlan Pike without player; Mira GM; Roxane another member.
// Effort has no seeded character: its screen is not covered here.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { poserModules } from '../outils/registre.js';
import { swn } from '../outils/swn/index.js';
import { appliquerCatalogue } from '../services/catalogues.js';
import { poserPersonnage } from '../services/swn/personnages.js';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

// The catalogue of the second block is applied from this process: the character tool's module is posed here (AD-sous-systeme-2).
poserModules([swn]);

describe('E-45 jouer gestes besoin : valeurs saisies, conflit, refus, hors-ligne, charges, journal', { timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let dbPath = '';
  let univers = 0;
  let marta = 0;
  let orlan = 0;
  const base = () => `/univers/${univers}/outils/swn/personnages`;
  const API = () => `/api/univers/${univers}/outils/swn/personnages`;

  /** Back to a known state: Léa writes an empty state of play with the current version. */
  async function reinit(page: Any) {
    const v = (await (await page.request.get(`${API()}/${marta}`)).json()) as Any;
    const r = await page.request.put(`${API()}/${marta}/jeu`, { data: { version_jeu: v.version_jeu, etat_jeu: {} } });
    assert.equal(r.status(), 200);
  }
  async function ouvrir(nom: string) {
    const c = await connecte(browser, srv.base, nom);
    await c.page.setViewportSize({ width: 834, height: 1100 });
    await reinit(c.page);
    await c.page.goto(`${base()}/${marta}`);
    await c.page.getByRole('textbox', { name: 'Points de vie' }).waitFor();
    return c;
  }
  const saisir = async (page: Any, texte: string) => {
    const pv = page.getByRole('textbox', { name: 'Points de vie' });
    await pv.fill(texte);
    await pv.press('Enter');
  };

  before(async () => {
    dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-jouer-gestes-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const ps = ((await (await a.page.request.get(API())).json()) as Any).personnages;
    marta = ps.find((p: Any) => p.nom === 'Marta Venn').id;
    orlan = ps.find((p: Any) => p.nom === 'Orlan Pike').id;
    await a.ctx.close();
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Léa tape 5 puis le journal dit « Points de vie changés » (une ligne de jeu de plus pour le MJ aussi)', async () => {
    const { page, ctx } = await ouvrir('Léa');
    await Promise.all([
      page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.request().method() === 'PUT' && r.status() === 200),
      saisir(page, '5'),
    ]);
    await page.reload();
    assert.equal(await page.getByRole('textbox', { name: 'Points de vie' }).inputValue(), '5');
    await page.getByRole('tab', { name: 'Journal' }).click();
    await page.getByText('Points de vie changés').first().waitFor();
    await ctx.close();
  });

  it('bords : 0 PV tapé — la ligne « 0 PV : hors de combat » paraît et son « ? » déplie la règle sans survol', async () => {
    const { page, ctx } = await ouvrir('Léa');
    assert.equal(await page.getByText('0 PV : hors de combat').count(), 0);
    await Promise.all([
      page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.request().method() === 'PUT' && r.status() === 200),
      saisir(page, '0'),
    ]);
    await page.getByText('0 PV : hors de combat').waitFor();
    const aide = page.locator('[role="status"], [role="alert"]').filter({ hasText: '0 PV : hors de combat' }).getByRole('button', { name: /^Aide/ });
    assert.equal(await aide.getAttribute('aria-expanded'), 'false');
    await aide.click();
    assert.equal(await aide.getAttribute('aria-expanded'), 'true');
    await ctx.close();
  });

  it('échec : 8 (au-delà du maximum 7) et « 2,5 » — la case revient à 7, « Entre 0 et 7. » paraît, aucune écriture ne part', async () => {
    const { page, ctx } = await ouvrir('Léa');
    const ecritures: string[] = [];
    page.on('request', (q: Any) => { if (q.method() === 'PUT' && q.url().endsWith('/jeu')) ecritures.push(q.url()); });
    for (const t of ['8', '2,5']) {
      await saisir(page, t);
      await page.getByText('Entre 0 et 7.').waitFor();
      assert.equal(await page.getByRole('textbox', { name: 'Points de vie' }).inputValue(), '7', t);
      await page.reload();
      await page.getByRole('textbox', { name: 'Points de vie' }).waitFor();
    }
    assert.deepEqual(ecritures, []);
    await ctx.close();
  });

  it('bord : le maximum 7 lui-même est accepté sans message', async () => {
    const { page, ctx } = await ouvrir('Léa');
    await Promise.all([
      page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.request().method() === 'PUT' && r.status() === 200),
      page.getByRole('button', { name: 'Retirer un point de vie' }).click(),
    ]);
    await Promise.all([
      page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.request().method() === 'PUT' && r.status() === 200),
      saisir(page, '7'),
    ]);
    assert.equal(await page.getByText('Entre 0 et 7.').count(), 0);
    assert.equal(await page.getByRole('textbox', { name: 'Points de vie' }).inputValue(), '7');
    await ctx.close();
  });

  it('une sauvegarde, l’initiative et un nom d’arme se jouent d’un toucher, sans boîte de dialogue, et « Derniers jets » les compte', async () => {
    const { page, ctx } = await ouvrir('Léa');
    await page.getByRole('button', { name: 'Sauvegarde : Physique' }).click();
    await page.getByRole('button', { name: /Derniers jets \(1\)/ }).waitFor();
    await page.getByRole('button', { name: "Jet d'initiative" }).click();
    await page.getByRole('button', { name: /Derniers jets \(2\)/ }).waitFor();
    await page.getByRole('button', { name: "Pistolet d'essai", exact: true }).click();
    await page.getByRole('button', { name: /Derniers jets \(3\)/ }).waitFor();
    assert.equal(await page.getByRole('dialog').count(), 0);
    await ctx.close();
  });

  it('bord : « Lancer » reste désactivé tant qu’aucune caractéristique n’est choisie, avec « Choisissez une caractéristique. »', async () => {
    const { page, ctx } = await ouvrir('Léa');
    await page.getByRole('button', { name: 'Bricolage', exact: true }).click();
    const boite = page.getByRole('dialog');
    await boite.getByText('Choisissez une caractéristique.').waitFor();
    assert.equal(await boite.getByRole('button', { name: 'Lancer' }).isDisabled(), true);
    await boite.getByRole('radio', { name: 'Intelligence' }).click();
    assert.equal(await boite.getByRole('button', { name: 'Lancer' }).isDisabled(), false);
    await ctx.close();
  });

  it('une charge touchée : « 9 / 10 » gardé au rechargement, puis « recharger » rend « 10 / 10 »', async () => {
    const { page, ctx } = await ouvrir('Léa');
    await Promise.all([
      page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.request().method() === 'PUT' && r.status() === 200),
      page.getByRole('button', { name: "Utiliser une charge : Pistolet d'essai" }).click(),
    ]);
    await page.getByText('9 / 10').first().waitFor();
    await page.reload();
    await page.getByText('9 / 10').first().waitFor();
    await Promise.all([
      page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.request().method() === 'PUT' && r.status() === 200),
      page.getByText('recharger', { exact: true }).first().click(),
    ]);
    await page.getByText('10 / 10').first().waitFor();
    assert.equal(await page.getByText('recharger', { exact: true }).count(), 0, '« recharger » absent quand c’est plein');
    await ctx.close();
  });

  it('conflit : la fiche écrite entre-temps par la route — la valeur revient, « Cette fiche a changé » et « Recharger » paraissent, « Recharger » montre la nouvelle valeur', async () => {
    const { page, ctx } = await ouvrir('Léa');
    const v = (await (await page.request.get(`${API()}/${marta}`)).json()) as Any;
    const r = await page.request.put(`${API()}/${marta}/jeu`, { data: { version_jeu: v.version_jeu, etat_jeu: { pv_actuels: 4 } } });
    assert.equal(r.status(), 200);
    await Promise.all([
      page.waitForResponse((x: Any) => x.url().endsWith('/jeu') && x.request().method() === 'PUT' && x.status() === 409),
      page.getByRole('button', { name: 'Retirer un point de vie' }).click(),
    ]);
    await page.getByText('Cette fiche a changé').waitFor();
    assert.equal(await page.getByRole('textbox', { name: 'Points de vie' }).inputValue(), '7');
    await page.getByRole('button', { name: 'Recharger' }).click();
    await page.getByText('Cette fiche a changé').waitFor({ state: 'detached' });
    assert.equal(await page.getByRole('textbox', { name: 'Points de vie' }).inputValue(), '4');
    await ctx.close();
  });

  it('hors-ligne : un jet marche encore ; un PV retiré revient avec « Connexion perdue — rien n’a été enregistré. » et « Réessayer »', async () => {
    const { page, ctx } = await ouvrir('Léa');
    await ctx.setOffline(true);
    await page.getByRole('button', { name: 'Sauvegarde : Mentale' }).click();
    await page.getByRole('button', { name: /Derniers jets \(1\)/ }).waitFor();
    await page.getByRole('button', { name: 'Retirer un point de vie' }).click();
    await page.getByText('Connexion perdue — rien n’a été enregistré.').or(page.getByText("Connexion perdue — rien n'a été enregistré.")).first().waitFor();
    await page.getByRole('button', { name: 'Réessayer' }).waitFor();
    assert.equal(await page.getByRole('textbox', { name: 'Points de vie' }).inputValue(), '7');
    await ctx.setOffline(false);
    await ctx.close();
  });

  it('Mira, MJ, sur Orlan « sans joueur » : elle a les commandes de jeu ; Teo, non membre, a « Page introuvable. » sur Marta', async () => {
    const m = await connecte(browser, srv.base, 'Mira');
    await m.page.setViewportSize({ width: 834, height: 1100 });
    await m.page.goto(`${base()}/${orlan}`);
    await m.page.getByRole('button', { name: 'Retirer un point de vie' }).waitFor();
    await m.ctx.close();
    const r = await connecte(browser, srv.base, 'Teo');
    await r.page.goto(`${base()}/${marta}`);
    await r.page.getByText('Page introuvable.').waitFor();
    assert.equal(await r.page.getByRole('button', { name: 'Retirer un point de vie' }).count(), 0);
    await r.ctx.close();
  });

  it('refus réel : le lien de Léa défait en base entre-temps — sa valeur revient, « Vous ne pouvez pas modifier ce personnage. » paraît, − / + disparaissent, et le rechargement répond « Page introuvable. »', async () => {
    const { page, ctx } = await ouvrir('Léa');
    const db = new Database(dbPath);
    const lien = (db.prepare('SELECT compte_id FROM swn_personnages WHERE id = ?').get(marta) as Any).compte_id;
    try {
      db.prepare('UPDATE swn_personnages SET compte_id = NULL WHERE id = ?').run(marta);
      await page.getByRole('button', { name: 'Retirer un point de vie' }).click();
      await page.getByText('Vous ne pouvez pas modifier ce personnage.').waitFor();
      assert.equal(await page.getByRole('button', { name: 'Retirer un point de vie' }).count(), 0);
      assert.equal(await page.getByRole('button', { name: 'Ajouter un point de vie' }).count(), 0);
      assert.match(await page.locator('main').innerText(), /Points de vie\s+7\s+sur 7/);
      assert.equal((db.prepare('SELECT etat_jeu FROM swn_personnages WHERE id = ?').get(marta) as Any).etat_jeu, '{}', 'rien n’est écrit');
      await page.reload();
      await page.getByText('Page introuvable.').waitFor();
    } finally {
      db.prepare('UPDATE swn_personnages SET compte_id = ? WHERE id = ?').run(lien, marta);
      db.close();
    }
    await ctx.close();
  });
});

// Verification of kanevas-personnages-jouer: what the seed cannot show. Its characters are not psychic and its catalogue carries no
// roll code, so this block adds, on its own throw-away base and through the services, an invented talent with a 3d6 option, the two
// class codes and three invented characters linked to Léa: Ilo (psychic: 4 Effort points = 1 + Résonance 1 + SAG +1 + one threshold;
// strain at most 9, her CON), Noa (Expert) and Lio (Warrior). Sources: the fiche's « Livre », P-50 and E-45.
describe('E-45 jouer besoin : Effort, tension, journal, « Réessayer », relance, option 3d6, « si c’est raté »', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  const id: Record<string, number> = {};
  const base = () => `/univers/${univers}/outils/swn/personnages`;
  const API = () => `/api/univers/${univers}/outils/swn/personnages`;

  async function ouvrir(nom: string) {
    const c = await connecte(browser, srv.base, 'Léa');
    await c.page.setViewportSize({ width: 834, height: 1100 });
    const v = (await (await c.page.request.get(`${API()}/${id[nom]}`)).json()) as Any;
    const r = await c.page.request.put(`${API()}/${id[nom]}/jeu`, { data: { version_jeu: v.version_jeu, etat_jeu: {} } });
    assert.equal(r.status(), 200);
    await c.page.goto(`${base()}/${id[nom]}`);
    await c.page.getByRole('textbox', { name: 'Points de vie' }).waitFor();
    return c;
  }
  /** A gesture of play, waited for at its door. */
  const geste = (page: Any, faire: () => Promise<unknown>) => Promise.all([
    page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.request().method() === 'PUT' && r.status() === 200),
    faire(),
  ]);
  const clic = (page: Any, nom: string) => geste(page, () => page.getByRole('button', { name: nom, exact: true }).click());
  const jetons = (page: Any, mot: string) => page.getByRole('button', { name: new RegExp(`^Point d'Effort \\d : ${mot}$`) });

  before(async () => {
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-jouer-table-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    await a.ctx.close();
    const db = new Database(dbPath);
    const compte = (u: string) => (db.prepare('SELECT id FROM comptes WHERE username = ?').get(u) as Any).id as number;
    const antor = { compteId: compte('antor') };
    appliquerCatalogue(db, antor, { niveau: 'univers', id: univers }, 'swn/personnages', {
      catalogue: 'swn/personnages', version: '2026-12-essai-verification',
      classes: [
        { cle: 'lame', nom: 'Lame', donnees: { code: 'guerrier', rate_touche: true } },
        { cle: 'ingenieux', nom: 'Ingénieux', donnees: { code: 'expert', relance_competence: true } },
      ],
      talents: [
        { cle: 'as-du-volant', nom: 'As du volant', donnees: { type: 'non_combat', effets_calc: { des_test: { competence: 'conduite', des: 3, situation: 'en poursuite' } } } },
        { cle: 'main-sure', nom: 'Main sûre', donnees: { type: 'non_combat', effets_calc: { des_test: { competence: 'bricolage', des: 3 } } } },
      ],
      equipement: [{ cle: 'harnais-d-essai', nom: 'Harnais d’essai', donnees: { categorie: 'armure', ca: 15, enc: 2, effet_calc: { tests_attribut: { DEX: -1 } } } }],
    });
    const creation = {
      methode: 'repartition', attributs: { FOR: 7, DEX: 10, CON: 9, INT: 11, SAG: 14, CHA: 12 }, espece: 'humain', historique: 'vagabond', mode_historique: 'rapide',
      gains_historique: [{ table: 'rapide', code: 'conduite' }, { table: 'rapide', code: 'bricolage' }], loisir: 'visee', de_pv: 3,
    };
    const poser = (nom: string, classe: string, suite: Any, equipement: Any[] = [{ ligne: 1, id: 'pistolet-d-essai' }]) => {
      id[nom] = poserPersonnage(db, antor, univers, {
        nom, xp: 0, credits: 0, compteId: compte('lea'),
        histoire: { classe, identite: { nom }, creation: { ...creation, ...suite }, equipement } as Any,
      }).id;
    };
    poser('Ilo', 'medium', { talents: [{ id: 'sportif' }], competences_psy: ['resonance', 'resonance'], techniques: ['lecture-de-surface'] });
    poser('Noa', 'ingenieux', { talents: [{ id: 'as-du-volant' }, { id: 'sportif', source: 'expert' }] });
    poser('Lio', 'lame', { talents: [{ id: 'coriace' }, { id: 'tireur-d-elite', competence_bonus: 'visee', source: 'guerrier' }] });
    poser('Pia', 'ingenieux', { talents: [{ id: 'main-sure' }, { id: 'sportif', source: 'expert' }] }, [{ ligne: 1, id: 'harnais-d-essai' }]);
    db.close();
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Effort : « + scène », « + jour », « Fin de scène » et « Après une nuit » engagent et libèrent les jetons, gardés au rechargement', async () => {
    const { page, ctx } = await ouvrir('Ilo');
    await page.getByText('Effort : 4 libres sur 4').waitFor();
    await clic(page, '+ scène');
    await clic(page, '+ jour');
    await page.getByText('Effort : 2 libres sur 4').waitFor();
    await page.reload();
    await page.getByText('Effort : 2 libres sur 4').waitFor();
    assert.equal(await jetons(page, 'engagé pour la scène').count(), 1);
    assert.equal(await jetons(page, 'engagé pour le jour').count(), 1);
    await clic(page, 'Fin de scène');
    await page.getByText('Effort : 3 libres sur 4').waitFor();
    assert.equal(await jetons(page, 'engagé pour la scène').count(), 0);
    assert.equal(await jetons(page, 'engagé pour le jour').count(), 1, '« Fin de scène » garde l’Effort du jour');
    await clic(page, '+ scène');
    await clic(page, 'Après une nuit');
    await page.getByText('Effort : 4 libres sur 4').waitFor();
    assert.equal(await jetons(page, 'libre').count(), 4);
    await ctx.close();
  });

  it('Effort, bords : les 4 points engagés, « + scène » et « + jour » ne sont plus offerts ; un jeton engagé touché se libère', async () => {
    const { page, ctx } = await ouvrir('Ilo');
    for (const b of ['+ scène', '+ scène', '+ jour', '+ jour']) await clic(page, b);
    await page.getByText('Effort : 0 libre sur 4').waitFor();
    assert.equal(await page.getByRole('button', { name: '+ scène', exact: true }).count(), 0);
    assert.equal(await page.getByRole('button', { name: '+ jour', exact: true }).count(), 0);
    await geste(page, () => jetons(page, 'engagé pour le jour').first().click());
    await page.getByText('Effort : 1 libre sur 4').waitFor();
    await ctx.close();
  });

  it('tension système : + et − gardés au rechargement ; 10 au-delà du maximum 9 est refusé', async () => {
    const { page, ctx } = await ouvrir('Ilo');
    const tension = () => page.getByRole('textbox', { name: 'Tension système' });
    await clic(page, 'Ajouter un point de tension');
    await clic(page, 'Ajouter un point de tension');
    await clic(page, 'Retirer un point de tension');
    await page.reload();
    await tension().waitFor();
    assert.equal(await tension().inputValue(), '1');
    await tension().fill('10');
    await tension().press('Enter');
    await page.getByText('Entre 0 et 9.').waitFor();
    assert.equal(await tension().inputValue(), '1');
    await ctx.close();
  });

  it('journal : la tension, l’Effort et les charges sont dits en mots, et un jet n’y laisse aucune ligne', async () => {
    const { page, ctx } = await ouvrir('Ilo');
    await page.getByRole('button', { name: "Jet d'initiative" }).click();
    await clic(page, 'Ajouter un point de tension');
    await clic(page, '+ jour');
    await clic(page, "Utiliser une charge : Pistolet d'essai");
    await page.getByText('9 / 10').first().waitFor();
    await page.reload();
    await page.getByRole('tab', { name: 'Journal' }).click();
    await page.getByText('Charges changées').first().waitFor();
    assert.ok((await page.getByText('Effort changé').count()) >= 1);
    assert.ok((await page.getByText('Tension système changée').count()) >= 1);
    assert.doesNotMatch(await page.locator('main').innerText(), /initiative/i);
    await ctx.close();
  });

  it('connexion perdue puis revenue : rien n’est envoyé seul, « Réessayer » enregistre le PV retiré', async () => {
    const { page, ctx } = await ouvrir('Ilo');
    const pv = () => page.getByRole('textbox', { name: 'Points de vie' });
    const avant = Number(await pv().inputValue());
    await ctx.setOffline(true);
    await page.getByRole('button', { name: 'Retirer un point de vie' }).click();
    await page.getByRole('button', { name: 'Réessayer' }).waitFor();
    assert.equal(Number(await pv().inputValue()), avant);
    await ctx.setOffline(false);
    const lire = async () => ((await (await page.request.get(`${API()}/${id.Ilo}`)).json()) as Any).etat_jeu.pv_actuels;
    assert.equal(await lire(), undefined, 'rien n’est parti au retour de la connexion');
    await geste(page, () => page.getByRole('button', { name: 'Réessayer' }).click());
    assert.equal(await lire(), avant - 1);
    await page.reload();
    await pv().waitFor();
    assert.equal(Number(await pv().inputValue()), avant - 1);
    await ctx.close();
  });

  it('Expert au talent à option : 2 dés sans la cocher, 3 dont 2 gardés en la cochant, et « Raté ? Relancer » ajoute un jet qui ne se relance plus', async () => {
    const { page, ctx } = await ouvrir('Noa');
    const lancer = async (coche: boolean) => {
      await page.getByRole('button', { name: 'Conduite', exact: true }).click();
      const boite = page.getByRole('dialog');
      await boite.getByRole('radio', { name: 'Dextérité' }).click();
      if (coche) await boite.getByText('As du volant : en poursuite').click();
      await boite.getByRole('button', { name: 'Lancer' }).click();
    };
    const panneau = page.getByRole('region', { name: 'Derniers jets' });
    await lancer(false);
    await page.getByRole('button', { name: /Derniers jets \(1\)/ }).click();
    assert.equal(await panneau.locator('[aria-label$="gardé"]').count(), 2);
    assert.equal(await panneau.locator('[aria-label$="écarté"]').count(), 0);
    await lancer(true);
    const jets = panneau.getByText('Conduite · Dextérité');
    await jets.nth(1).waitFor();
    assert.equal(await panneau.locator('[aria-label$="gardé"]').count(), 4);
    assert.equal(await panneau.locator('[aria-label$="écarté"]').count(), 1);
    const relancer = panneau.getByRole('button', { name: 'Raté ? Relancer (Expert, une fois par scène)' });
    assert.equal(await relancer.count(), 2);
    await relancer.first().click();
    await jets.nth(2).waitFor();
    assert.equal(await relancer.count(), 2, 'le jet relancé n’offre pas de relance');
    await ctx.close();
  });

  it('Guerrier : le nom de l’arme lance l’attaque et ses dégâts, avec le rappel « Si c’est raté »', async () => {
    const { page, ctx } = await ouvrir('Lio');
    await page.getByRole('button', { name: "Pistolet d'essai", exact: true }).click();
    await page.getByRole('button', { name: /Derniers jets \(1\)/ }).click();
    const panneau = page.getByRole('region', { name: 'Derniers jets' });
    await panneau.getByText("Attaque : Pistolet d'essai").waitFor();
    await panneau.getByText(/^Dégâts 1d6/).waitFor();
    await panneau.getByText(/Si c'est raté : une fois par scène, l'attaque touche quand même/).waitFor();
    await ctx.close();
  });

  it('« Derniers jets » : d6 carré, d20 hexagone, d8 losange ; en-tête ardoise et dés aux couleurs de la maquette, en clair et en sombre', async () => {
    // Mockup docs/maquettes/e45-fiche-personnage.html, lines 150-157: header --f-ident, d20 --f-attr, d8 --f-comp, d6 #4a4740 dark / #2b2b2b light.
    const attendu = {
      dark: { tete: 'rgb(61, 74, 85)', d6: 'rgb(74, 71, 64)', d20: 'rgb(52, 85, 138)', d8: 'rgb(28, 107, 103)' },
      light: { tete: 'rgb(61, 74, 85)', d6: 'rgb(43, 43, 43)', d20: 'rgb(47, 79, 127)', d8: 'rgb(31, 111, 107)' },
    } as const;
    const obtenu: Any = {};
    for (const theme of ['dark', 'light'] as const) {
      const { page, ctx } = await ouvrir('Noa');
      await page.emulateMedia({ colorScheme: theme });
      await page.getByRole('button', { name: 'Conduite', exact: true }).click();
      const boite = page.getByRole('dialog');
      await boite.getByRole('radio', { name: 'Dextérité' }).click();
      await boite.getByRole('button', { name: 'Lancer' }).click();
      await page.getByRole('button', { name: 'Sauvegarde : Physique' }).click();
      await page.getByRole('button', { name: "Jet d'initiative" }).click();
      await page.getByRole('button', { name: "Pistolet d'essai", exact: true }).click();
      await page.getByRole('button', { name: /Derniers jets \(4\)/ }).click();
      const panneau = page.getByRole('region', { name: 'Derniers jets' });
      const des = (titre: string) => panneau.getByRole('listitem').filter({ hasText: titre }).locator('[data-de]');
      for (const [titre, faces] of [['Conduite', '6'], ['Sauvegarde : Physique', '20'], ['Initiative', '8'], ['Attaque : ', '20']] as const) {
        const d = des(titre).first();
        assert.equal(await d.getAttribute('data-de'), faces, titre);
        const forme = await d.evaluate((e: Any) => getComputedStyle(e).clipPath);
        const points = forme === 'none' ? 0 : forme.split(',').length;
        assert.equal(points, faces === '20' ? 6 : faces === '8' ? 4 : 0, `${titre} : forme ${forme}`);
      }
      const fond = (l: Any) => l.first().evaluate((e: Any) => getComputedStyle(e).backgroundColor);
      obtenu[theme] = {
        tete: await fond(panneau.locator('header')),
        d6: await fond(des('Conduite')),
        d20: await fond(des('Sauvegarde : Physique')),
        d8: await fond(des('Initiative')),
      };
      await ctx.close();
    }
    assert.deepEqual(obtenu, attendu);
  });

  it('Effort : les jetons engagés prennent la couleur de la famille psy, en clair et en sombre', async () => {
    for (const [theme, psy] of [['dark', 'rgb(95, 63, 147)'], ['light', 'rgb(93, 58, 142)']] as const) {
      const { page, ctx } = await ouvrir('Ilo');
      await page.emulateMedia({ colorScheme: theme });
      await clic(page, '+ jour');
      const disque = jetons(page, 'engagé pour le jour').first().locator('.jeton-point-disque');
      assert.equal(await disque.evaluate((e: Any) => getComputedStyle(e).backgroundColor), psy, theme);
      await ctx.close();
    }
  });

  it('« Derniers jets » garde les 20 derniers, le plus récent en tête', async () => {
    const { page, ctx } = await ouvrir('Noa');
    for (let i = 0; i < 20; i++) await page.getByRole('button', { name: 'Sauvegarde : Physique' }).click();
    await page.getByRole('button', { name: /Derniers jets \(20\)/ }).waitFor();
    await page.getByRole('button', { name: "Jet d'initiative" }).click();
    await page.getByRole('button', { name: /Derniers jets \(20\)/ }).click();
    const jets = page.getByRole('region', { name: 'Derniers jets' }).getByRole('listitem').filter({ hasText: /Initiative|Sauvegarde/ });
    await jets.filter({ hasText: 'Initiative' }).waitFor();
    assert.equal(await jets.count(), 20);
    assert.match(await jets.first().innerText(), /Initiative/);
    await ctx.close();
  });

  it('trois − de suite sur une porte lente : la valeur s’affiche aussitôt, une seule écriture en vol, les trois sont gardées', async () => {
    const { page, ctx } = await ouvrir('Ilo');
    const pv = page.getByRole('textbox', { name: 'Points de vie' });
    const avant = Number(await pv.inputValue());
    assert.ok(avant >= 3, String(avant));
    // The door holds each write until the test lets it go. One at a time: request and answer alternate.
    const ordre: string[] = [];
    const statuts: number[] = [];
    page.on('request', (q: Any) => { if (q.url().endsWith('/jeu')) ordre.push('écriture'); });
    page.on('response', (r: Any) => { if (r.url().endsWith('/jeu')) { ordre.push('réponse'); statuts.push(r.status()); } });
    const retenues: Any[] = [];
    let arrivee: () => void = () => {};
    await page.route(/\/jeu$/, (r: Any) => { retenues.push(r); arrivee(); });
    const prochaine = () => new Promise<void>((ok) => { arrivee = ok; });
    let suivante = prochaine();
    const moins = page.getByRole('button', { name: 'Retirer un point de vie' });
    await moins.click();
    await moins.click();
    await moins.click();
    assert.equal(Number(await pv.inputValue()), avant - 3, 'la valeur s’affiche sans attendre la réponse');
    for (let i = 0; i < 3; i++) {
      await suivante;
      suivante = prochaine();
      await Promise.all([page.waitForResponse((r: Any) => r.url().endsWith('/jeu')), retenues[i].continue()]);
    }
    assert.deepEqual(ordre, ['écriture', 'réponse', 'écriture', 'réponse', 'écriture', 'réponse']);
    assert.deepEqual(statuts, [200, 200, 200]);
    await page.unroute(/\/jeu$/);
    await page.reload();
    await pv.waitFor();
    assert.equal(Number(await pv.inputValue()), avant - 3);
    await ctx.close();
  });

  it('échec du serveur (500, valeur inventée) : la valeur revient, « Connexion perdue — rien n’a été enregistré. » et « Réessayer » enregistre', async () => {
    const { page, ctx } = await ouvrir('Noa');
    const pv = page.getByRole('textbox', { name: 'Points de vie' });
    const avant = Number(await pv.inputValue());
    await page.route(/\/jeu$/, (r: Any) => r.fulfill({ status: 500, json: { statusCode: 500, error: 'Internal Server Error' } }));
    await page.getByRole('button', { name: 'Retirer un point de vie' }).click();
    await page.getByText(/Connexion perdue — rien n['’]a été enregistré\./).waitFor();
    assert.equal(Number(await pv.inputValue()), avant);
    await page.unroute(/\/jeu$/);
    await geste(page, () => page.getByRole('button', { name: 'Réessayer' }).click());
    assert.equal(Number(await pv.inputValue()), avant - 1);
    await ctx.close();
  });

  it('conflit : les jets du panneau sont gardés, avant et après « Recharger »', async () => {
    const { page, ctx } = await ouvrir('Noa');
    await page.getByRole('button', { name: 'Sauvegarde : Physique' }).click();
    await page.getByRole('button', { name: /Derniers jets \(1\)/ }).waitFor();
    const v = (await (await page.request.get(`${API()}/${id.Noa}`)).json()) as Any;
    assert.equal((await page.request.put(`${API()}/${id.Noa}/jeu`, { data: { version_jeu: v.version_jeu, etat_jeu: { pv_actuels: 1 } } })).status(), 200);
    await page.getByRole('button', { name: 'Retirer un point de vie' }).click();
    await page.getByText('Cette fiche a changé').waitFor();
    await page.getByRole('button', { name: /Derniers jets \(1\)/ }).waitFor();
    await page.getByRole('button', { name: 'Recharger' }).click();
    await page.getByText('Cette fiche a changé').waitFor({ state: 'detached' });
    assert.equal(await page.getByRole('textbox', { name: 'Points de vie' }).inputValue(), '1');
    await page.getByRole('button', { name: /Derniers jets \(1\)/ }).waitFor();
    await ctx.close();
  });

  it('refus : les noms et les cases ne lancent plus rien, le panneau et ses jets restent', async () => {
    const { page, ctx } = await ouvrir('Noa');
    await page.getByRole('button', { name: 'Sauvegarde : Physique' }).click();
    await page.getByRole('button', { name: /Derniers jets \(1\)/ }).waitFor();
    await page.route(/\/jeu$/, (r: Any) => r.fulfill({ status: 404, json: { statusCode: 404, error: 'Not Found' } }));
    await page.getByRole('button', { name: 'Retirer un point de vie' }).click();
    await page.getByText('Vous ne pouvez pas modifier ce personnage.').waitFor();
    for (const nom of ['Sauvegarde : Physique', "Jet d'initiative", "Pistolet d'essai", 'Conduite', '+ scène', "Utiliser une charge : Pistolet d'essai"]) {
      assert.equal(await page.getByRole('button', { name: nom, exact: true }).count(), 0, nom);
    }
    await page.getByRole('button', { name: /Derniers jets \(1\)/ }).waitFor();
    await ctx.close();
  });

  it('talent toujours appliqué et pénalité d’armure : la boîte les dit sans rien à cocher, le jet garde 2 dés sur 3', async () => {
    const { page, ctx } = await ouvrir('Pia');
    await page.getByRole('button', { name: 'Bricolage', exact: true }).click();
    const boite = page.getByRole('dialog');
    await boite.getByRole('radio', { name: 'Dextérité' }).click();
    await boite.getByText(/Main sûre/).waitFor();
    assert.equal(await boite.getByRole('switch').count() + await boite.getByRole('checkbox').count(), 0);
    await boite.getByText(/armure/i).waitFor();
    await boite.getByRole('button', { name: 'Lancer' }).click();
    await page.getByRole('button', { name: /Derniers jets \(1\)/ }).click();
    const panneau = page.getByRole('region', { name: 'Derniers jets' });
    await panneau.getByText('Bricolage · Dextérité').waitFor();
    assert.equal(await panneau.locator('[aria-label$="gardé"]').count(), 2);
    assert.equal(await panneau.locator('[aria-label$="écarté"]').count(), 1);
    assert.match(await panneau.innerText(), /armure/i);
    await ctx.close();
  });

  // B-189, E-45 « Format »: tablet first, 44 px targets under `pointer: coarse`.
  it('tablette (pointeur grossier) : « + scène », « + jour », « Fin de scène », « Après une nuit », « utiliser » et « recharger » font au moins 44 px de haut', async () => {
    const c = await ouvrir('Ilo');
    const storageState = await c.ctx.storageState();
    await c.ctx.close();
    const ctx = await browser.newContext({ storageState, hasTouch: true, isMobile: true, viewport: { width: 834, height: 1100 }, baseURL: srv.base });
    const page = await ctx.newPage();
    await page.goto(`${base()}/${id.Ilo}`);
    await page.getByRole('textbox', { name: 'Points de vie' }).waitFor();
    assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), true);
    await geste(page, () => page.getByRole('button', { name: '+ scène', exact: true }).tap());
    await geste(page, () => page.getByRole('button', { name: "Utiliser une charge : Pistolet d'essai" }).tap());
    const hauteurs: Record<string, number> = {};
    for (const nom of ['+ scène', '+ jour', 'Fin de scène', 'Après une nuit', "Utiliser une charge : Pistolet d'essai", "Recharger : Pistolet d'essai"]) {
      hauteurs[nom] = Math.round((await page.getByRole('button', { name: nom, exact: true }).boundingBox()).height);
    }
    // The same two buttons are also drawn on « Équipement », outside the « Charges » block.
    await page.getByRole('tab', { name: 'Équipement' }).click();
    for (const nom of ["Utiliser une charge : Pistolet d'essai", "Recharger : Pistolet d'essai"]) {
      // The panel is named: right after the click the « Fiche » panel, with buttons of the same names, may still be there.
      const bouton = page.getByRole('tabpanel', { name: 'Équipement' }).getByRole('button', { name: nom, exact: true });
      await bouton.waitFor();
      hauteurs[`Équipement, ${nom}`] = Math.round((await bouton.boundingBox()).height);
    }
    await ctx.close();
    assert.deepEqual(Object.entries(hauteurs).filter(([, h]) => h < 44), [], 'commandes de jeu sous 44 px');

    // B-189, landscape: scrolled to, the « Charges » block is nowhere under the folded « Derniers jets » button, which floats.
    const couverts: string[] = [];
    for (const viewport of [{ width: 1180, height: 820 }, { width: 1024, height: 768 }]) {
      const paysage = await browser.newContext({ storageState, hasTouch: true, isMobile: true, viewport, baseURL: srv.base });
      const p = await paysage.newPage();
      const liste = ((await (await p.request.get(API())).json()) as Any).personnages;
      const marta = liste.find((x: Any) => x.nom === 'Marta Venn').id;
      const v = (await (await p.request.get(`${API()}/${marta}`)).json()) as Any;
      assert.equal((await p.request.put(`${API()}/${marta}/jeu`, { data: { version_jeu: v.version_jeu, etat_jeu: {} } })).status(), 200);
      await p.goto(`${base()}/${marta}`);
      await geste(p, () => p.getByRole('button', { name: "Utiliser une charge : Pistolet d'essai" }).tap());
      const bloc = p.locator('.jeu-charges');
      await bloc.getByText('9 / 10').waitFor();
      assert.equal(await p.getByRole('button', { name: /Derniers jets/ }).getAttribute('aria-expanded'), 'false');
      await bloc.evaluate((e: Any) => e.scrollIntoView({ block: 'center' }));
      const vus = [bloc.getByText('9 / 10'), ...(await bloc.getByRole('button').all())];
      assert.ok(vus.length >= 13, `compte, dix jetons, « utiliser » et « recharger » : ${vus.length}`);
      for (const [i, cible] of vus.entries()) {
        const sous = await cible.evaluate((e: Any) => {
          const r = e.getBoundingClientRect();
          return [[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]].filter(([x, y]) => {
            const h = (globalThis as Any).document.elementFromPoint(r.left + r.width * x, r.top + r.height * y);
            return !h || h.closest('.panneau-jets') !== null;
          }).length;
        });
        if (sous) couverts.push(`${viewport.width}x${viewport.height} élément ${i} : ${sous}/5 points couverts`);
      }
      await paysage.close();
    }
    assert.deepEqual(couverts, [], 'commandes de charges sous le bouton « Derniers jets »');
  });
});

// The states of docs/systemes/outils/personnages-jeu.md « States » that the blocks above leave out — the page's « Connexion perdue. », a failing
// « Recharger », a failed-write message that a later saved gesture does not erase. Written from the need, not from the code.
describe('E-45 jouer besoin : états d’écriture et de connexion', { skip: skipBrowser, timeout: 300000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let marta = 0;
  const API = () => `/api/univers/${univers}/outils/swn/personnages`;
  const RIEN_ENREGISTRE = /^Connexion perdue — rien n['’]a été enregistré\./;

  /** Léa on Marta, from an empty state of play. */
  async function ouvrir() {
    const c = await connecte(browser, srv.base, 'Léa');
    await c.page.setViewportSize({ width: 834, height: 1100 });
    const v = (await (await c.page.request.get(`${API()}/${marta}`)).json()) as Any;
    assert.equal((await c.page.request.put(`${API()}/${marta}/jeu`, { data: { version_jeu: v.version_jeu, etat_jeu: {} } })).status(), 200);
    await c.page.goto(`/univers/${univers}/outils/swn/personnages/${marta}`);
    await c.page.getByRole('textbox', { name: 'Points de vie' }).waitFor();
    return c;
  }
  const pv = (page: Any) => page.getByRole('textbox', { name: 'Points de vie' }).inputValue();
  const retirer = (page: Any) => page.getByRole('button', { name: 'Retirer un point de vie' }).click();

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    marta = ((await (await a.page.request.get(API())).json()) as Any).personnages.find((p: Any) => p.nom === 'Marta Venn').id;
    await a.ctx.close();
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('réseau coupé : « Connexion perdue. » paraît sur la page', async () => {
    const { page, ctx } = await ouvrir();
    assert.equal(await page.getByText('Connexion perdue.', { exact: true }).count(), 0);
    await ctx.setOffline(true);
    await retirer(page);
    await page.getByText('Connexion perdue.', { exact: true }).waitFor({ timeout: 15000 });
    await ctx.setOffline(false);
    await ctx.close();
  });

  it('« Recharger » qui échoue : « Réessayer » paraît, et le toucher recharge la valeur écrite entre-temps', async () => {
    const { page, ctx } = await ouvrir();
    const v = (await (await page.request.get(`${API()}/${marta}`)).json()) as Any;
    assert.equal((await page.request.put(`${API()}/${marta}/jeu`, { data: { version_jeu: v.version_jeu, etat_jeu: { pv_actuels: 4 } } })).status(), 200);
    await retirer(page);
    await page.getByText('Cette fiche a changé').waitFor({ timeout: 15000 });
    const lecture = new RegExp(`/outils/swn/personnages/${marta}$`);
    await page.route(lecture, (r: Any) => r.fulfill({ status: 500, json: { statusCode: 500, error: 'Internal Server Error', message: 'panne inventée' } }));
    await page.getByRole('button', { name: 'Recharger' }).click();
    const reessayer = page.getByRole('button', { name: 'Réessayer' });
    await reessayer.waitFor({ timeout: 15000 });
    assert.equal(await pv(page), '7');
    await page.unroute(lecture);
    await reessayer.click();
    await reessayer.waitFor({ state: 'detached', timeout: 15000 });
    await page.getByText('Cette fiche a changé').waitFor({ state: 'detached', timeout: 15000 });
    assert.equal(await pv(page), '4');
    await ctx.close();
  });

  it('une écriture ratée reste dite, avec « Réessayer », même quand un geste suivant est enregistré', async () => {
    const { page, ctx } = await ouvrir();
    await page.route(/\/jeu$/, (r: Any) => r.fulfill({ status: 500, json: { statusCode: 500, error: 'Internal Server Error' } }));
    await retirer(page);
    await page.getByText(RIEN_ENREGISTRE).waitFor({ timeout: 15000 });
    assert.equal(await pv(page), '7');
    await page.unroute(/\/jeu$/);
    const ecrit = page.waitForResponse((x: Any) => x.url().endsWith('/jeu') && x.request().method() === 'PUT' && x.status() === 200);
    await retirer(page);
    await ecrit;
    assert.equal(await pv(page), '6');
    assert.equal(await page.getByText(RIEN_ENREGISTRE).count(), 1);
    assert.equal(await page.getByRole('button', { name: 'Réessayer' }).count(), 1);
    await ctx.close();
  });
});

// Verification of kanevas-personnages-jouer, the edges the blocks above leave: written from E-45 in play (docs/systemes/outils/
// personnages-jeu.md) and AD-personnages-jouer-1, 2, 4, 5. Seed Marta Venn (Léa: 7 hit points at most, a Pistolet d'essai with 10
// charges) plus one invented psychic character, Ilo (4 Effort points, strain at most 9).
describe('E-45 jouer bords : saisie puis bouton, file abandonnée, jets gardés dans la page, charges à zéro, Effort', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let dbPath = '';
  let univers = 0;
  let marta = 0;
  let ilo = 0;
  const base = () => `/univers/${univers}/outils/swn/personnages`;
  const API = () => `/api/univers/${univers}/outils/swn/personnages`;

  /** Léa opens a character whose state of play is first put to `etat` through the route. */
  async function ouvrir(pid: number, etat: object = {}) {
    const c = await connecte(browser, srv.base, 'Léa');
    await c.page.setViewportSize({ width: 834, height: 1100 });
    const v = (await (await c.page.request.get(`${API()}/${pid}`)).json()) as Any;
    const r = await c.page.request.put(`${API()}/${pid}/jeu`, { data: { version_jeu: v.version_jeu, etat_jeu: etat } });
    assert.equal(r.status(), 200);
    await c.page.goto(`${base()}/${pid}`);
    await c.page.getByRole('textbox', { name: 'Points de vie' }).waitFor();
    return c;
  }
  const geste = (page: Any, faire: () => Promise<unknown>) => Promise.all([
    page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.request().method() === 'PUT' && r.status() === 200),
    faire(),
  ]);
  const bouton = (page: Any, nom: string) => page.getByRole('button', { name: nom, exact: true });
  const etat = async (page: Any, pid: number) => ((await (await page.request.get(`${API()}/${pid}`)).json()) as Any).etat_jeu;

  before(async () => {
    dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-jouer-bords-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    marta = ((await (await a.page.request.get(API())).json()) as Any).personnages.find((p: Any) => p.nom === 'Marta Venn').id;
    await a.ctx.close();
    const db = new Database(dbPath);
    const compte = (u: string) => (db.prepare('SELECT id FROM comptes WHERE username = ?').get(u) as Any).id as number;
    ilo = poserPersonnage(db, { compteId: compte('antor') }, univers, {
      nom: 'Ilo', xp: 0, credits: 0, compteId: compte('lea'),
      histoire: {
        classe: 'medium', identite: { nom: 'Ilo' },
        creation: {
          methode: 'repartition', attributs: { FOR: 7, DEX: 10, CON: 9, INT: 11, SAG: 14, CHA: 12 }, espece: 'humain', historique: 'vagabond',
          mode_historique: 'rapide', gains_historique: [{ table: 'rapide', code: 'conduite' }, { table: 'rapide', code: 'bricolage' }],
          loisir: 'visee', de_pv: 3, talents: [{ id: 'sportif' }], competences_psy: ['resonance', 'resonance'], techniques: ['lecture-de-surface'],
        },
        equipement: [{ ligne: 1, id: 'pistolet-d-essai' }],
      } as Any,
    }).id;
    db.close();
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Léa tape 5 et touche « − » sans valider : le geste part de la valeur tapée, 4 est gardé', async () => {
    const { page, ctx } = await ouvrir(marta);
    const pv = page.getByRole('textbox', { name: 'Points de vie' });
    await pv.fill('5');
    const ecrit = page.waitForResponse((r: Any) => r.url().endsWith('/jeu') && r.request().postDataJSON()?.etat_jeu?.pv_actuels === 4);
    await bouton(page, 'Retirer un point de vie').click();
    await ecrit;
    assert.equal((await etat(page, marta)).pv_actuels, 4);
    assert.equal(await pv.inputValue(), '4');
    await ctx.close();
  });

  it('trois − de suite, la première écriture échoue : rien d’autre ne part, 7 revient, « Réessayer » enregistre 4', async () => {
    const { page, ctx } = await ouvrir(marta);
    const pv = page.getByRole('textbox', { name: 'Points de vie' });
    let ecritures = 0;
    page.on('request', (q: Any) => { if (q.url().endsWith('/jeu')) ecritures++; });
    let arrive: (r: Any) => void = () => {};
    const premiere = new Promise<Any>((ok) => { arrive = ok; });
    await page.route(/\/jeu$/, (r: Any) => { arrive(r); });
    const moins = bouton(page, 'Retirer un point de vie');
    await moins.click();
    await moins.click();
    await moins.click();
    assert.equal(await pv.inputValue(), '4');
    const retenue = await premiere;
    await retenue.fulfill({ status: 500, json: { statusCode: 500, error: 'Internal Server Error' } });
    await page.getByText(/Connexion perdue — rien n['’]a été enregistré\./).waitFor();
    assert.equal(await pv.inputValue(), '7');
    assert.equal(ecritures, 1, 'les gestes en file sont abandonnés');
    await page.unroute(/\/jeu$/);
    await geste(page, () => bouton(page, 'Réessayer').click());
    assert.equal(await pv.inputValue(), '4');
    assert.equal((await etat(page, marta)).pv_actuels, 4);
    assert.equal(ecritures, 2);
    await ctx.close();
  });

  it('sauvegarde, initiative, arme, compétence : aucune requête ne part et le navigateur ne garde rien', async () => {
    const { page, ctx } = await ouvrir(marta);
    await page.getByRole('list', { name: 'Compétences' }).waitFor();
    await page.waitForLoadState('load');
    const garde = () => page.evaluate(() => {
      const w = globalThis as Any;
      return JSON.stringify([{ ...w.localStorage }, { ...w.sessionStorage }, w.document.cookie]);
    });
    const avant = await garde();
    const requetes: string[] = [];
    ctx.on('request', (q: Any) => requetes.push(`${q.method()} ${q.url()}`));
    await bouton(page, 'Sauvegarde : Physique').click();
    await bouton(page, "Jet d'initiative").click();
    await bouton(page, "Pistolet d'essai").click();
    await bouton(page, 'Bricolage').click();
    const boite = page.getByRole('dialog');
    await boite.getByRole('radio', { name: 'Intelligence' }).click();
    await boite.getByRole('button', { name: 'Lancer' }).click();
    await page.getByRole('button', { name: /Derniers jets \(4\)/ }).waitFor();
    assert.deepEqual(requetes, []);
    assert.equal(await garde(), avant);
    await ctx.close();
  });

  it('à 0 charge : « utiliser » n’est plus offert, « recharger » l’est ; un jeton vide touché rend une charge', async () => {
    const { page, ctx } = await ouvrir(marta, { lignes: { 1: { charges_restantes: 0 } } });
    const cadre = page.getByRole('list', { name: 'Charges' });
    await cadre.getByText('0 / 10').waitFor();
    assert.equal(await cadre.getByRole('button', { name: /^Utiliser une charge/ }).count(), 0);
    assert.equal(await cadre.getByRole('button', { name: /^Recharger/ }).count(), 1);
    await geste(page, () => cadre.getByRole('button', { name: /^Charge 1 de Pistolet d'essai/ }).click());
    await cadre.getByText('1 / 10').waitFor();
    assert.equal(await cadre.getByRole('button', { name: /^Utiliser une charge/ }).count(), 1);
    await ctx.close();
  });

  it('Effort : « Fin de scène » seulement avec un point de scène, « Après une nuit » avec un point engagé, et la tension reste', async () => {
    const { page, ctx } = await ouvrir(ilo, { tension: 2 });
    await page.getByText('Effort : 4 libres sur 4').waitFor();
    assert.equal(await bouton(page, 'Fin de scène').count(), 0, 'rien d’engagé');
    assert.equal(await bouton(page, 'Après une nuit').count(), 0, 'rien d’engagé');
    await geste(page, () => bouton(page, '+ jour').click());
    assert.equal(await bouton(page, 'Fin de scène').count(), 0, 'seul un point du jour');
    assert.equal(await bouton(page, 'Après une nuit').count(), 1);
    await geste(page, () => bouton(page, '+ scène').click());
    assert.equal(await bouton(page, 'Fin de scène').count(), 1);
    await geste(page, () => bouton(page, 'Après une nuit').click());
    await page.getByText('Effort : 4 libres sur 4').waitFor();
    assert.equal(await page.getByRole('textbox', { name: 'Tension système' }).inputValue(), '2');
    assert.deepEqual(await etat(page, ilo), { tension: 2 });
    await ctx.close();
  });

  it('la compétence à qui le catalogue donne une caractéristique s’ouvre avec elle choisie, « Lancer » prêt', async () => {
    const db = new Database(dbPath);
    const ligne = db.prepare("SELECT donnees FROM swn_catalogue_competences WHERE univers_id = ? AND cle = 'bricolage'").get(univers) as Any;
    const poser = (d: string) => db.prepare("UPDATE swn_catalogue_competences SET donnees = ? WHERE univers_id = ? AND cle = 'bricolage'").run(d, univers);
    poser(JSON.stringify({ ...JSON.parse(ligne.donnees ?? '{}'), attribut: 'INT' }));
    try {
      const { page, ctx } = await ouvrir(marta);
      await bouton(page, 'Bricolage').click();
      const boite = page.getByRole('dialog');
      assert.equal(await boite.getByRole('radio', { name: 'Intelligence' }).getAttribute('aria-checked'), 'true');
      assert.equal(await boite.getByRole('button', { name: 'Lancer' }).isDisabled(), false);
      await ctx.close();
    } finally {
      poser(ligne.donnees);
      db.close();
    }
  });
});
