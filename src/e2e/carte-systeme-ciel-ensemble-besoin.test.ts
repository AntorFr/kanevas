// ecrans: cartes
// Whole-feature screen test of kanevas-carte-rendu-habillage-ciel (E-23 « The sky of a system », B-115, P-27), written from the sheet and
// docs/ecrans.md (Roles, States, Criteria), not from the code: what Léa (Player) sees against Antor (GM), the system she may not read,
// a system with neither belt nor cloud, the cap of a belt's grains, a `voile` that is not a colour. Screenshots in /tmp/cap-carte-ciel-ensemble.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-carte-ciel-ensemble';
const VOILE = '#d04a8c';
const P = { q: 60, r: 60 }; // belt + cloud + voile
const VIDE = { q: 62, r: 60 }; // star only, voile
const EXTREME = { q: 64, r: 60 }; // belt with rochers 99, bad voile stored as a non-colour
const CACHE = { q: 66, r: 60 }; // secret, voile

describe('E-23 le ciel d’un système, ensemble', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  const adr = (p: { q: number; r: number }) => `/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${p.q}/${p.r}`;
  const crochet = async (page: Any, nom: string) => JSON.parse((await page.locator('canvas[data-ceinture]').getAttribute(nom)) as string);
  const prete = async (page: Any) => {
    await page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    await page.waitForFunction(() => !!document.querySelector('canvas[data-ceinture]')?.getAttribute('data-ciel-fond'), undefined, { timeout: 30000 });
  };
  const ouvrir = async (compte: string, p: { q: number; r: number }, largeur = 1280) => {
    const c = await connecte(browser, srv.base, compte);
    await c.page.setViewportSize({ width: largeur, height: 800 });
    await c.page.goto(adr(p));
    return c;
  };

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-ciel-ens-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    gid = Number(String(cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    await a.ctx.close();
    const db = new Database(dbPath);
    try {
      db.pragma('ignore_check_constraints = ON');
      const sys = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu, voile) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',?,0,?)");
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      const form = db.prepare('INSERT INTO swn_formations (systeme_id, cle, forme, etoile_rang, nom, parametres) VALUES (?,?,?,?,?,?)');
      const fait = (p: { q: number; r: number }, cle: string, voile: string | null, secret: number, formations: Array<[string, string, object]>) => {
        const id = sys.run(gid, univers, cle, `Ensemble-${cle}`, p.q, p.r, secret, voile).lastInsertRowid as number;
        ast.run(id, 'etoile', 'etoile', null, 0, 'jaune', 'Soleil-ens', 0, 0, 1);
        for (const [c, f, params] of formations) form.run(id, c, f, 0, `Formation-${c}`, JSON.stringify(params));
      };
      const nuage = { orbite: 5, heure: 8, brume: '#4aa0d0', rochers: 0.9, materiaux: [['roche', 2], ['metal', 2], ['glace', 1]] };
      fait(P, 'ens-p', VOILE, 0, [['ceinture', 'anneau', { de: 2.6, a: 3.0, rochers: 0.8 }], ['nuage', 'nuage', nuage]]);
      fait(VIDE, 'ens-vide', VOILE, 0, []);
      fait(EXTREME, 'ens-extreme', 'pas-une-couleur', 0, [['ceinture', 'anneau', { de: 2.6, a: 3.0, rochers: 99 }]]);
      fait(CACHE, 'ens-cache', '#00ff00', 1, [['ceinture', 'anneau', { de: 2.6, a: 3.0 }]]);
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Léa voit le même ciel qu’Antor : même voile, mêmes nombres de grains et d’étoiles', async () => {
    const vus: Any[] = [];
    for (const compte of ['Antor', 'Léa']) {
      const { page, ctx } = await ouvrir(compte, P);
      await prete(page);
      vus.push({ fond: await crochet(page, 'data-ciel-fond'), ceinture: await crochet(page, 'data-ceinture'), nuage: await crochet(page, 'data-nuage') });
      await page.screenshot({ path: `${SHOTS}/${compte}.png`, fullPage: true });
      await ctx.close();
    }
    assert.equal(String(vus[1].fond.voile).toLowerCase(), VOILE);
    assert.deepEqual(vus[1], vus[0]);
    assert.ok(vus[1].ceinture.grains >= 800);
    assert.ok(vus[1].nuage.materiaux.length >= 2);
  });

  it('un système que Léa ne lit pas : « Page introuvable. », aucun canvas, aucune teinte', async () => {
    const { page, ctx } = await ouvrir('Léa', CACHE);
    await page.getByText('Page introuvable.').first().waitFor();
    assert.equal(await page.locator('canvas[data-ciel-fond]').count(), 0);
    assert.equal(await page.locator('.cs-heure').count(), 0);
    assert.doesNotMatch(await page.content(), /#00ff00/i);
    await page.screenshot({ path: `${SHOTS}/introuvable.png` });
    await ctx.close();
  });

  it('sans ceinture ni nuage : le fond et les douze heures seulement, sans erreur', async () => {
    const { page, ctx } = await ouvrir('Antor', VIDE);
    await prete(page);
    assert.equal(String((await crochet(page, 'data-ciel-fond')).voile).toLowerCase(), VOILE);
    assert.equal(await page.locator('.cs-heure').count(), 12);
    const c = await crochet(page, 'data-ceinture');
    assert.ok(!c || !c.grains, `aucun grain : ${JSON.stringify(c)}`);
    const n = await crochet(page, 'data-nuage');
    assert.ok(!n || (!n.bouffees && !n.asteroides), `aucun nuage : ${JSON.stringify(n)}`);
    await page.screenshot({ path: `${SHOTS}/vide.png` });
    await ctx.close();
  });

  it('une ceinture aux rochers extrêmes plafonne à 4 000 grains ; un voile qui n’est pas une couleur laisse le ciel neutre', async () => {
    const { page, ctx } = await ouvrir('Antor', EXTREME);
    await prete(page);
    assert.equal((await crochet(page, 'data-ceinture')).grains, 4000);
    assert.equal((await crochet(page, 'data-ciel-fond')).voile, null);
    await page.screenshot({ path: `${SHOTS}/extreme.png` });
    await ctx.close();
  });

  it('à 390 px le ciel est le même qu’à 1280 px : mêmes grains, voile, douze repères', async () => {
    const large = await ouvrir('Léa', P, 1280);
    await prete(large.page);
    const attendu = (await crochet(large.page, 'data-ceinture')).grains;
    await large.ctx.close();
    const { page, ctx } = await ouvrir('Léa', P, 390);
    await prete(page);
    assert.equal((await crochet(page, 'data-ceinture')).grains, attendu);
    assert.equal(String((await crochet(page, 'data-ciel-fond')).voile).toLowerCase(), VOILE);
    assert.equal(await page.locator('.cs-heure').count(), 12);
    await ctx.close();
  });
});
