// ecrans: outil
// Browser test of kanevas-personnages-allure (E-45 in reading, the look of Éneria's prototype), written from the fiche's
// « Livre » and exit criterion and from docs/ecrans.md « E-45 in reading » (criteria of the look) — not from the code.
// The values are the mockup's (docs/maquettes/e45-fiche-personnage.html), written in hard: paper, block, family headers.
// Screens covered: E-45 (list, sheet, tabs, states). Captures go to /tmp/captures-allure, out of the tree.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { connecte, launch, skipBrowser, startServer, texte, type Any, type Server } from './harnais.test.ts';

const CAPTURES = '/tmp/captures-allure';
const THEMES = {
  sombre: { scheme: 'dark', papier: 'rgb(27, 25, 21)', bloc: 'rgb(36, 34, 29)', attr: 'rgb(52, 85, 138)', comp: 'rgb(28, 107, 103)', sante: 'rgb(168, 49, 47)', combat: 'rgb(168, 74, 25)', ident: 'rgb(61, 74, 85)' },
  clair: { scheme: 'light', papier: 'rgb(233, 228, 218)', bloc: 'rgb(255, 253, 249)', attr: 'rgb(47, 79, 127)', comp: 'rgb(31, 111, 107)', sante: 'rgb(163, 38, 42)', combat: 'rgb(168, 72, 26)', ident: 'rgb(61, 74, 85)' },
} as const;

