// ecrans: cartes
// Browser test of kanevas-carte-rendu-apercus-saut (E-23, B-119, P-28, AD-apercus-1; CS-23, CS-29), written from the exit criterion — not from the code.
// A click on a jump point's arrow opens the neighbour's card instead of leaving; « Entrer dans le système » leaves; Escape and a press elsewhere
// close it and the arrow gets the focus back; « Autre système… » opens the search over the map. Neutral fixture (AD-131).
// Screenshots go to /tmp/cap-carte-saut (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { attendre, attendreTransitions, connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';
import { attendreSysteme, ouvrirCommandes, ouvrirContenu, relacherContenu } from './fixtures/aides-systeme.ts';

/** Waits for the view to settle: no CSS transition running, then a few painted frames (a map eased by script moves frame by frame). */
async function poser(page: Any): Promise<void> {
  await attendreTransitions(page);
  await page.evaluate(() => new Promise<void>((fin) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => fin())))));
}

const SHOTS = '/tmp/cap-carte-saut';
const O = { q: 90, r: 91 };

describe('E-23 la carte d’un point de saut et « Autre système… »', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let gid = 0;
  const adr = (q: number, r: number) => `/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${q}/${r}`;
  const chez = (page: Any, q: number, r: number) => new RegExp(`/interieur/${q}/${r}$`).test(page.url());
  const ouvrir = async (compte: string, largeur: number, hauteur: number, theme = 'dark') => {
    const c = await connecte(browser, srv.base, compte);
    await c.page.setViewportSize({ width: largeur, height: hauteur });
    await c.page.goto(adr(O.q, O.r));
    await attendreSysteme(c.page);
    await c.page.locator('.cs-sortie').first().waitFor();
    await c.page.evaluate((t: string) => { document.documentElement.setAttribute('data-theme', t); }, theme);
    return c;
  };
  const carte = (page: Any) => page.locator('aside.cs-saut');
  const fleche = (page: Any, nom: string) => page.locator(`.cs-sortie[aria-label^="Aller au système ${nom},"]`);
  const focusSur = (page: Any) => page.evaluate(() => { const e = document.activeElement as HTMLElement | null; return e?.getAttribute('aria-label') ?? `<${e?.tagName}.${e?.className}>`; });

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-saut-')), 'k.db');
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
      const sys = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.5,NULL,'',?,0)");
      const centre = sys.run(gid, univers, 'sa-centre', 'Système neutre', O.q, O.r, 0).lastInsertRowid as number;
      const pirate = sys.run(gid, univers, 'sa-pirate', 'Voisin pirate', O.q + 1, O.r, 0).lastInsertRowid as number;
      const vide = sys.run(gid, univers, 'sa-vide', 'Voisin désert', O.q - 1, O.r, 0).lastInsertRowid as number;
      const prive = sys.run(gid, univers, 'sa-prive', 'Voisin privé', O.q, O.r - 1, 0).lastInsertRowid as number;
      sys.run(gid, univers, 'sa-lointain', 'Lointain cherché', O.q + 10, O.r, 0);
      const route = db.prepare('INSERT INTO swn_routes (galaxie_id, univers_id, depuis_id, vers_id, publique, longueur, type_lien) VALUES (?,?,?,?,?,3,?)');
      route.run(gid, univers, centre, pirate, 1, 'Pirate');
      route.run(gid, univers, centre, vide, 1, null);
      route.run(gid, univers, centre, prive, 0, 'Privée');
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      ast.run(centre, 'etoile', 'etoile', null, 0, 'jaune', 'Étoile', 0, 0, 1);
      ast.run(pirate, 'etoile', 'etoile', null, 0, 'jaune', 'Étoile voisine', 0, 0, 1);
      ast.run(pirate, 'p1', 'planete', null, 0, 'tellurique', 'Première', 1, 4, 0.3);
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('un clic sur la flèche ouvre la carte du voisin (nom, portrait, « 3 cases », type) sans quitter ; Échap la ferme et rend le focus à la flèche', async () => {
    for (const theme of ['dark', 'light'] as const) {
      for (const [l, h] of [[1280, 800], [390, 780]] as const) {
        const { page, ctx } = await ouvrir('Léa', l, h, theme);
        const f = fleche(page, 'Voisin pirate');
        await f.click();
        const c = carte(page);
        await c.waitFor();
        assert.equal(await c.getByRole('heading', { name: 'Voisin pirate' }).count(), 1, `${theme} ${l}`);
        await c.locator('canvas').waitFor();
        assert.equal(await c.locator('canvas').count(), 1, 'portrait peint');
        assert.equal(await c.getByText('Aucun astre.').count(), 0);
        const texte = await c.innerText();
        assert.match(texte, /Pirate/);
        assert.match(texte, /3 cases/);
        assert.equal(await c.getByRole('link', { name: 'Entrer dans le système' }).getAttribute('href'), adr(O.q + 1, O.r));
        assert.equal(await c.getByRole('button', { name: 'Fermer' }).count(), 1);
        assert.equal(await f.getAttribute('aria-expanded'), 'true');
        assert.ok(chez(page, O.q, O.r), `le clic ne quitte pas le système ${page.url()}`);
        const avant = await focusSur(page);
        await page.keyboard.press('Escape');
        await c.waitFor({ state: 'detached', timeout: 5000 }).catch(() => assert.fail(`${theme} ${l} px : Échap ne ferme pas (focus avant : ${avant})`));
        assert.match(String(await focusSur(page)), /^Aller au système Voisin pirate/, `${theme} ${l} : focus rendu à la flèche`);
        assert.ok(chez(page, O.q, O.r));
        // the capture comes last: a full-page capture resizes the page and drops the focus
        await f.click();
        await c.locator('canvas').waitFor();
        await page.screenshot({ path: `${SHOTS}/${l}-${theme}-carte.png`, fullPage: true });
        await ctx.close();
      }
    }
  });

  it('« Entrer dans le système » ouvre la carte du voisin', async () => {
    const { page, ctx } = await ouvrir('Léa', 1280, 800);
    await fleche(page, 'Voisin pirate').click();
    await carte(page).getByRole('link', { name: 'Entrer dans le système' }).click();
    await page.waitForURL(new RegExp(`/interieur/${O.q + 1}/${O.r}$`));
    await carte(page).waitFor({ state: 'detached', timeout: 10000 }); // la carte ne suit pas dans le système voisin
    await ctx.close();
  });

  it('« Fermer », un appui ailleurs et un second clic sur la même flèche ferment ; une autre flèche remplace la carte', async () => {
    const { page, ctx } = await ouvrir('Antor', 1280, 800);
    const c = carte(page);
    await fleche(page, 'Voisin pirate').click();
    await c.getByRole('button', { name: 'Fermer' }).click();
    await c.waitFor({ state: 'detached' });
    assert.match(String(await focusSur(page)), /^Aller au système Voisin pirate/, 'Fermer rend le focus');
    await fleche(page, 'Voisin pirate').click();
    await c.waitFor();
    await page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).click();
    await c.waitFor({ state: 'detached' });
    await fleche(page, 'Voisin pirate').click();
    await c.waitFor();
    await fleche(page, 'Voisin pirate').click();
    await c.waitFor({ state: 'detached' });
    await fleche(page, 'Voisin pirate').click();
    await c.waitFor();
    await fleche(page, 'Voisin désert').click();
    await c.getByRole('heading', { name: 'Voisin désert' }).waitFor();
    assert.equal(await c.count(), 1, 'une seule carte à la fois');
    assert.equal(await c.getByRole('heading', { name: 'Voisin pirate' }).count(), 0);
    await ctx.close();
  });

  it('un voisin lu sans astre dit « Aucun astre. » à la place du portrait', async () => {
    const { page, ctx } = await ouvrir('Léa', 1280, 800);
    await fleche(page, 'Voisin désert').click();
    const c = carte(page);
    await c.getByText('Aucun astre.').waitFor();
    assert.equal(await c.locator('canvas').count(), 0);
    assert.match(await c.innerText(), /3 cases/);
    await page.screenshot({ path: `${SHOTS}/1280-dark-sans-astre.png`, fullPage: true });
    await ctx.close();
  });

  it('sans lecture du voisin (404 ou erreur), la carte ne montre ni portrait ni message d’erreur, et laisse entrer', async () => {
    for (const statut of [404, 500]) {
      const { page, ctx } = await ouvrir('Léa', 390, 780);
      await page.route(`**/interieur/${O.q + 1}/${O.r}`, (r: Any) => r.fulfill({ status: statut, contentType: 'application/json', body: '{"erreur":"x"}' }));
      await fleche(page, 'Voisin pirate').click();
      const c = carte(page);
      await c.getByRole('heading', { name: 'Voisin pirate' }).waitFor();
      await attendre(page);
      await poser(page);
      assert.equal(await c.locator('canvas').count(), 0, `${statut} : pas de cadre`);
      assert.equal(await c.getByText('Aucun astre.').count(), 0, `${statut} : « Aucun astre. » n’est pas une réponse à une lecture absente`);
      assert.match(await c.innerText(), /3 cases/);
      assert.equal(await c.getByRole('alert').count(), 0);
      assert.equal(await c.getByRole('link', { name: 'Entrer dans le système' }).count(), 1);
      if (statut === 404) await page.screenshot({ path: `${SHOTS}/390-dark-sans-lecture.png`, fullPage: true });
      await ctx.close();
    }
  });

  it('une joueuse n’a pas de flèche, donc pas de carte, vers un voisin qu’elle ne lit pas', async () => {
    const { page, ctx } = await ouvrir('Léa', 1280, 800);
    const noms = await page.locator('.cs-sortie').evaluateAll((els: Element[]) => els.map((e) => e.getAttribute('aria-label')));
    assert.equal(noms.length, 2);
    assert.ok(noms.every((n: string) => !/privé/i.test(n)));
    assert.equal(await page.locator('.cs-sortie[aria-label*="privé"]').count(), 0);
    await ctx.close();
  });

  it('Échap ne ferme que la carte : elle ne quitte pas le plein écran', async () => {
    const { page, ctx } = await ouvrir('Léa', 1280, 800);
    await page.getByRole('button', { name: 'Plein écran' }).click();
    await fleche(page, 'Voisin pirate').click();
    await carte(page).waitFor();
    await page.keyboard.press('Escape');
    await carte(page).waitFor({ state: 'detached' });
    assert.ok(await page.getByRole('button', { name: /Quitter le plein écran/ }).count() >= 1, 'le plein écran reste ouvert');
    await ctx.close();
  });

  it('« Autre système… » ouvre la recherche au-dessus de la carte ; un résultat ouvre sa carte ; Échap ferme et rend le focus au bouton', async () => {
    for (const theme of ['dark', 'light'] as const) {
      for (const [l, h] of [[1280, 800], [390, 780]] as const) {
        const { page, ctx } = await ouvrir('Léa', l, h, theme);
        const barre = page.getByRole('toolbar', { name: 'Barre de la carte' });
        assert.equal(await barre.getByRole('link', { name: 'Galaxie' }).count(), 1);
        const bouton = barre.getByRole('button', { name: 'Autre système…' });
        await bouton.click();
        const champ = page.getByRole('searchbox', { name: 'Rechercher un système' });
        await champ.waitFor();
        assert.equal(await page.evaluate(() => document.activeElement?.id), 'gx-recherche', 'le champ a le focus');
        await page.keyboard.press('Escape');
        await champ.waitFor({ state: 'detached' });
        assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Autre système…', 'focus au bouton');
        assert.ok(chez(page, O.q, O.r));
        await bouton.click();
        await champ.fill('Lointain');
        await page.getByRole('button', { name: /Lointain cherché/ }).waitFor();
        await page.screenshot({ path: `${SHOTS}/${l}-${theme}-recherche.png`, fullPage: true });
        await page.getByRole('button', { name: /Lointain cherché/ }).click();
        await page.waitForURL(new RegExp(`/interieur/${O.q + 10}/${O.r}$`));
        // « Lointain cherché » has no body: only its page says it is empty (the heading « Corps (n) » of the system left would pass too early, or never)
        if (l < 760) { await attendreSysteme(page); await ouvrirContenu(page); }
        await page.getByText('Rien à voir dans ce système pour l’instant.').waitFor();
        assert.equal(await page.getByRole('searchbox', { name: 'Rechercher un système' }).count(), 0, 'la recherche se ferme sur le choix');
        await ctx.close();
      }
    }
  });

  it('la recherche ne propose que des systèmes lisibles (jamais le voisin privé)', async () => {
    const { page, ctx } = await ouvrir('Léa', 1280, 800);
    await page.getByRole('button', { name: 'Autre système…' }).click();
    await page.getByRole('searchbox', { name: 'Rechercher un système' }).fill('Voisin');
    await page.getByRole('button', { name: /Voisin pirate/ }).waitFor();
    assert.equal(await page.getByRole('button', { name: /Voisin privé/ }).count(), 0);
    await ctx.close();
  });
  it('chaque flèche de saut reçoit le clic (rien ne la recouvre, ni les cases, ni le zoom, ni la barre) à petite fenêtre, à 390 px et en plein écran, et le clic ouvre sa carte', async () => {
    for (const [l, h, plein] of [[800, 600, false], [390, 780, false], [360, 520, false], [800, 600, true], [390, 780, true]] as const) {
      const { page, ctx } = await ouvrir('Antor', l, h);
      if (l >= 760) await relacherContenu(page); // the contents panel is pressed from 760 px and lies over the map's right
      if (plein) {
        if (l < 760) await ouvrirCommandes(page);
        await page.getByRole(l < 760 ? 'menuitem' : 'button', { name: 'Plein écran' }).click();
      }
      for (const nom of ['Voisin pirate', 'Voisin désert', 'Voisin privé']) {
        const f = fleche(page, nom);
        await f.waitFor();
        const hit = await f.evaluate((el: HTMLElement) => {
          const b = el.getBoundingClientRect();
          const x = b.left + b.width / 2, y = b.top + b.height / 2;
          const top = document.elementFromPoint(x, y);
          return { dedans: x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight, atteint: !!top && (top === el || el.contains(top)), qui: top ? `${top.tagName}.${top.className}` : null };
        });
        assert.ok(hit.dedans, `${l}×${h}${plein ? ' plein écran' : ''} « ${nom} » sort de la fenêtre`);
        assert.ok(hit.atteint, `${l}×${h}${plein ? ' plein écran' : ''} « ${nom} » recouverte par ${hit.qui}`);
        await f.click({ timeout: 5000 });
        await carte(page).locator('h2').waitFor();
        assert.equal(await carte(page).getByRole('heading', { name: nom }).count(), 1, `${l}×${h} carte de « ${nom} »`);
        await page.keyboard.press('Escape');
        await carte(page).waitFor({ state: 'detached' });
      }
      await ctx.close();
    }
  });
  it('la carte du saut ne recouvre ni une flèche, ni l’étiquette d’une flèche, ni le zoom, quelle que soit la flèche ouverte', async () => {
    for (const [l, h] of [[1280, 800], [1440, 900]] as const) {
      const { page, ctx } = await ouvrir('Antor', l, h);
      for (const nom of ['Voisin pirate', 'Voisin désert', 'Voisin privé']) {
        await fleche(page, nom).click();
        const c = carte(page);
        await c.locator('h2').waitFor();
        const r = await page.evaluate(`(function () {
          var carteEl = document.querySelector('aside.cs-saut');
          if (!carteEl) return null;
          var cb = carteEl.getBoundingClientRect();
          var out = [];
          document.querySelectorAll('.cs-sortie, .cs-etiquette.sortie, .cc-colonne button').forEach(function (e) {
            var b = e.getBoundingClientRect();
            if (b.width > 0 && b.height > 0 && b.left < cb.right && b.right > cb.left && b.top < cb.bottom && b.bottom > cb.top) out.push(e.getAttribute('aria-label') || e.textContent || e.className);
          });
          return out;
        })()`);
        assert.deepEqual(r, [], `${l}×${h}, carte de « ${nom} » : recouvre ${JSON.stringify(r)}`);
        await page.keyboard.press('Escape');
        await carte(page).waitFor({ state: 'detached' });
      }
      await ctx.close();
    }
  });
});
