// ecrans: outil, cartes
// Browser test of kanevas-carte-halo-fixe, second pass written from the need alone (docs/ecrans.md « Fixed halo, acceptance »):
// with NO kept value, the grid around the known space is two rings; the Consult tools open on the search field « Rechercher un système »;
// nothing is written under the old key. Fixture: the seed « Éneria d'essai » plus one isolated system far from every zone.
// Screenshots go to /tmp/cap-halo-besoin.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, launch, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-halo-besoin';
const ISOLE = { q: 140, r: 70, cle: 'sv-isole-besoin' };
const ANCIENNE_CLE = 'kanevas.carte.' + 'halo';

describe('E-21 : sans valeur gardée, la carte a 2 anneaux de halo et les outils de Consulter s’ouvrent sur la recherche', { timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let adresse = '';

  const ouvre = async (largeur: number) => {
    const a = await connecte(browser, srv.base, 'Antor');
    const ctx = await browser.newContext({ storageState: await a.ctx.storageState(), colorScheme: 'light', baseURL: srv.base, viewport: { width: largeur, height: 900 } });
    await a.ctx.close();
    const page = await ctx.newPage();
    await page.goto(adresse + `?systeme=${ISOLE.cle}`);
    await page.locator('g.gx-systeme[aria-label="Isolé"]').waitFor();
    // The anchored panel covers the map on a phone (the epic's layout): leave the choice by its « Fermer » button, not by a click on the map.
    await page.getByRole('complementary', { name: 'Système' }).getByRole('button', { name: 'Fermer', exact: true }).click();
    await page.getByRole('complementary', { name: 'Système' }).waitFor({ state: 'hidden' });
    return { page, ctx };
  };
  const lu = (page: Any) => page.evaluate(() => document.querySelector('.gx-case-survol')?.getAttribute('data-case') ?? null);
  const ligne = async (page: Any) => (await page.locator('.ligne-etat-carte [data-survol]').allInnerTexts()).join('|');
  const survoleA = async (page: Any, n: number) => {
    const b = await page.locator('g.gx-systeme[aria-label="Isolé"] .gx-point').boundingBox();
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    await page.mouse.move(cx, cy);
    assert.equal(await lu(page), `${ISOLE.q},${ISOLE.r}`);
    const largeur = (await page.locator('.gx-case-survol').boundingBox()).width;
    await page.mouse.move(cx - n * largeur, cy);
    return lu(page);
  };

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-halo-besoin-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    const univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    adresse = cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse;
    const gid = Number(adresse.split('/').pop());
    await a.ctx.close();
    const db = new Database(dbPath);
    try {
      db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu, transition) VALUES (?,?,?,?,?,?,0.5,NULL,'',0,1,NULL)")
        .run(gid, univers, ISOLE.cle, 'Isolé', ISOLE.q, ISOLE.r);
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  const casesA2 = async (largeur: number) => {
    const { page, ctx } = await ouvre(largeur);
    assert.equal(await page.evaluate((k: string) => localStorage.getItem(k), ANCIENNE_CLE), null);
    assert.equal(await survoleA(page, 1), `${ISOLE.q - 1},${ISOLE.r}`, 'à 1 : éclairée');
    assert.equal(await survoleA(page, 2), `${ISOLE.q - 2},${ISOLE.r}`, 'à 2 : éclairée');
    assert.equal(await ligne(page), `hexagone ${ISOLE.q - 2}, ${ISOLE.r} · vide`);
    await page.screenshot({ path: `${SHOTS}/case2-${largeur}.png` });
    assert.equal(await survoleA(page, 3), null, 'à 3 : rien d’éclairé');
    assert.equal(await ligne(page), '', 'à 3 : ligne vide');
    assert.equal(await survoleA(page, 6), null, 'à 6 : rien d’éclairé');
    assert.equal(await ligne(page), '', 'à 6 : ligne vide');
    assert.equal(await page.evaluate((k: string) => localStorage.getItem(k), ANCIENNE_CLE), null, 'rien écrit');
    await ctx.close();
  };
  const outils = async (largeur: number) => {
    const { page, ctx } = await ouvre(largeur);
    if (await page.getByRole('radio', { name: 'Explorer', exact: true }).count()) await page.getByRole('radio', { name: 'Explorer', exact: true }).click(); // at 390 px the modes are in « Commandes »: the map opens in « Explorer »
    const champ = page.getByLabel('Rechercher un système');
    await champ.first().waitFor();
    assert.equal(await page.getByRole('group', { name: 'Halo de la grille' }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Halo plus petit' }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Halo plus grand' }).count(), 0);
    // the search field is the first control of the tools, and the tools start at its group's left edge (no empty place before it)
    const r = await champ.first().evaluate((el: Any) => {
      const outils = el.closest('[class*="outils"]');
      const premier = outils.querySelector('input,button');
      const g = outils.firstElementChild.getBoundingClientRect();
      return { premierEstChamp: premier === el, contient: outils.firstElementChild.contains(el), ecartG: g.left - outils.getBoundingClientRect().left, ecartH: g.top - outils.getBoundingClientRect().top };
    });
    await page.screenshot({ path: `${SHOTS}/outils-${largeur}.png` });
    assert.equal(r.premierEstChamp, true, 'le champ est le premier contrôle des outils');
    assert.equal(r.contient, true, 'le premier bloc des outils tient le champ');
    assert.ok(r.ecartG <= 1 && r.ecartH <= 1, `aucun vide devant le champ (${r.ecartG}, ${r.ecartH})`);
    await page.screenshot({ path: `${SHOTS}/outils-${largeur}.png` });
    await ctx.close();
  };

  it('à 1440 px, sans clé gardée : la case à 2 s’éclaire (« hexagone q, r · vide »), celles à 3 et à 6 non, et rien n’est écrit sous l’ancienne clé', () => casesA2(1440));
  it('à 390 px, sans clé gardée : la case à 2 s’éclaire (« hexagone q, r · vide »), celles à 3 et à 6 non, et rien n’est écrit sous l’ancienne clé', () => casesA2(390));
  it('à 1440 px, les outils de Consulter commencent par la recherche « Rechercher un système », sans groupe Halo ni place vide devant', () => outils(1440));
  it('à 390 px, les outils de Consulter commencent par la recherche « Rechercher un système », sans groupe Halo ni place vide devant', () => outils(390));
});
