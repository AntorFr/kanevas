// ecrans: cartes
// E-23 full screen and floating controls, two cases of the besoin the screen files leave out (kanevas-carte-rendu-plein-ecran, B-120, P-27):
// the same controls for a Player, a GM and a GM in player mode; a system with a single body, whose minimum and maximum zoom coincide.
// Written from docs/ecrans.md (« Full screen and floating controls »): real server in stub mode, real SQLite, real Chromium.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-systeme-plein-ecran-ensemble';
mkdirSync(SHOTS, { recursive: true });
const O = { q: 60, r: 61 };
const SEUL = { q: 62, r: 61 };

describe('E-23 plein écran : mêmes commandes pour tous, un seul astre', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  const adr = (p: { q: number; r: number }) => `/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${p.q}/${p.r}`;
  const cadre = (page: Any) => page.locator('.conteneur-carte');
  // « Plein écran » is the last command of the frame's row (AD-cartes-rendu-5); the zoom column stays on the map.
  const bouton = (page: Any, nom: string) => (/plein écran/i.test(nom) ? page.locator('.commandes') : cadre(page)).getByRole('button', { name: nom, exact: true });
  const inactif = async (page: Any, nom: string) => (await bouton(page, nom).getAttribute('aria-disabled')) === 'true';
  // the column of the map, then « Plein écran » in the frame's row (AD-cartes-rendu-5)
  const colonne = (page: Any) => page.locator('.conteneur-carte .cc-colonne button, .commandes button[aria-label$="lein écran"]').evaluateAll((bs: Element[]) => bs.map((b) => `${b.getAttribute('aria-label')}|${b.getAttribute('aria-disabled')}`).sort((a, b) => Number(/plein écran/i.test(a)) - Number(/plein écran/i.test(b))));

  before(async () => {
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-cspe-')), 'k.db');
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
      const sys = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,0)");
      const centre = sys.run(gid, univers, 'cspe-centre', 'Centre-ens', O.q, O.r).lastInsertRowid as number;
      const seul = sys.run(gid, univers, 'cspe-seul', 'Seul-ens', SEUL.q, SEUL.r).lastInsertRowid as number;
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      ast.run(centre, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil', 0, 0, 0.3);
      [1, 3, 6, 10].forEach((o, i) => ast.run(centre, `p${i}`, 'planete', null, 0, 'tellurique', `Monde-${i}`, o, i + 1, 0.3));
      ast.run(seul, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil', 0, 0, 0.3);
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('un Joueur, un MJ et un MJ en Mode Joueur voient la même colonne de commandes, dans la page comme en plein écran', async () => {
    const lues: string[][] = [];
    for (const [compte, joueur] of [['Léa', false], ['Antor', false], ['Antor', true]] as const) {
      const c = await connecte(browser, srv.base, compte);
      await c.page.setViewportSize({ width: 1440, height: 900 });
      await c.page.addInitScript(`(() => { Object.defineProperty(document, 'fullscreenEnabled', { get: () => true, configurable: true });
        Element.prototype.requestFullscreen = function () { return Promise.reject(new TypeError('refused')); }; })();`);
      await c.page.goto(adr(O));
      await c.page.locator('.cs-corps[data-cle="p0"]').waitFor();
      if (joueur) {
        await c.page.getByRole('radio', { name: /Joueur/ }).click();
        await c.page.getByText('Mode Joueur : vous voyez ce que voit un joueur.').waitFor();
      }
      lues.push(await colonne(c.page));
      await bouton(c.page, 'Plein écran').click();
      await bouton(c.page, 'Quitter le plein écran').waitFor();
      lues.push(await colonne(c.page));
      await c.page.screenshot({ path: `${SHOTS}/1440-${compte}-${joueur ? 'joueur' : 'normal'}.png` });
      await c.ctx.close();
    }
    const page = ['Zoom avant|null', 'Zoom arrière|true', 'Recentrer|null', 'Plein écran|null'];
    const plein = ['Zoom avant|null', 'Zoom arrière|true', 'Recentrer|null', 'Quitter le plein écran|null'];
    assert.deepEqual(lues, [page, plein, page, plein, page, plein]);
  });

  it('un système à un seul astre : on zoome sur l’étoile comme sur la référence, « + » actif, « Plein écran » marche', async () => {
    const c = await connecte(browser, srv.base, 'Léa');
    const page = c.page;
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(`(() => { Object.defineProperty(document, 'fullscreenEnabled', { get: () => true, configurable: true });
      Element.prototype.requestFullscreen = function () { return Promise.reject(new TypeError('refused')); }; })();`);
    await page.goto(adr(SEUL));
    await page.locator('.cs-corps[data-cle="soleil"]').waitFor();
    const etats = await Promise.all(['Zoom avant', 'Zoom arrière'].map((n) => inactif(page, n)));
    await page.screenshot({ path: `${SHOTS}/1440-un-astre.png` });
    await bouton(page, 'Plein écran').click();
    await bouton(page, 'Quitter le plein écran').waitFor();
    await page.keyboard.press('Escape');
    await bouton(page, 'Plein écran').waitFor();
    // carte-allure (AD-pleinecran-1 amended): the camera of the reference, 0.12 to 6, whatever the system holds
    assert.equal(etats[0], false, '« + » actif');
    // restored (carte-normes-tests-revus): « − » is active too, down to the reference's 0.12 — the old « both inactive » was the bounds meeting
    assert.equal(etats[1], false, '« − » actif');
    await c.ctx.close();
  });
});
