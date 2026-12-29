// ecrans: outil
// Tests d'ensemble de kanevas-personnages-monter à l'écran (E-45), écrits depuis le critère de sortie — pas depuis le code : la joueuse
// passe du niveau 1 au niveau 2 avec un talent et ses PV lancés ; un psychique inventé prend sa technique gratuite ; l'en-tête dit la
// conformité aux règles. Les effets et les refus sont prouvés à la porte (`src/outils/swn/routes-personnages-monter-ensemble-besoin.test.ts`).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { openDb } from '../db/db.js';
import { launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const CAPTURES = process.env.CAPTURES_MONTER_ENSEMBLE;

describe('E-45, monter de niveau : le parcours de la fiche', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let marta = 0;
  let psy = 0;
  const fichier = join(mkdtempSync(join(tmpdir(), 'kanevas-monter-ens-')), 'k.db');
  const page45 = (id: number) => `/univers/${univers}/outils/swn/personnages/${id}`;
  const API = (id: number) => `/api/univers/${univers}/outils/swn/personnages/${id}`;

  const base = <T>(f: (db: Any) => T): T => {
    const db = openDb(fichier);
    try { return f(db); } finally { db.close(); }
  };
  const ouvre = async (qui: string, id: number, theme: 'light' | 'dark' = 'light') => {
    const ctx = await browser.newContext({ baseURL: srv.base, viewport: { width: 834, height: 1100 }, colorScheme: theme });
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    await page.goto('/connexion-bouchon');
    await page.getByRole('button', { name: new RegExp(`^Se connecter en tant que ${qui}$`, 'i') }).click();
    await page.waitForURL((u: Any) => !u.pathname.startsWith('/connexion'));
    await page.goto(page45(id));
    await page.getByRole('heading', { level: 1 }).waitFor();
    return { page, ctx };
  };
  const bouton = (page: Any, nom: string | RegExp) => page.getByRole('button', { name: nom, exact: typeof nom === 'string' });
  const bandeau = (page: Any) => page.getByRole('region', { name: 'Passage au niveau 2' });
  const capture = async (page: Any, nom: string) => {
    if (!CAPTURES) return;
    mkdirSync(CAPTURES, { recursive: true });
    await page.screenshot({ path: join(CAPTURES, `${nom}.png`), fullPage: true });
  };
  /** Presses and waits for the answer of the action's route. */
  const agir = async (page: Any, geste: () => Promise<unknown>) => {
    const reponse = page.waitForResponse((r: Any) => r.request().method() === 'POST' && r.url().endsWith('/actions'));
    await geste();
    assert.equal((await reponse).status(), 200);
  };

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: fichier });
    browser = await launch();
    base((db) => {
      univers = (db.prepare('SELECT id FROM univers WHERE nom = ?').get("Éneria d'essai") as Any).id;
      marta = (db.prepare("SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").get() as Any).id;
      const lea = (db.prepare("SELECT id FROM comptes WHERE username = 'lea'").get() as Any).id;
      const histoire = {
        classe: 'medium', identite: { nom: 'Ysolde Varan' },
        creation: { methode: 'import', instantane: { niveau: 1, attributs: { FOR: 10, DEX: 10, CON: 10, INT: 10, SAG: 10, CHA: 10 }, competences: { resonance: 0 }, talents: [], techniques: [], pv_max: 6 } },
      };
      psy = Number(db.prepare(`INSERT INTO swn_personnages
        (univers_id, cle, compte_id, histoire, etat_jeu, xp, credits, version_reglages, version_catalogue, resultat)
        SELECT univers_id, 'ysolde-varan', ?, ?, '{}', 2, 0, version_reglages, version_catalogue, resultat FROM swn_personnages WHERE id = ?`)
        .run(lea, JSON.stringify(histoire), marta).lastInsertRowid);
    });
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Léa lit la marque, passe Marta au niveau 2, achète, prend un talent, lance ses PV, finit ; Mira seule peut relancer', async () => {
    const mira = await ouvre('Mira', marta);
    const version = (await (await mira.page.request.get(API(marta))).json()).version;
    assert.equal((await mira.page.request.post(`${API(marta)}/xp`, { data: { ajout: 1, version } })).status(), 200);

    const { page } = await ouvre('Léa', marta);
    await page.getByText('Conforme aux règles').first().waitFor();
    assert.equal(await bandeau(page).count(), 0);
    await agir(page, () => bouton(page, 'Passer au niveau 2').click());
    const b = bandeau(page);
    await b.waitFor();
    await b.getByText(/3\s*libres/).waitFor();
    assert.equal(await bouton(page, 'C’est fini'.replace('’', "'")).isDisabled(), true);

    await agir(page, () => bouton(page, /, Furtivité$/).click());
    await bouton(page, 'annuler, Furtivité').waitFor();
    await b.getByText(/1\s*libres?/).waitFor();
    await capture(page, 'a-lancer-clair');

    await page.getByRole('tab', { name: /Talents et classe/ }).click();
    const carte = page.getByRole('article', { name: 'Sportif' });
    await agir(page, () => carte.getByRole('button', { name: /^Prendre/ }).click());
    await page.getByText('✓ pris au niveau 2').waitFor();
    await capture(page, 'talent-clair');

    await page.getByRole('tab', { name: /^Fiche/ }).click();
    await agir(page, () => bouton(page, 'Lancer pour moi').click());
    await bouton(page, 'Lancer pour moi').waitFor({ state: 'detached' });
    await page.getByText(/le maximum passe de 7 à \d+/).waitFor();
    assert.equal(await bouton(page, 'Relancer').count(), 0);
    await capture(page, 'fini-possible-clair');

    const gm = await ouvre('Mira', marta);
    await bouton(gm.page, 'Changer les choix du niveau 2').click();
    await bouton(gm.page, /Relancer/).waitFor();
    await capture(gm.page, 'mj-clair');
    const sombre = await ouvre('Mira', marta, 'dark');
    await bouton(sombre.page, 'Changer les choix du niveau 2').click();
    await bandeau(sombre.page).waitFor();
    await capture(sombre.page, 'mj-sombre');

    await bouton(page, 'C\'est fini').click();
    await b.waitFor({ state: 'detached' });
    await bouton(page, 'Changer les choix du niveau 2').waitFor();
    assert.equal(await bouton(page, 'Lancer pour moi').count(), 0);
    await page.reload();
    await bouton(page, 'Changer les choix du niveau 2').waitFor();
    assert.equal(await bandeau(page).count(), 0);
    await page.getByText('Conforme aux règles').first().waitFor();
  });

  it('un psychique inventé achète sa discipline, prend sa technique gratuite, et la perd avec l’achat', async () => {
    const { page } = await ouvre('Léa', psy);
    await agir(page, () => bouton(page, 'Passer au niveau 2').click());
    const b = bandeau(page);
    await b.waitFor();
    assert.equal(await b.getByText('Une technique gratuite').count(), 0);
    await agir(page, () => bouton(page, /, Résonance$/).first().click());
    await b.getByText('Une technique gratuite').waitFor();
    await page.getByRole('tab', { name: /Talents et classe/ }).click();
    await agir(page, () => bouton(page, /^Prendre gratuitement/).click());
    await bouton(page, /^Retirer/).waitFor();
    await capture(page, 'psy-talents-clair');
    await agir(page, () => bouton(page, /^Retirer/).click());
    await bouton(page, /^Prendre gratuitement/).waitFor();
    await agir(page, () => bouton(page, /^Prendre gratuitement/).click());
    await bouton(page, /^Retirer/).waitFor();
    await page.getByRole('tab', { name: /^Fiche/ }).click();
    await agir(page, () => bouton(page, 'annuler, Résonance').first().click());
    await b.getByText('Une technique gratuite').waitFor({ state: 'detached' });
    await page.getByRole('tab', { name: /Talents et classe/ }).click();
    await page.getByRole('article', { name: 'Sportif' }).waitFor();
    assert.equal(await bouton(page, /^Retirer/).count(), 0);
    const dark = await ouvre('Léa', psy, 'dark');
    await dark.page.getByRole('tab', { name: /Talents et classe/ }).click();
    await capture(dark.page, 'psy-talents-sombre');
  });

  it('le calcul des PV du niveau s’écrit avec le modificateur signé : « CON +0 »', async () => {
    const id = base((db) => Number(db.prepare(`INSERT INTO swn_personnages
      (univers_id, cle, compte_id, histoire, etat_jeu, xp, credits, version_reglages, version_catalogue, resultat)
      SELECT univers_id, 'calcul-ecrit', (SELECT id FROM comptes WHERE username = 'lea'), json_set(histoire, '$.niveaux', json('[]'), '$.identite.nom', 'Calcul Écrit'),
        '{}', 2, 0, version_reglages, version_catalogue, resultat FROM swn_personnages WHERE id = ?`).run(marta).lastInsertRowid));
    const { page } = await ouvre('Léa', id);
    for (const action of [{ geste: 'passer_niveau' }, { geste: 'poser_des_pv', niveau: 2, des: [3, 4] }]) {
      const version = (await (await page.request.get(API(id))).json()).version;
      assert.equal((await page.request.post(`${API(id)}/actions`, { data: { version, action } })).status(), 200);
    }
    await page.reload();
    const calcul = page.getByText(/le maximum passe de 7 à 13/);
    await calcul.waitFor();
    assert.match(await calcul.innerText(), /3 \+ 4, CON \+0 = 7 : le maximum passe de 7 à 13/);
  });
});