describe('E-45 allure : fond papier, en-têtes de famille, pastilles, onglets en chemises, cartes, états', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let marta = 0;
  const base = () => `/univers/${univers}/outils/swn/personnages`;
  const API = () => `/api/univers/${univers}/outils/swn/personnages`;
  const ouvre = async (compte: string, theme: keyof typeof THEMES, w: number, h = 1000) => {
    const c = await connecte(browser, srv.base, compte);
    await c.page.setViewportSize({ width: w, height: h });
    await c.page.emulateMedia({ colorScheme: THEMES[theme].scheme });
    return c;
  };
  const fonds = (loc: Any): Promise<string[]> => loc.evaluate((el: Element) => {
    const r: string[] = [];
    for (let e: Element | null = el; e; e = e.parentElement) {
      const b = getComputedStyle(e).backgroundColor;
      if (b !== 'rgba(0, 0, 0, 0)' && b !== 'transparent') r.push(b);
    }
    return r;
  });
  const sansDebordement = (page: Any) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  before(async () => {
    mkdirSync(CAPTURES, { recursive: true });
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: join(mkdtempSync(join(tmpdir(), 'kanevas-allure-')), 'k.db') });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const l = (await (await a.page.request.get(API())).json()) as Any;
    marta = l.personnages.find((p: Any) => p.nom === 'Marta Venn').id;
    await a.ctx.close();
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  for (const theme of Object.keys(THEMES) as (keyof typeof THEMES)[]) {
    const T = THEMES[theme];

    it(`${theme} : la fiche de Marta est posée sur le papier, ses blocs ont l'en-tête de leur famille en Orbitron capitales`, async () => {
      const { page, ctx } = await ouvre('Léa', theme, 1280);
      await page.goto(`${base()}/${marta}`);
      await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
      await page.getByRole('heading', { name: 'Compétences' }).waitFor();
      const fondsTitre = await fonds(page.getByRole('heading', { name: 'Marta Venn' }));
      assert.ok(fondsTitre.includes(T.papier), `papier ${T.papier} derrière la fiche, obtenu ${fondsTitre.join(' | ')}`);
      for (const [titre, famille] of [['Attributs', T.attr], ['Compétences', T.comp], ['Santé', T.sante], ['Combat', T.combat]] as const) {
        const h2 = page.getByRole('heading', { name: titre, exact: true });
        assert.equal((await fonds(h2))[0], famille, `en-tête « ${titre} »`);
        const st = await h2.evaluate((e: Element) => { const s = getComputedStyle(e); return { police: s.fontFamily, casse: s.textTransform, texte: s.color, cap: (e as HTMLElement).innerText }; });
        assert.match(st.police, /Orbitron/, `police de « ${titre} »`);
        assert.ok(st.casse === 'uppercase' || st.cap === st.cap.toUpperCase(), `capitales « ${titre} »`);
        assert.equal(st.texte, 'rgb(255, 255, 255)', `texte blanc sur l'en-tête « ${titre} »`);
      }
      // le bloc lui-même est une carte papier (bloc), distincte du papier
      const fondsBloc = await fonds(page.getByRole('heading', { name: 'Attributs', exact: true }));
      assert.ok(fondsBloc.includes(T.bloc), `bloc ${T.bloc} sous l'en-tête`);
      await page.screenshot({ path: join(CAPTURES, `fiche-${theme}-1280.png`), fullPage: true });
      await ctx.close();
    });

    it(`${theme} : compétences en cinq pastilles (niveau N : N + 1 pleines), non appris sans pastille et « −1 »`, async () => {
      const { page, ctx } = await ouvre('Léa', theme, 1280);
      // valeur inventée : le semis n'a aucune compétence non apprise ; Furtivité passe à -1 dans la réponse de la porte
      await page.route(new RegExp(`${API()}/${marta}$`), async (r: Any) => {
        const rep = await r.fetch();
        const j = (await rep.json()) as Any;
        for (const c of j.fiche.competences) if (c.cle === 'furtivite') c.niveau = -1;
        await r.fulfill({ response: rep, json: j });
      });
      await page.goto(`${base()}/${marta}`);
      await page.getByRole('heading', { name: 'Compétences' }).waitFor();
      const pastilles = await page.evaluate(() => [...document.querySelectorAll('[role=img]')].filter((e) => /^(niveau \d|non appris)/.test(e.getAttribute('aria-label') ?? '')).map((e) => ({
        label: e.getAttribute('aria-label'), n: e.children.length, pleines: [...e.children].filter((c) => /plein/.test(c.className)).length, ligne: (e.closest('li,div')?.textContent ?? ''),
      })));
      const parNom = (nom: string) => pastilles.find((p) => p.ligne.includes(nom));
      assert.equal(parNom('Bricolage')?.n, 5);
      assert.equal(parNom('Bricolage')?.pleines, 1, 'niveau 0 : 1 pastille pleine');
      assert.equal(parNom('Visée')?.pleines, 2, 'niveau 1 : 2 pastilles pleines');
      assert.equal(parNom('Furtivité')?.pleines, 0, 'non appris : aucune pastille pleine');
      assert.equal(parNom('Furtivité')?.label, 'non appris');
      assert.match(parNom('Furtivité')?.ligne ?? '', /[−-]1/);
      // liste alphabétique unique
      const noms = await page.evaluate(() => [...document.querySelectorAll('[role=img]')].filter((e) => /^(niveau \d|non appris)/.test(e.getAttribute('aria-label') ?? '')).map((e) => (e.closest('li,div')?.textContent ?? '').replace(/[?\d−+-]/g, '').trim()));
      const tries = [...noms].sort((a, b) => a.localeCompare(b, 'fr'));
      assert.deepEqual(noms, tries, 'compétences par ordre alphabétique');
      await ctx.close();
    });

    it(`${theme} : liste en cartes papier à bord ardoise ; MJ voit le joueur ou « Sans joueur » en pastille neutre, Léa aucune pastille`, async () => {
      const lea = await ouvre('Léa', theme, 834);
      await lea.page.goto(base());
      const carteLea = lea.page.getByRole('link', { name: /Marta Venn/ });
      await carteLea.waitFor();
      const st = await carteLea.evaluate((e: Element) => { const s = getComputedStyle(e); return { bord: s.borderLeftWidth, couleur: s.borderLeftColor, fond: s.backgroundColor }; });
      assert.equal(st.bord, '5px');
      assert.equal(st.couleur, T.ident);
      assert.equal(st.fond, T.bloc);
      assert.doesNotMatch(await carteLea.innerText(), /Sans joueur|l[ée]a/i);
      assert.ok((await fonds(lea.page.getByRole('heading', { name: 'Personnages' }))).includes(T.papier));
      await lea.page.screenshot({ path: join(CAPTURES, `liste-lea-${theme}-834.png`), fullPage: true });
      await lea.ctx.close();

      const mj = await ouvre('Antor', theme, 834);
      await mj.page.goto(base());
      await mj.page.getByRole('link', { name: /Orlan Pike/ }).waitFor();
      assert.match(await mj.page.getByRole('link', { name: /Orlan Pike/ }).innerText(), /Sans joueur/);
      assert.match(await mj.page.getByRole('link', { name: /Marta Venn/ }).innerText(), /l[ée]a/i);
      await mj.page.screenshot({ path: join(CAPTURES, `liste-mj-${theme}-834.png`), fullPage: true });
      await mj.ctx.close();
    });

    it(`${theme} : « Page introuvable. » et l'erreur de liste sont posés dans une carte bloc sur le papier`, async () => {
      const { page, ctx } = await ouvre('Léa', theme, 834);
      await page.goto(`${base()}/999999`);
      const intro = page.getByText('Page introuvable.');
      await intro.waitFor();
      const f = await fonds(intro);
      assert.ok(f.includes(T.bloc), 'carte bloc autour du message');
      assert.ok(f.includes(T.papier), 'sur le papier');
      await page.screenshot({ path: join(CAPTURES, `introuvable-${theme}-834.png`) });
      await page.route(`**${API()}`, (r: Any) => r.fulfill({ status: 500, body: '{}', contentType: 'application/json' }));
      await page.goto(base());
      const err = page.getByText('Impossible de charger les personnages.');
      await err.waitFor();
      assert.ok((await fonds(err)).includes(T.bloc));
      assert.ok((await fonds(err)).includes(T.papier));
      await ctx.close();
    });

    for (const w of [1280, 834, 390]) {
      it(`${theme} ${w} px : onglets en chemises (${w < 640 ? 'sur plusieurs rangées' : 'sur une rangée'}), onglet ouvert plein, aucun débordement latéral`, async () => {
        const { page, ctx } = await ouvre('Léa', theme, w, 900);
        await page.goto(`${base()}/${marta}`);
        await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
        const onglets = page.getByRole('tab');
        assert.equal(await onglets.count(), 5);
        const tops = await onglets.evaluateAll((els: Element[]) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
        const rangees = new Set(tops).size;
        if (w < 640) assert.ok(rangees >= 2, `à ${w} px les onglets passent à la ligne : ${tops}`);
        else assert.equal(rangees, 1, `à ${w} px une seule rangée : ${tops}`);
        const ouvert = page.getByRole('tab', { name: 'Fiche' });
        assert.equal(await ouvert.getAttribute('aria-selected'), 'true');
        assert.equal((await fonds(ouvert))[0], T.ident, 'onglet ouvert à la couleur identité');
        const st = await ouvert.evaluate((e: Element) => { const s = getComputedStyle(e); return { police: s.fontFamily, texte: s.color, rayon: s.borderTopLeftRadius }; });
        assert.match(st.police, /Orbitron/);
        assert.equal(st.texte, 'rgb(255, 255, 255)');
        assert.notEqual(st.rayon, '0px', 'chemise : angles hauts arrondis');
        assert.ok(await sansDebordement(page), `pas de défilement latéral à ${w} px`);
        await page.screenshot({ path: join(CAPTURES, `fiche-${theme}-${w}.png`), fullPage: true });
        await page.goto(base());
        await page.getByRole('link', { name: /Marta Venn/ }).waitFor();
        assert.ok(await sansDebordement(page), `liste sans défilement latéral à ${w} px`);
        await ctx.close();
      });
    }
  }

  it('390 px : un nom très long retourne à la ligne sans rien faire déborder', async () => {
    const { page, ctx } = await ouvre('Léa', 'sombre', 390);
    const long = 'Marta Venn-Aldebaran de la Haute Maison des Étoiles Errantes et des Confins';
    await page.route(new RegExp(`${API()}/${marta}$`), async (r: Any) => {
      const rep = await r.fetch();
      const j = (await rep.json()) as Any;
      j.nom = long; j.fiche.identite.nom = long;
      await r.fulfill({ response: rep, json: j });
    });
    await page.goto(`${base()}/${marta}`);
    await page.getByRole('heading', { name: new RegExp('Marta Venn-Aldebaran') }).waitFor();
    assert.ok(await sansDebordement(page));
    await ctx.close();
  });

  it('le moteur ne change pas : les nombres de la fiche à l\'écran sont ceux de la porte (FOR 14 modificateur +1, CHA 7 modificateur −1)', async () => {
    const { page, ctx } = await ouvre('Léa', 'clair', 1280);
    await page.goto(`${base()}/${marta}`);
    await page.getByRole('heading', { name: 'Attributs', exact: true }).waitFor();
    const bloc = await texte(page);
    assert.match(bloc, /14/);
    assert.match(bloc, /\+1/);
    assert.match(bloc, /[−-]1/);
    await ctx.close();
  });
});

describe('E-45 allure : aucune couleur de l\'écran hors tokens.css', () => {
  const marche = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? marche(p) : [p];
  });
  it('les fichiers de l\'écran des personnages (css, tsx, ts hors tests) ne portent ni #hex, ni rgb(), ni hsl(), ni couleur nommée en dur', () => {
    const racine = new URL('../../frontend/src/outils/swn/personnages', import.meta.url).pathname;
    const fichiers = marche(racine).filter((f) => /\.(css|tsx?)$/.test(f) && !/\.test\.ts$/.test(f));
    assert.ok(fichiers.length >= 8, 'les fichiers de l\'écran sont trouvés');
    const fautes: string[] = [];
    for (const f of fichiers) {
      const src = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      for (const m of src.matchAll(/#[0-9a-fA-F]{3,8}\b(?![\w-])|\b(?:rgba?|hsla?|oklch|color-mix)\(|:\s*(?:white|black|red|green|blue|gray|grey|orange|yellow|purple)\b/g)) fautes.push(`${f.split('/personnages/')[1]}: ${m[0]}`);
    }
    assert.deepEqual(fautes, []);
  });
});
