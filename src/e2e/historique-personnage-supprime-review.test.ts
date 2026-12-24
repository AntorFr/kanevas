// ecrans: historique
// E-24, détail d'un « Personnage supprimé » : valeurs simples en grille, puis la fiche en composants de lecture d'E-45 stylés
// (rouvert par verify : dt/dd bruts, « FORForce » collés). L'effet (lignes, détail) est prouvé par historique-personnages.test.ts ;
// ici, seulement ce que le MJ voit.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

describe('E-24 : détail d’un personnage supprimé, mise en page', { skip: skipBrowser, timeout: 400000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: join(mkdtempSync(join(tmpdir(), 'kanevas-hist-pers-')), 'k.db') });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const api = `/api/univers/${univers}/outils/swn/personnages`;
    const l = (await (await a.page.request.get(api)).json()) as Any;
    const orlan = l.personnages.find((p: Any) => p.nom === 'Orlan Pike').id;
    const r = await a.page.request.fetch(`${srv.base}${api}/${orlan}`, { method: 'DELETE' });
    assert.ok(r.status() < 300, `DELETE -> ${r.status()} ${await r.text()}`);
    await a.ctx.close();
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  for (const largeur of [1280, 390]) {
    it(`${largeur} px : Nom/Niveau/XP/Crédits en grille (valeur à droite du libellé), cartes lisibles, rien ne déborde`, async () => {
      const { page, ctx } = await connecte(browser, srv.base, 'Antor');
      await page.setViewportSize({ width: largeur, height: 900 });
      await page.goto(`/univers/${univers}/historique`);
      await page.getByText('Personnage supprimé').first().click();
      const detail = page.locator('dl.personnage-supprime');
      await detail.waitFor();
      assert.equal(await detail.evaluate((e: Any) => getComputedStyle(e).display), 'grid');
      const boites = await detail.evaluate((e: Any) =>
        [...e.querySelectorAll('dt')].map((dt: Any) => {
          const a = dt.getBoundingClientRect();
          const b = dt.nextElementSibling.getBoundingClientRect();
          return { dt: dt.textContent, gauche: a.left, droite: a.right, dd: b.left, hautDt: a.top, hautDd: b.top };
        }));
      assert.deepEqual(boites.map((b: Any) => b.dt), ['Nom', 'Niveau', 'XP', 'Crédits']);
      for (const b of boites) {
        assert.ok(b.dd >= b.droite, `la valeur de « ${b.dt} » est à droite de son libellé`);
        assert.ok(Math.abs(b.hautDd - b.hautDt) < 4, `« ${b.dt} » et sa valeur sont sur la même ligne`);
      }
      // La fiche est posée dans le conteneur de lecture d'E-45, dont la feuille est chargée : un fond papier, pas le fond nu.
      const fiche = page.locator('.personnage-supprime-fiche');
      await fiche.waitFor();
      assert.ok((await fiche.evaluate((e: Any) => parseFloat(getComputedStyle(e).paddingLeft))) > 0, 'la fiche a son retrait');
      const fond = await fiche.evaluate((e: Any) => getComputedStyle(e).backgroundColor);
      assert.notEqual(fond, 'rgba(0, 0, 0, 0)', 'la fiche a un fond propre (papier)');
      // « FOR » et « Force » ne sont pas collés : le sigle et le nom ne se chevauchent pas, nom après le sigle.
      const sigle = fiche.getByText('FOR', { exact: true }).first();
      const nom = fiche.getByText('Force', { exact: true }).first();
      await sigle.waitFor();
      await nom.waitFor();
      const [s, n] = [await sigle.boundingBox(), await nom.boundingBox()];
      assert.ok(s && n);
      const separes = n.x >= s.x + s.width - 1 || n.y >= s.y + s.height - 1;
      assert.ok(separes, 'le sigle FOR et le nom Force sont distincts à l’écran');
      // Aucun débordement horizontal de la page ni de la fiche.
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement horizontal');
      assert.ok(await fiche.evaluate((e: Any) => e.scrollWidth <= e.clientWidth + 1), 'la fiche ne déborde pas de son conteneur');
      // Les compétences ne se cassent pas lettre par lettre : la plus longue étiquette tient sur peu de lignes.
      const hauteurs = await fiche.evaluate((e: Any) => [...e.querySelectorAll('li, tr')].slice(0, 40).map((x: Any) => x.getBoundingClientRect().height));
      assert.ok(hauteurs.every((h: number) => h < 120), 'aucune ligne de la fiche ne s’étire en colonne étroite');
      await ctx.close();
    });
  }
});
