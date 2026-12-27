// ecrans: outil, outil-cible
// Feature-level black-box tests of kanevas-outils-format-evolue for the criterion as AMENDED on 2026-11-06: written from the
// feature sheet's exit criterion and docs/ecrans.md (E-21, E-22), not from the code. Real server in stub mode with the stub's
// starting world (« Éneria d'essai », « Galaxie d'essai »), real SQLite, real Chromium. Expected values are literals.
//
// TEST PLAN
//   B-80 E-22 (amended): a hull of mass 7 (imported by the test, absent from the seed) + an element of mass 0.5 taken 3 times →
//                   the free mass reads « 5,5 » (API 5.5, screen at 1280 and 390 px); with no element it reads « 7 » (no comma, no « ,0 »);
//                   no « utilisée » anywhere on the screen (no mass used added)
//   B-81 E-21 (amended), label placement: typed routes drawn in 8 directions (horizontal, vertical, both diagonals, other slopes)
//                   and one private route, GM view: the label of each stays clear of its own route's stroke (segment ∩ label box = ∅)
//   B-81 E-21 (amended), truncation: 14 characters are shown whole; 15 and 40 are cut with « … » on the map, the tooltip of the label
//                   carries the full type, the panel line carries it whole
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { connecteEdition, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-format-evolue-amendes';
mkdirSync(SHOTS, { recursive: true });

const servers: Server[] = [];
let browser: Any;
before(async () => { if (!skipBrowser) browser = await launch(); });
after(async () => { await browser?.close(); servers.forEach((s) => s.stop()); });

interface Rep { status: number; json: Any; texte: string }
type Api = (compte: string, methode: string, chemin: string, corps?: unknown) => Promise<Rep>;

async function session(): Promise<{ base: string; api: Api; E: number }> {
  const srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
  servers.push(srv);
  const cookies: Record<string, string> = {};
  const api: Api = async (compte, methode, chemin, corps) => {
    if (!cookies[compte]) {
      const r = await fetch(`${srv.base}/connexion-bouchon`, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `compte=${compte}` });
      cookies[compte] = (r.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
    }
    const r = await fetch(srv.base + chemin, { method: methode, headers: { cookie: cookies[compte], ...(corps === undefined ? {} : { 'content-type': 'application/json' }) }, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const texte = await r.text();
    let json: Any = null;
    try { json = JSON.parse(texte); } catch { /* not JSON */ }
    return { status: r.status, json, texte };
  };
  const E = ((await api('antor', 'GET', '/api/univers')).json as Any[]).find((u) => u.nom === "Éneria d'essai").id as number;
  return { base: srv.base, api, E, jetonOutils: srv.jetonOutils };
}

describe('B-80 (critère amendé) : masse libre exacte d’une coque de masse 7, sans masse utilisée', () => {
  const CLE = 'coupleur-essai';
  async function monde() {
    const s = await session();
    const V = `/api/univers/${s.E}/outils/swn/vaisseaux`;
    const jeton = await s.jetonOutils('antor', s.E, 'Script masses', ['swn/vaisseaux']);
    const imp = (methode: string, chemin: string, corps?: unknown) =>
      fetch(`${s.base}/api/import/v1/univers/${s.E}${chemin}`, { method: methode, headers: { authorization: `Bearer ${jeton}`, ...(corps === undefined ? {} : { 'content-type': 'application/json' }) }, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const lot = ((await (await imp('POST', '/lots?outil=swn/vaisseaux')).json()) as Any).lotId as number;
    const r = await imp('PUT', `/outils/swn/vaisseaux/catalogue?niveau=univers&lot=${lot}`, {
      catalogue: 'swn/vaisseaux', version: 'essai-amende',
      coques: [{ cle: 'coque-sept', nom: 'Coque de sept', classe: 1, cout: 1000, pv: 5, ca: 10, puissance: 10, masse: 7, emports: 6, facteur_cout: 1, facteur_puissance: 1, facteur_masse: 1 }],
      amenagements: [{ cle: CLE, nom: "Coupleur d'essai", cout: 4, puissance: 0, masse: 0.5, x_cout: false, x_puissance: false, x_masse: false, pv: 0, ca: 0, limite: 0 }],
    });
    assert.equal(r.status, 200, await r.text());
    const aube = (await s.api('antor', 'GET', `${V}/conceptions`)).json.fichesSansConception.find((f: Any) => f.titre === 'Aube de Sel').ficheId as number;
    return { ...s, V, aube };
  }
  const txt = async (page: Any): Promise<string> => ((await page.locator('body').innerText()) as string).replace(/[  ]/g, ' ');

  for (const largeur of [1280, 390]) {
    it(`${largeur} px : E-22 écrit « 5,5 » pour trois coupleurs sur la coque de masse 7, « 7 » sans éléments, et aucune masse utilisée n’apparaît`, async () => {
      const m = await monde();
      const cree = await m.api('antor', 'POST', `${m.V}/conceptions`, { ficheId: m.aube, coque: 'coque-sept' });
      assert.equal(cree.status, 201, cree.texte);
      const lire = async (valeur: string) => {
        const { ctx, page } = await connecteEdition(browser, m.base, 'Antor');
        await page.setViewportSize({ width: largeur, height: 900 });
        await page.goto(`/univers/${m.E}/outils/swn/vaisseaux`);
        await page.getByRole('link', { name: 'Aube de Sel' }).click();
        await page.getByText('Résultats', { exact: false }).first().waitFor();
        // The results block shows the previous value until the calculation answers: wait for the expected one.
        await page.waitForFunction((v: string) => new RegExp(`Masse libre\\s*${v}(?![\\d,.])`).test(document.body.innerText.replace(/[  ]/g, ' ')), valeur);
        return { ctx, page };
      };
      let { ctx, page } = await lire('7');
      let t = await txt(page);
      assert.match(t, /Masse libre\s*7(?![\d,.])/, 'masse entière : « 7 » sans virgule');
      assert.ok(!/7[,.]0/.test(t), 'jamais « 7,0 »');
      // carte-allure: window-only captures — over the map (canvas sky, blurred controls, a map as high as the window) a full-page capture, which grows the window, never settles; the captures assert nothing
      await page.screenshot({ path: `${SHOTS}/${largeur}-masse-7.png`, fullPage: false });
      await ctx.close();
      const ok = await m.api('antor', 'PUT', `${m.V}/conceptions/${m.aube}`, { coque: 'coque-sept', choix: [{ nature: 'amenagements', cle: CLE, quantite: 3 }], version: cree.json.version });
      assert.equal(ok.status, 200, ok.texte);
      ({ ctx, page } = await lire('5,5'));
      t = await txt(page);
      assert.match(t, /Masse libre\s*5,5(?![\d])/, 'masse libre exacte « 5,5 »');
      assert.ok(!/5\.5/.test(t), 'aucun point décimal');
      assert.ok(!/utilisée/i.test(t), 'aucune masse utilisée ajoutée');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'pas de débordement horizontal');
      await page.screenshot({ path: `${SHOTS}/${largeur}-masse-5-5.png`, fullPage: false });
      await ctx.close();
    });
  }
});

describe('B-81 (critère amendé) : type de route lu en entier, infobulle et panneau', { skip: skipBrowser, timeout: 900000 }, () => {
  const cle = (nom: string) => nom.toLowerCase();
  async function monde() {
    const s = await session();
    const gid = (await s.api('antor', 'GET', `/api/univers/${s.E}/cartes`)).json.cartes.find((c: Any) => c.titre === "Galaxie d'essai").id as number;
    const G = `/api/univers/${s.E}/outils/swn/galaxie/galaxies/${gid}`;
    const systeme = async (nom: string, q: number, r: number) => {
      const x = await s.api('antor', 'POST', `${G}/systemes`, { nom, q, r });
      assert.equal(x.status, 201, x.texte);
    };
    const route = async (de: string, vers: string, corps: Any) => {
      const x = await s.api('antor', 'POST', `${G}/routes`, { depuis: cle(de), vers: cle(vers), ...corps });
      assert.equal(x.status, 201, x.texte);
      return x.json.id as number;
    };
    return { ...s, gid, G, systeme, route };
  }
  const sys = (page: Any, nom: string) => page.locator(`g.gx-systeme[aria-label="${nom}"]`);
  const ouvre = async (m: Any, largeur: number, attendre: string) => {
    const c = await connecteEdition(browser, m.base, 'Antor');
    await c.page.setViewportSize({ width: largeur, height: 900 });
    await c.page.goto(`/univers/${m.E}/outils/swn/galaxie/${m.gid}`);
    await sys(c.page, attendre).waitFor();
    return c;
  };
  // carte-allure: the route-type label is gone from the map; the type lives in the route's <title> (whole, never cut) and in the panel.
  const titre = (page: Any, id: number) => page.locator(`g[data-route="${id}"] > title`).evaluate((e: Element) => e.textContent ?? '');

  it('1280 px : un type de 14 ou de 15 caractères se lit en entier dans l’infobulle de sa route ; le panneau dit le type entier', async () => {
    const m = await monde();
    await m.systeme('Pivot', 5, 5);
    await m.systeme('Est', 8, 5);
    await m.systeme('Sud', 5, 8);
    const t14 = 'ABCDEFGHIJKLMN';
    const t15 = 'ABCDEFGHIJKLMNO';
    const id14 = await m.route('Pivot', 'Est', { type_lien: t14 });
    const id15 = await m.route('Pivot', 'Sud', { type_lien: t15 });
    const { ctx, page } = await ouvre(m, 1280, 'Pivot');
    // carte-allure: no label on the map: each route's title carries its whole type, 14 or 15 characters, never cut by « … »
    assert.equal(await page.locator('svg text.gx-route-type').count(), 0, 'plus d’étiquette de type sur la carte');
    assert.equal(await titre(page, id14), t14);
    assert.equal(await titre(page, id15), t15);
    await page.screenshot({ path: `${SHOTS}/1280-troncature.png`, fullPage: false });
    for (const [id, t] of [[id14, t14], [id15, t15]] as Array<[number, string]>) {
      await page.locator(`g[data-route="${id}"] line.gx-route-touche`).dispatchEvent('click');
      await page.getByText(`Type : ${t}`).waitFor();
    }
    await ctx.close();
  });

  it('1280 px : un type de 40 caractères : l’infobulle de la route porte les 40, le panneau aussi', async () => {
    const m = await monde();
    await m.systeme('Pivot', 5, 5);
    await m.systeme('Oblique', 8, 8);
    const t40 = 'Convoi marchand armé des Marches du Sel'.padEnd(40, '.');
    assert.equal(t40.length, 40);
    const id = await m.route('Pivot', 'Oblique', { type_lien: t40 });
    const { ctx, page } = await ouvre(m, 1280, 'Pivot');
    // carte-allure: no label on the map; the route's title carries the 40 characters, whole
    assert.equal(await titre(page, id), t40);
    await page.locator(`g[data-route="${id}"] line.gx-route-touche`).dispatchEvent('click');
    await page.getByText(`Type : ${t40}`).waitFor();
    await page.screenshot({ path: `${SHOTS}/1280-quarante.png`, fullPage: false });
    await ctx.close();
  });
});
