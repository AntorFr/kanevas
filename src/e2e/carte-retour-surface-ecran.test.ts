// ecrans: cartes, systeme, fiche
// sujet: cadre
// Browser test of kanevas-navigation-univers-cartes-rendu-retour (E-21, E-23, B-166, B-168, AD-cartes-rendu-6): « Retour à la
// galaxie » and « Retour à la carte du système » give the map back as it was left. Written from the exit criterion and the tranche's
// design, not from the code. Real server in stub mode, real SQLite, real Chromium; the trial galaxy (Port-Sel 0,0 · Vael 7,0) plus
// one system with bodies. Screenshots go to /tmp/cap-retour-cartes (never into the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import Database from 'better-sqlite3';
import { attendreTransitions, connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const SHOTS = '/tmp/cap-retour-cartes';
const FICHE = 'Le phare du retour';
const ICI = { q: 3, r: 2 };

async function poser(page: Any): Promise<void> {
  await attendreTransitions(page);
  await page.evaluate(() => new Promise<void>((fin) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => fin())))));
}

// The frame draws a map's buttons one effect after the map's own state (CommandesSurface): a read right after a gesture waits for it.
const devient = async (lire: () => Promise<unknown>, voulu: unknown, message?: string): Promise<void> => {
  const fin = Date.now() + 5000;
  while (!isDeepStrictEqual(await lire(), voulu) && Date.now() < fin) await new Promise((r) => setTimeout(r, 25));
  assert.deepEqual(await lire(), voulu, message);
};

describe('« Retour à la galaxie » et « Retour à la carte du système » rendent la carte telle qu’on l’a laissée', { skip: skipBrowser, timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let dbPath = '';
  let univers = 0;
  let gid = 0;
  const galaxie = () => `/univers/${univers}/outils/swn/galaxie/${gid}`;
  const interieur = () => `${galaxie()}/interieur/${ICI.q}/${ICI.r}`;
  const sql = (requete: string, ...p: unknown[]) => {
    const db = new Database(dbPath);
    try { db.prepare(requete).run(...p); } finally { db.close(); }
  };

  async function ouvrir(compte: string, adresse: string, largeur = 1280) {
    const c = await connecte(browser, srv.base, compte);
    await c.page.setViewportSize({ width: largeur, height: 900 });
    c.page.setDefaultTimeout(30000);
    await c.page.goto(adresse);
    await carte(c.page, adresse.includes('/interieur/'));
    return c;
  }
  const carte = async (page: Any, dedans = false) => {
    if (dedans) await page.locator('.cs-corps[data-cle="r-b"]').waitFor();
    else await page.locator('g.gx-systeme').first().waitFor({ state: 'attached' });
    await poser(page);
  };
  const etoile = (page: Any, nom: string) => page.locator('svg').getByRole('button', { name: nom, exact: true }).locator('.gx-point');
  const milieu = async (l: Any) => { const b = await l.boundingBox(); assert.ok(b, 'visible'); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const vue = async (page: Any) => { await poser(page); return [await milieu(etoile(page, 'Retour')), await milieu(etoile(page, 'Port-Sel'))]; };
  const memeVue = (obtenu: number[][], attendu: number[][], quoi: string) => obtenu.forEach((p, i) => {
    assert.ok(Math.abs(p[0]! - attendu[i]![0]!) <= 3 && Math.abs(p[1]! - attendu[i]![1]!) <= 3, `${quoi} : ${JSON.stringify(obtenu)} au lieu de ${JSON.stringify(attendu)}`);
  });
  const panneau = (page: Any, nom: string) => page.getByRole('complementary', { name: nom, exact: true });
  const titre = (page: Any, nom: string) => page.getByRole('heading', { name: nom, exact: true }).waitFor();
  const bouger = async (page: Any) => {
    await page.getByRole('button', { name: 'Zoom avant' }).click();
    await poser(page);
    await page.mouse.move(500, 700); await page.mouse.down(); await page.mouse.move(560, 660, { steps: 8 }); await page.mouse.up();
    await poser(page);
  };
  const retour = (page: Any, vers: string) => page.getByRole('button', { name: `Retour à ${vers}`, exact: true });
  /** `/`, the sheet at the side, « Ouvrir la fiche »; `aCote` runs while E-43 is open. Ends on the whole sheet, its readable address written. */
  async function versLaFiche(page: Any, aCote?: () => Promise<void>, adresseLisible = true) {
    const avant = page.url();
    await page.locator('body').press('/');
    const dialogue = page.getByRole('dialog', { name: 'Ouvrir…' });
    await dialogue.waitFor();
    await page.keyboard.type(FICHE);
    await dialogue.getByRole('option', { name: new RegExp(`^${FICHE}`) }).first().click();
    const ouvrirLa = page.getByRole('button', { name: 'Ouvrir la fiche', exact: true });
    await ouvrirLa.waitFor();
    assert.equal(page.url(), avant, 'E-43 ne change pas de page');
    await aCote?.();
    await ouvrirLa.click();
    await page.getByRole('heading', { name: FICHE, level: 1 }).waitFor();
    // The page rewrites its address to the readable one; going back before would rewrite the map's entry.
    if (adresseLisible) await page.waitForURL((u: URL) => !/\/fiche\/\d+$/.test(u.pathname));
  }

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-ret-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    gid = Number(String(cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    const f = (await (await a.page.request.post(`/api/univers/${univers}/fiches`, { data: { type: 'lieu', titre: FICHE } })).json()) as Any;
    const s = (await (await a.page.request.post(`/api/univers/${univers}/fiches/${f.id}/sections`, { data: { titre: 'Présentation', contenu: 'Texte.' } })).json()) as Any;
    await a.page.request.patch(`/api/univers/${univers}/fiches/${f.id}/sections/${s.id}`, { data: { joueursLisent: true } });
    await a.ctx.close();
    const db = new Database(dbPath);
    try {
      const id = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,'ret-sys','Retour',?,?,0.75,'#8b9bf0','',0,0)")
        .run(gid, univers, ICI.q, ICI.r).lastInsertRowid;
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
      ast.run(id, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil', 0, 0, 0.3);
      ast.run(id, 'r-a', 'planete', null, 0, 'tellurique', 'Alpha', 1, 2, 0.3);
      ast.run(id, 'r-b', 'planete', null, 0, 'tellurique', 'Bravo', 3, 7, 0.3);
    } finally { db.close(); }
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('MJ en « Éditer » : le bouton, le retour du navigateur et le rechargement de la fiche rendent le mode, la sélection et la vue', async () => {
    const { page, ctx } = await ouvrir('Antor', galaxie());
    await page.getByRole('radio', { name: 'Éditer', exact: true }).click();
    await etoile(page, 'Retour').click();
    await titre(page, 'Retour');
    await bouger(page);
    const laissee = await vue(page);

    const verifie = async (quoi: string) => {
      await page.waitForURL((u: URL) => u.pathname.endsWith(`/outils/swn/galaxie/${gid}`));
      await carte(page);
      await titre(page, 'Retour');
      assert.equal(new URL(page.url()).searchParams.get('mode'), 'edition', quoi);
      await devient(() => page.getByRole('radio', { name: 'Éditer', exact: true }).getAttribute('aria-checked'), 'true', quoi);
      assert.equal(await page.getByRole('button', { name: 'Ouvrir la fiche', exact: true }).count(), 0, `${quoi} : E-43 fermé`);
      memeVue(await vue(page), laissee, quoi);
    };

    await versLaFiche(page, async () => memeVue(await vue(page), laissee, 'E-43 ouvert'));
    await retour(page, 'la galaxie').click();
    await verifie('bouton');

    await versLaFiche(page);
    await page.goBack();
    await verifie('navigateur');

    await versLaFiche(page);
    await page.reload();
    await page.getByRole('heading', { name: FICHE, level: 1 }).waitFor();
    for (const theme of ['dark', 'light']) {
      await page.emulateMedia({ colorScheme: theme });
      for (const l of [1280, 834, 390]) {
        await page.setViewportSize({ width: l, height: 900 });
        await poser(page);
        const b = retour(page, 'la galaxie');
        await b.waitFor();
        assert.equal((await b.innerText()).trim(), l < 760 ? 'Retour' : 'Retour à la galaxie', `${l}px`);
        await page.screenshot({ path: `${SHOTS}/fiche-${l}-${theme}.png` });
      }
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    await retour(page, 'la galaxie').click();
    await verifie('rechargement');
    await ctx.close();
  });

  it('MJ en mode Joueur : le retour garde le mode Joueur, la sélection et la vue', async () => {
    const { page, ctx } = await ouvrir('Antor', galaxie());
    await page.getByRole('radio', { name: /Joueur/ }).click();
    await page.getByText('Mode Joueur : vous voyez ce que voit un joueur.').waitFor();
    await carte(page);
    await etoile(page, 'Retour').click();
    await titre(page, 'Retour');
    await bouger(page);
    const laissee = await vue(page);
    await versLaFiche(page, undefined, false);
    await retour(page, 'la galaxie').click();
    await page.waitForURL((u: URL) => u.pathname.endsWith(`/outils/swn/galaxie/${gid}`));
    await page.getByText('Mode Joueur : vous voyez ce que voit un joueur.').waitFor();
    await carte(page);
    await titre(page, 'Retour');
    assert.equal(await page.getByRole('radio', { name: 'Éditer', exact: true }).count(), 0);
    assert.equal(new URL(page.url()).searchParams.get('mode'), null);
    memeVue(await vue(page), laissee, 'mode Joueur');
    await ctx.close();
  });

  it('MJ en « Voyage » : « Voyage » reste pressé au retour', async () => {
    const { page, ctx } = await ouvrir('Antor', galaxie());
    const voyage = page.locator('.commandes').getByRole('button', { name: 'Voyage', exact: true });
    await voyage.click();
    await versLaFiche(page);
    await retour(page, 'la galaxie').click();
    await carte(page);
    await devient(() => voyage.getAttribute('aria-pressed'), 'true');
    await ctx.close();
  });

  it('un hexagone généré choisi revient avec son panneau', async () => {
    const { page, ctx } = await ouvrir('Antor', galaxie());
    await page.locator('circle.gx-genere').first().waitFor({ state: 'attached' });
    const point = await page.evaluate(() => {
      for (const c of Array.from(document.querySelectorAll('circle.gx-genere'))) {
        const b = c.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2;
        if (x > 100 && x < 1100 && y > 150 && y < 780 && document.elementFromPoint(x, y)?.closest('svg.gx-svg')) return [x, y];
      }
      return null;
    });
    assert.ok(point, 'un hexagone généré à l’écran');
    await page.mouse.click(point[0], point[1]);
    const avant = panneau(page, 'Système');
    await avant.waitFor();
    await poser(page);
    const texte = await avant.innerText();
    await versLaFiche(page);
    await retour(page, 'la galaxie').click();
    await carte(page);
    await panneau(page, 'Système').waitFor();
    await page.waitForFunction((t: string) => (document.querySelector('.panneau-lateral') as HTMLElement | null)?.innerText === t, texte);
    await ctx.close();
  });

  it('une route puis une zone choisies en « Éditer » reviennent avec leur panneau', async () => {
    const { page, ctx } = await ouvrir('Antor', `${galaxie()}?mode=edition`);
    for (const [nom, cible] of [['Route', 'line.gx-route-touche'], ['Zone', '.gx-zone-bord']] as const) {
      await page.locator(cible).first().dispatchEvent('click');
      await panneau(page, nom).waitFor();
      await poser(page);
      const texte = await panneau(page, nom).innerText();
      await versLaFiche(page);
      await retour(page, 'la galaxie').click();
      await carte(page);
      await panneau(page, nom).waitFor();
      assert.equal(await panneau(page, nom).innerText(), texte);
      await panneau(page, nom).getByRole('button', { name: 'Fermer', exact: true }).click();
    }
    await ctx.close();
  });

  it('carte d’un système : le corps choisi, « Contenu » et la vue reviennent, par le bouton puis après rechargement', async () => {
    const { page, ctx } = await ouvrir('Antor', interieur());
    const corps = () => page.locator('.cs-corps[data-cle="r-b"]');
    await page.getByRole('button', { name: 'Zoom avant' }).click();
    await poser(page);
    await page.locator('#gx-liste-corps').getByRole('button', { name: /^Bravo/ }).click();
    await panneau(page, 'Astre').waitFor();
    await poser(page);
    const laissee = await milieu(corps());
    for (const quoi of ['bouton', 'rechargement']) {
      await versLaFiche(page);
      if (quoi === 'rechargement') { await page.reload(); await page.getByRole('heading', { name: FICHE, level: 1 }).waitFor(); }
      await retour(page, 'la carte du système').click();
      await page.waitForURL((u: URL) => u.pathname.endsWith(`/outils/swn/galaxie/${gid}/interieur/${ICI.q}/${ICI.r}`));
      await carte(page, true);
      await panneau(page, 'Astre').getByRole('heading', { name: 'Bravo' }).waitFor();
      memeVue([await milieu(corps())], [laissee], quoi);
    }
    // « Contenu » released is kept released.
    await panneau(page, 'Astre').getByRole('button', { name: 'Fermer', exact: true }).click();
    const contenu = page.locator('.commandes').getByRole('button', { name: 'Contenu', exact: true });
    await contenu.click();
    await devient(() => contenu.getAttribute('aria-pressed'), 'false');
    await versLaFiche(page);
    await retour(page, 'la carte du système').click();
    await carte(page, true);
    await devient(() => contenu.getAttribute('aria-pressed'), 'false');
    assert.equal(await panneau(page, 'Contenu').count(), 0);
    assert.equal(await panneau(page, 'Astre').count(), 0);
    await ctx.close();
  });

  it('un corps supprimé pendant qu’on lit la fiche : la carte revient sans lui et sans message', async () => {
    const { page, ctx } = await ouvrir('Antor', interieur());
    await page.locator('#gx-liste-corps').getByRole('button', { name: /^Alpha/ }).click();
    await panneau(page, 'Astre').waitFor();
    await versLaFiche(page);
    sql("DELETE FROM swn_astres WHERE cle = 'r-a'");
    await retour(page, 'la carte du système').click();
    await carte(page, true);
    await panneau(page, 'Contenu').getByRole('heading', { name: 'Corps (2)' }).waitFor();
    assert.equal(await panneau(page, 'Astre').count(), 0);
    assert.equal(await page.getByRole('alert').count(), 0);
    await ctx.close();
  });

  it('un système masqué pendant que la joueuse lit la fiche : la galaxie revient sans lui, sans « Page introuvable. »', async () => {
    const { page, ctx } = await ouvrir('Léa', galaxie());
    await etoile(page, 'Retour').click();
    await titre(page, 'Retour');
    await versLaFiche(page, undefined, false);
    sql("UPDATE swn_systemes SET secret = 1 WHERE cle = 'ret-sys'");
    try {
      await retour(page, 'la galaxie').click();
      await carte(page);
      await panneau(page, 'Système').waitFor({ state: 'detached' });
      await poser(page);
      assert.equal(await etoile(page, 'Retour').count(), 0);
      assert.equal(await page.getByText('Page introuvable.').count(), 0);
    } finally { sql("UPDATE swn_systemes SET secret = 0 WHERE cle = 'ret-sys'"); }
    await ctx.close();
  });

  it('galaxie cachée pendant la lecture, MJ en mode Joueur : la page « pas visible », dont « Quitter le mode Joueur » sort', async () => {
    const { page, ctx } = await ouvrir('Antor', galaxie());
    await page.getByRole('radio', { name: /Joueur/ }).click();
    await page.getByText('Mode Joueur : vous voyez ce que voit un joueur.').waitFor();
    await carte(page);
    await versLaFiche(page, undefined, false);
    const change = async (visible: boolean) => {
      const autre = await connecte(browser, srv.base, 'Antor');
      const api = `/api/univers/${univers}/outils/swn/galaxie/galaxies/${gid}`;
      const g = (await (await autre.page.request.get(api)).json()) as Any;
      assert.equal((await autre.page.request.patch(api, { data: { visible, version: g.version } })).status(), 200);
      await autre.ctx.close();
    };
    await change(false);
    try {
      await retour(page, 'la galaxie').click();
      await page.getByText('Cette carte n’est pas visible des joueurs.').or(page.getByText("Cette carte n'est pas visible des joueurs.")).waitFor();
      await page.getByRole('button', { name: 'Quitter le mode Joueur' }).click();
      await carte(page);
      await poser(page);
      assert.equal(await page.getByText('Mode Joueur : vous voyez ce que voit un joueur.').count(), 0, 'le MJ est sorti du mode Joueur');
      assert.equal(await page.getByRole('radio', { name: 'Éditer', exact: true }).count(), 1);
    } finally { await change(true); }
    await ctx.close();
  });

  const BANDEAU = 'Mode Joueur : vous voyez ce que voit un joueur.';
  async function enModeJoueur(page: Any, dedans = false) {
    await page.getByRole('radio', { name: /Joueur/ }).click();
    await page.getByText(BANDEAU).waitFor();
    await carte(page, dedans);
  }

  it('MJ en mode Joueur : la fiche rechargée puis le retour du navigateur gardent le mode Joueur ; en sortir tient au rechargement de la carte', async () => {
    const { page, ctx } = await ouvrir('Antor', galaxie());
    await enModeJoueur(page);
    await etoile(page, 'Retour').click();
    await titre(page, 'Retour');
    await versLaFiche(page, undefined, false);
    // The reload loses the mode held in memory: only the entry of the map can give it back.
    await page.reload();
    await page.getByRole('heading', { name: FICHE, level: 1 }).waitFor();
    await page.goBack();
    await page.waitForURL((u: URL) => u.pathname.endsWith(`/outils/swn/galaxie/${gid}`));
    await page.getByText(BANDEAU).waitFor();
    await carte(page);
    await titre(page, 'Retour');
    await page.getByRole('radio', { name: 'Mode MJ', exact: true }).click();
    await page.getByRole('radio', { name: 'Éditer', exact: true }).waitFor();
    await page.reload();
    await carte(page);
    await page.getByRole('radio', { name: 'Éditer', exact: true }).waitFor();
    assert.equal(await page.getByText(BANDEAU).count(), 0, 'le MJ reste hors du mode Joueur');
    await ctx.close();
  });

  it('carte d’un système en mode Joueur : la fiche rechargée puis le retour du navigateur rendent le mode Joueur et le corps', async () => {
    const { page, ctx } = await ouvrir('Antor', interieur());
    await enModeJoueur(page, true);
    await page.locator('#gx-liste-corps').getByRole('button', { name: /^Bravo/ }).click();
    await panneau(page, 'Astre').waitFor();
    await versLaFiche(page, undefined, false);
    await page.reload();
    await page.getByRole('heading', { name: FICHE, level: 1 }).waitFor();
    await page.goBack();
    await page.waitForURL((u: URL) => u.pathname.endsWith(`/interieur/${ICI.q}/${ICI.r}`));
    await page.getByText(BANDEAU).waitFor();
    await carte(page, true);
    await panneau(page, 'Astre').getByRole('heading', { name: 'Bravo' }).waitFor();
    assert.equal(new URL(page.url()).searchParams.get('mode'), null);
    await ctx.close();
  });

  // What the bar paints: every leaf box, clipped by the ancestors that cut their overflow, grouped by the bar's own child. Two
  // groups that intersect are two things written over one another.
  const RECOUVREMENTS = () => {
    type B = { g: number; quoi: string; x1: number; y1: number; x2: number; y2: number };
    const barre = document.querySelector('header.haute-doc')!;
    const boites: B[] = [];
    Array.from(barre.children).forEach((groupe, g) => {
      for (const el of [groupe, ...Array.from(groupe.querySelectorAll('*'))]) {
        if (el.closest('[role="menu"], [role="dialog"]') || el.closest('svg') !== (el.tagName === 'svg' ? el : null)) continue;
        const texte = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim() !== '');
        if (!texte && el.tagName !== 'svg' && !el.matches('button, a')) continue;
        const r = el.getBoundingClientRect(), style = getComputedStyle(el);
        if (style.visibility === 'hidden' || r.width <= 1 || r.height <= 1) continue;
        let x1 = r.left, x2 = r.right;
        for (let p: Element | null = el; p && p !== barre; p = p.parentElement) {
          if (getComputedStyle(p).overflowX === 'visible') continue;
          const c = p.getBoundingClientRect();
          x1 = Math.max(x1, c.left); x2 = Math.min(x2, c.right);
        }
        if (x2 - x1 > 1) boites.push({ g, quoi: `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''} « ${(el.textContent ?? '').trim().slice(0, 30)} »`, x1, y1: r.top, x2, y2: r.bottom });
      }
    });
    const mal: string[] = [];
    for (const [i, a] of boites.entries()) {
      if (a.x1 < -0.5 || a.x2 > window.innerWidth + 0.5) mal.push(`hors de la fenêtre : ${a.quoi}`);
      for (const b of boites.slice(i + 1)) {
        if (a.g !== b.g && Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1) > 1 && Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1) > 1) mal.push(`${a.quoi} sur ${b.quoi}`);
      }
    }
    return mal;
  };

  it('la barre de la fiche avec « Retour à la carte du système » : rien ne s’écrit par-dessus rien à 1280, 834 et 390 px', async () => {
    const api = await connecte(browser, srv.base, 'Antor');
    const fiches = `/api/univers/${univers}/fiches`;
    const phare = ((await (await api.page.request.get(`${fiches}?recherche=${encodeURIComponent(FICHE)}`)).json()) as Any);
    const phareId = (phare.fiches ?? phare).find((f: Any) => f.titre === FICHE).id;
    // A long trail: the case where the bar is the most crowded.
    let parent: number | null = null;
    for (const titreLong of ['Les Confins oubliés du couchant', 'Archipel des Brumes persistantes', 'Grande île de la Sentinelle']) {
      const f = (await (await api.page.request.post(fiches, { data: { type: 'lieu', titre: titreLong } })).json()) as Any;
      if (parent !== null) assert.equal((await api.page.request.patch(`${fiches}/${f.id}`, { data: { parent } })).status(), 200);
      parent = f.id;
    }
    assert.equal((await api.page.request.patch(`${fiches}/${phareId}`, { data: { parent } })).status(), 200);
    await api.ctx.close();

    for (const compte of ['Antor', 'Léa']) {
      const { page, ctx } = await ouvrir(compte, interieur());
      await versLaFiche(page, undefined, compte === 'Antor');
      await retour(page, 'la carte du système').waitFor();
      await page.getByRole('navigation', { name: 'Fil d’Ariane' }).getByText(FICHE).waitFor();
      const mal: Record<string, string[]> = {};
      for (const theme of ['dark', 'light']) {
        await page.emulateMedia({ colorScheme: theme });
        for (const l of [1280, 834, 390]) {
          await page.setViewportSize({ width: l, height: 900 });
          await poser(page);
          const m = await page.evaluate(RECOUVREMENTS);
          if (m.length) mal[`${compte} ${l} ${theme}`] = m;
          await page.screenshot({ path: `${SHOTS}/barre-${compte}-${l}-${theme}.png` });
          if (l >= 834) {
            const nom = await page.locator('.bouton-univers .nom').evaluate((n: HTMLElement) => [n.clientWidth, n.scrollWidth]);
            assert.ok(nom[0]! > 0 && nom[1]! <= nom[0]!, `${compte} ${l}px : nom de l’univers entier (${nom})`);
          }
        }
      }
      assert.deepEqual(mal, {});
      await ctx.close();
    }
  });

  // The trail itself: two crumbs painted over one another.
  const FIL = () => {
    const maillons = Array.from(document.querySelectorAll('header.haute-doc .ariane .maillon'));
    const boites = maillons.map((m) => Array.from(m.querySelectorAll('svg, .tronque, button')).filter((e) => !e.closest('[role="menu"]')).map((e) => {
      const r = e.getBoundingClientRect();
      let x1 = r.left, x2 = r.right;
      for (let p: Element | null = e; p && !p.matches('header'); p = p.parentElement) {
        if (getComputedStyle(p).overflowX === 'visible') continue;
        const c = p.getBoundingClientRect();
        x1 = Math.max(x1, c.left); x2 = Math.min(x2, c.right);
      }
      return { x1, x2, w: r.width };
    }).filter((b) => b.w > 1 && b.x2 - b.x1 > 1));
    const mal: string[] = [];
    boites.forEach((a, i) => boites.slice(i + 1).forEach((b, j) => {
      if (a.some((x) => b.some((y) => Math.min(x.x2, y.x2) - Math.max(x.x1, y.x1) > 1))) mal.push(`maillon ${i} sur maillon ${i + j + 1}`);
    }));
    return mal;
  };

  it('la barre de la fiche avec « Retour à … » : sans ancêtre, avec un seul ou deux au nom long, rien ne se superpose, maillons compris', async () => {
    const api = await connecte(browser, srv.base, 'Antor');
    const fiches = `/api/univers/${univers}/fiches`;
    const trouver = async (t: string) => {
      const r = (await (await api.page.request.get(`${fiches}?recherche=${encodeURIComponent(t)}`)).json()) as Any;
      return (r.fiches ?? r).find((f: Any) => f.titre === t).id as number;
    };
    const phareId = await trouver(FICHE);
    const confins = await trouver('Les Confins oubliés du couchant');
    const archipel = await trouver('Archipel des Brumes persistantes');
    const mal: Record<string, string[]> = {};
    try {
      for (const [ancetres, parent] of [[0, null], [1, confins], [2, archipel]] as const) {
        assert.equal((await api.page.request.patch(`${fiches}/${phareId}`, { data: { parent } })).status(), 200);
        const { page, ctx } = await ouvrir('Antor', interieur());
        await versLaFiche(page);
        await retour(page, 'la carte du système').waitFor();
        await page.getByRole('navigation', { name: 'Fil d’Ariane' }).getByText(FICHE).waitFor();
        for (const l of [1280, 1100, 1000, 900, 834, 800, 390]) {
          await page.setViewportSize({ width: l, height: 900 });
          await poser(page);
          const m = [...(await page.evaluate(RECOUVREMENTS)), ...(await page.evaluate(FIL))];
          if (m.length) mal[`${ancetres} ancêtre(s) ${l}`] = m;
          await page.screenshot({ path: `${SHOTS}/fil-${ancetres}-${l}.png` });
        }
        await ctx.close();
      }
    } finally { await api.ctx.close(); }
    assert.deepEqual(mal, {});
  });

  // The order of giving way (docs/charte.md, RetourSurface): the tool's name, then the ancestors, the current title last.
  // A string: the loader names inner functions with a helper the page does not have.
  const COUPES = `(() => {
    const maillons = Array.from(document.querySelectorAll('header.haute-doc .ariane .maillon:not(.plie)'));
    const [outil, titre, ancetre] = [document.querySelector('header.haute-doc .nom-outil .tronque'),
      maillons.at(-1)?.querySelector('.tronque'), maillons.length > 1 ? maillons.at(-2).querySelector('.tronque') : null]
      .map((h) => h && h.getBoundingClientRect().width > 1 ? { l: h.getBoundingClientRect().width, coupe: h.scrollWidth > h.clientWidth } : null);
    return { outil, titre, ancetre, nomOutil: document.querySelector('header.haute-doc .nom-outil')?.getBoundingClientRect().width ?? 0,
      boiteAncetre: maillons.length > 1 ? maillons.at(-2).getBoundingClientRect().width : 0 };
  })()`;

  it('la barre de la fiche avec « Retour à … » : le titre courant est coupé en dernier, le nom d’outil d’abord', async () => {
    const api = await connecte(browser, srv.base, 'Antor');
    const fiches = `/api/univers/${univers}/fiches`;
    const creer = async (titreFiche: string) => ((await (await api.page.request.post(fiches, { data: { type: 'lieu', titre: titreFiche } })).json()) as Any).id as number;
    const trouver = async (t: string) => {
      const r = (await (await api.page.request.get(`${fiches}?recherche=${encodeURIComponent(t)}`)).json()) as Any;
      return (r.fiches ?? r).find((f: Any) => f.titre === t).id as number;
    };
    const phareId = await trouver(FICHE);
    const court = await creer('Vaisseaux');
    const long = await creer('Archipel des Tempêtes qui ne finissent jamais');
    const mal: string[] = [];
    try {
      for (const [quoi, parent] of [['sans ancêtre', null], ['ancêtre court', court], ['ancêtre long', long]] as const) {
        assert.equal((await api.page.request.patch(`${fiches}/${phareId}`, { data: { parent } })).status(), 200);
        const { page, ctx } = await ouvrir('Antor', interieur());
        await versLaFiche(page);
        await retour(page, 'la carte du système').waitFor();
        await page.getByRole('navigation', { name: 'Fil d’Ariane' }).getByText(FICHE).waitFor();
        for (const theme of ['dark', 'light']) {
          await page.emulateMedia({ colorScheme: theme });
          for (const l of [1440, 1366, 1280, 1200, 1100, 1000, 900, 834]) {
            await page.setViewportSize({ width: l, height: 900 });
            await poser(page);
            const c = (await page.evaluate(COUPES)) as Any;
            const ici = `${quoi} ${l} ${theme} ${JSON.stringify(c)}`;
            assert.ok(c.titre, `${ici} : titre peint`);
            // From 1280 px a short trail has room for the title and its ancestor: the case the verification reported.
            if (parent !== long && l >= 1280 && (c.titre.coupe || c.ancetre?.coupe)) mal.push(`fil coupé : ${ici}`);
            // Nothing of the trail is cut while the tool's name could still shrink (64 px floor).
            if ((c.titre.coupe || c.ancetre?.coupe) && c.nomOutil > 65) mal.push(`fil coupé avant le nom d'outil : ${ici}`);
            // The title is cut only once the ancestor is down to its 8 characters (about 90 px with its chevron).
            if (c.titre.coupe && c.boiteAncetre > 110) mal.push(`titre coupé avant l'ancêtre : ${ici}`);
          }
        }
        await page.setViewportSize({ width: 1280, height: 900 });
        await poser(page);
        await page.screenshot({ path: `${SHOTS}/coupe-${parent === null ? 0 : parent === court ? 'court' : 'long'}-1280.png` });
        await ctx.close();
      }
    } finally {
      await api.page.request.patch(`${fiches}/${phareId}`, { data: { parent: null } });
      await api.ctx.close();
    }
    assert.deepEqual(mal, []);
  });
});
