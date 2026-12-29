// ecrans: fiche, cartes
// kanevas-navigation-univers-menu-cadre : le cadre documents (barre du haut, arbre, menu sur le bouton de l'univers, pied).
//
// TEST PLAN (valeurs écrites à la main, depuis la fiche de tâche)
//   nominal   : Antor (MJ) ouvre le menu depuis une fiche, choisit « Cartes » → galerie, sans arbre, « Cartes » courante au menu
//   droits    : Léa (joueuse) ouvre le menu : ni « Membres », ni « Paramètres », ni « Historique »
//   téléphone : 390 px, le menu prend tout l'écran en une colonne ; l'arbre s'ouvre en tiroir depuis la barre, Échap le ferme
//   recherche : « Rechercher » ouvre l’ouverture rapide (E-44) ; le titre garde l’ancien libellé (inventaire des écrans)
//   pied      : un contenu posé dans #pied-cadre s'affiche sous la colonne de lecture et hors d'elle ; vide, hauteur nulle
//   panne visée : une barre latérale qui reste dans l'univers ; un pied qui garde une hauteur vide ou qui s'insère dans la colonne
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import {
  type Any,
  ajouterMembre,
  allerMembres,
  attendre,
  connecte,
  creerFiche,
  creerUnivers,
  launch,
  ouvrirMenuUnivers,
  skipBrowser,
  startServer,
} from './harnais.test.js';

const opts = { skip: skipBrowser };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let antor: Any;
let lea: Any;
let fiche = '';

before(async () => {
  if (skipBrowser) return;
  srv = await startServer();
  browser = await launch();
  antor = (await connecte(browser, srv.base, 'Antor')).page;
  lea = (await connecte(browser, srv.base, 'Léa')).page;
  await creerUnivers(antor, 'Lame d’Ébène');
  await allerMembres(antor);
  await ajouterMembre(antor, 'lea', 'Joueur');
  await creerFiche(antor, 'personnage', 'Maître Aldric');
  fiche = new URL(antor.url()).pathname;
});

after(async () => {
  if (skipBrowser) return;
  await browser?.close();
  srv?.stop();
});

const racine = (p: Any) => new URL(p.url()).pathname.match(/^\/univers\/[^/]+/)![0];

test('Antor : du menu à la galerie « Cartes », sans arbre, « Cartes » courante', opts, async () => {
  await antor.setViewportSize({ width: 1280, height: 800 });
  await antor.goto(fiche);
  await attendre(antor);
  await antor.getByRole('complementary', { name: 'Arbre', exact: true }).waitFor();
  assert.equal(await antor.getByRole('complementary', { name: 'Barre latérale' }).count(), 0, 'plus de barre latérale dans un univers');
  const menu = await ouvrirMenuUnivers(antor);
  await menu.getByRole('link', { name: /^Cartes/ }).click();
  await attendre(antor);
  assert.match(new URL(antor.url()).pathname, /\/cartes$/);
  assert.equal(await antor.getByRole('complementary', { name: 'Arbre', exact: true }).count(), 0, 'la galerie n’a pas d’arbre');
  const m2 = await ouvrirMenuUnivers(antor);
  const courant = m2.locator('[aria-current="page"]');
  assert.match(await courant.first().innerText(), /Cartes/);
});

test('Léa : le menu n’a ni Membres, ni Paramètres, ni Historique', opts, async () => {
  await lea.setViewportSize({ width: 1280, height: 800 });
  await lea.goto(racine(antor));
  await attendre(lea);
  const menu = await ouvrirMenuUnivers(lea);
  for (const nom of ['Membres', 'Paramètres', 'Historique']) {
    assert.equal(await menu.getByRole('link', { name: nom, exact: true }).count(), 0, nom);
  }
  assert.ok(await menu.getByRole('link', { name: /^Cartes/ }).count());
});

test('390 px : le menu est une colonne plein écran, l’arbre un tiroir ouvert depuis la barre, Échap le ferme', opts, async () => {
  await antor.setViewportSize({ width: 390, height: 800 });
  await antor.goto(racine(antor));
  await attendre(antor);
  const menu = await ouvrirMenuUnivers(antor);
  const boite = await menu.boundingBox();
  assert.ok(boite.width >= 389 && boite.height >= 799, `plein écran : ${JSON.stringify(boite)}`);
  const colonnes = await menu.locator('.colonnes').evaluate((el: Any) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  assert.equal(colonnes, 1);
  await antor.keyboard.press('Escape');
  await menu.waitFor({ state: 'hidden' });
  const bouton = antor.getByRole('button', { name: 'Arbre de la base de connaissance' });
  assert.equal(await bouton.getAttribute('aria-expanded'), 'false');
  await bouton.click();
  assert.equal(await bouton.getAttribute('aria-expanded'), 'true');
  const arbre = antor.getByRole('complementary', { name: 'Arbre', exact: true });
  await arbre.getByRole('link', { name: 'Comptes-rendus', exact: true }).waitFor({ state: 'visible' });
  await antor.keyboard.press('Escape');
  await antor.waitForFunction(() => document.querySelector('.bouton-arbre')?.getAttribute('aria-expanded') === 'false');
  await antor.waitForFunction(() => document.activeElement?.classList.contains('bouton-arbre'));
});

test('« Rechercher » mène à la recherche', opts, async () => {
  await antor.setViewportSize({ width: 1280, height: 800 });
  await antor.goto(fiche);
  await attendre(antor);
  const avant = new URL(antor.url()).pathname;
  await antor.getByRole('button', { name: 'Rechercher', exact: true }).click();
  await antor.getByRole('dialog', { name: 'Ouvrir…' }).waitFor();
  assert.equal(new URL(antor.url()).pathname, avant);
});

test('pied du cadre : vide il n’a aucune hauteur ; garni il s’affiche sous la colonne de lecture et hors d’elle', opts, async () => {
  await antor.setViewportSize({ width: 1280, height: 800 });
  await antor.goto(fiche);
  await attendre(antor);
  const pied = antor.locator('#pied-cadre');
  assert.equal(await pied.count(), 1);
  assert.equal((await pied.evaluate((el: Any) => el.getBoundingClientRect().height)), 0, 'vide : hauteur nulle');
  await pied.evaluate((el: Any) => {
    const b = document.createElement('div');
    b.id = 'pied-essai';
    b.style.height = '48px';
    b.textContent = 'Lecture';
    el.appendChild(b);
  });
  const mesures = await antor.evaluate(() => {
    const p = document.querySelector('#pied-cadre')!;
    const c = document.querySelector('main.principal')!;
    return { pied: p.getBoundingClientRect().toJSON(), colonne: c.getBoundingClientRect().toJSON(), dans: c.contains(p) };
  });
  assert.equal(mesures.dans, false, 'hors de la colonne de lecture');
  assert.ok(mesures.pied.height >= 48, `le pied a sa hauteur : ${mesures.pied.height}`);
  assert.ok(mesures.pied.top >= mesures.colonne.top, 'le pied est sous le début de la colonne');
  assert.ok(mesures.pied.bottom <= 800 + 0.5, 'le pied est dans l’écran');
  assert.ok(await antor.locator('#pied-essai').isVisible());
  await pied.evaluate((el: Any) => el.replaceChildren());
  assert.equal((await pied.evaluate((el: Any) => el.getBoundingClientRect().height)), 0, 'revidé : hauteur nulle');
});

// Barre haute des documents (réouverture verify) : « / » + icône + nom de l'outil, droite tenue sans fil d'Ariane, nom jusqu'à 200 px.
const mesurerBarre = (p: Any) =>
  p.evaluate(() => {
    const barre = document.querySelector('.haute-doc')!;
    const r = (s: string) => barre.querySelector(s)?.getBoundingClientRect().toJSON() ?? null;
    const nom = barre.querySelector('.nom-outil') as HTMLElement | null;
    return {
      sep: barre.querySelector('.sep-outil')?.textContent ?? null,
      icone: !!nom?.querySelector('svg'),
      nom: r('.nom-outil'),
      libelle: nom?.querySelector('.tronque') as HTMLElement | null ? { sw: (nom!.querySelector('.tronque') as HTMLElement).scrollWidth, cw: (nom!.querySelector('.tronque') as HTMLElement).clientWidth, texte: nom!.innerText } : null,
      recherche: r('.recherche-haute'),
      barre: barre.getBoundingClientRect().toJSON(),
    };
  });

test('barre haute à 1440 px sur Cartes : « / », icône et nom de l’outil, Rechercher à droite, nom entier', opts, async () => {
  await antor.setViewportSize({ width: 1440, height: 900 });
  await antor.goto(`${racine(antor)}/cartes`);
  await attendre(antor);
  const m = await mesurerBarre(antor);
  assert.equal(m.sep, '/');
  assert.ok(m.icone, 'icône de l’outil');
  assert.match(m.libelle.texte, /Cartes/);
  assert.ok(m.libelle.sw <= m.libelle.cw, 'le nom n’est pas coupé');
  assert.ok(m.recherche.left > m.nom.right + 100, `Rechercher repoussé à droite : nom ${m.nom.right}, recherche ${m.recherche.left}`);
  assert.ok(m.barre.right - (m.recherche.right) < 400, 'Rechercher dans la moitié droite de la barre');
});

test('barre haute à 1440 px sur une fiche : « Base de connaissance » entier (200 px max), Rechercher à droite', opts, async () => {
  await antor.setViewportSize({ width: 1440, height: 900 });
  await antor.goto(fiche);
  await attendre(antor);
  const m = await mesurerBarre(antor);
  assert.equal(m.sep, '/');
  assert.ok(m.icone);
  assert.match(m.libelle.texte, /Base de connaissance/);
  assert.ok(m.libelle.sw <= m.libelle.cw, `nom coupé : ${JSON.stringify(m.libelle)}`);
  assert.ok(m.nom.width <= 200.5, `nom ≤ 200 px : ${m.nom.width}`);
  assert.ok(m.recherche.left > m.nom.right, 'Rechercher après le nom');
});

test('barre haute à 390 px : ni « / » ni espaceur, le nom de l’outil garde sa place', opts, async () => {
  await antor.setViewportSize({ width: 390, height: 800 });
  await antor.goto(`${racine(antor)}/cartes`);
  await attendre(antor);
  const vu = await antor.evaluate(() => ({
    sep: getComputedStyle(document.querySelector('.haute-doc .sep-outil')!).display,
    esp: getComputedStyle(document.querySelector('.haute-doc .espaceur-haute')!).display,
    nom: document.querySelector('.haute-doc .nom-outil')!.getBoundingClientRect().width,
    deborde: document.documentElement.scrollWidth > window.innerWidth,
  }));
  assert.equal(vu.sep, 'none');
  assert.equal(vu.esp, 'none');
  assert.ok(vu.nom > 0);
  assert.equal(vu.deborde, false);
});

// B-172 (réouverture recette) : sous `pointer: coarse`, toute cible de la barre du haut et de l'arbre fait au moins 44 px, touchable sur
// toute cette surface. Panne visée : la règle tactile retirée, ou une boîte de 44 px rognée ou recouverte par sa voisine.
const LARGEURS = [[834, 1112], [1194, 834], [390, 780]] as const;

/** Une page au doigt, sur la session d'Antor. */
async function auDoigt(width: number, height: number): Promise<{ ctx: Any; page: Any }> {
  const ctx = await browser.newContext({ baseURL: srv.base, storageState: await antor.context().storageState(), viewport: { width, height }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30000);
  return { ctx, page };
}

/** Les cibles visibles de `zones` : leur boîte, ce que le doigt atteint à 21 px du centre sur chaque axe, et la place dans l'écran. */
const cibles = (p: Any, zones: string) =>
  p.evaluate((z: string) => {
    const liste: { nom: string; l: number; h: number; atteinte: boolean; dansEcran: boolean }[] = [];
    for (const zone of Array.from(document.querySelectorAll(z))) {
      for (const el of Array.from(zone.querySelectorAll('a[href], button, [role="menuitem"]')) as HTMLElement[]) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const b = el.getBoundingClientRect();
        const cx = b.left + b.width / 2;
        const cy = b.top + b.height / 2;
        const atteinte = [[cx, cy - 21], [cx, cy + 21], [cx - 21, cy], [cx + 21, cy]].every(([x, y]) => el.contains(document.elementFromPoint(x!, y!)));
        liste.push({
          nom: el.getAttribute('aria-label') ?? el.getAttribute('title') ?? el.textContent!.trim(),
          l: Math.round(b.width * 10) / 10,
          h: Math.round(b.height * 10) / 10,
          atteinte,
          dansEcran: b.left >= -0.5 && b.right <= window.innerWidth + 0.5,
        });
      }
    }
    return liste;
  }, zones);

async function exiger44(p: Any, zones: string, ou: string, attendues: string[]): Promise<void> {
  const liste = await cibles(p, zones);
  for (const nom of attendues) assert.ok(liste.some((c: Any) => c.nom.startsWith(nom)), `${ou} : cible « ${nom} » absente de ${JSON.stringify(liste.map((c: Any) => c.nom))}`);
  const fautives = liste.filter((c: Any) => c.l < 43.9 || c.h < 43.9 || !c.atteinte || !c.dansEcran);
  assert.deepEqual(fautives, [], ou);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false, `${ou} : débordement horizontal`);
}

test('au doigt, à 834, 1194 et 390 px : toute cible de la barre du haut et de l’arbre d’une fiche fait 44 px et se touche', opts, async () => {
  for (const [w, h] of LARGEURS) {
    const { ctx, page } = await auDoigt(w, h);
    await page.goto(fiche);
    await attendre(page);
    await page.locator('#assistant-bouton button').waitFor();
    assert.ok(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), 'pointeur grossier');
    const barre = ['Menu de', 'Base de connaissance', 'Rechercher', 'Mode MJ'];
    await exiger44(page, '.entete-documents', `${w} px, barre`, w < 760 ? ['Base de connaissance', 'Rechercher', 'Mode MJ', 'Arbre de la base de connaissance'] : barre.slice(1));
    if (w < 760) {
      await page.getByRole('button', { name: 'Arbre de la base de connaissance' }).tap();
      await page.waitForFunction(() => document.querySelector('.colonne-arbre')!.getBoundingClientRect().left === 0);
    }
    await exiger44(page, '.colonne-arbre', `${w} px, arbre`, ['Vue d’ensemble', 'Comptes-rendus', 'Personnages', 'Lieux']);
    // E-42 au doigt, là où le menu est un panneau : un toucher sur le fond de page le ferme et rend le focus au bouton.
    if (w >= 760) {
      await page.locator('.bouton-univers').tap();
      const menu = page.getByRole('dialog', { name: /^Menu de l.univers$/ });
      await menu.waitFor({ state: 'visible' });
      const b = (await menu.boundingBox())!;
      await page.touchscreen.tap(w - 10, b.y + b.height - 10);
      await menu.waitFor({ state: 'hidden' });
      await page.waitForFunction(() => document.activeElement?.classList.contains('bouton-univers'), undefined, { timeout: 5000 });
      assert.equal(new URL(page.url()).pathname, fiche, `${w} px : le toucher hors du menu n’a pas navigué`);
    }
    await ctx.close();
  }
});

/** Des lieux rangés l’un sous l’autre ; rend l’adresse du dernier. */
function ranger(titres: string[]): Promise<string> {
  const ref = racine(antor).split('/')[2]!;
  return antor.evaluate(async ([univers, liste]: [string, string[]]) => {
      const comptes = await (await fetch('/api/univers')).json();
      const u = ((comptes.univers ?? comptes) as { id: number; cle?: string }[]).find((x) => [String(x.id), x.cle].includes(univers))!;
      let parent: number | null = null;
      let cle = '';
      for (const titre of liste) {
        const r = await fetch(`/api/univers/${u.id}/fiches`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'lieu', titre, parent }) });
        if (!r.ok) throw new Error(`fiche : ${r.status} ${await r.text()}`);
        const lue = await r.json();
        const f = lue.fiche ?? lue;
        parent = f.id as number;
        cle = String(f.cle ?? f.id);
      }
      return `/univers/${univers}/fiche/${cle}`;
    }, [ref, titres] as [string, string[]]);
}

test('au doigt, deux ou trois ancêtres : ni le fil, ni son menu « … », ni « Retour à la carte » ne passent sous un bouton ou sous 44 px', opts, async () => {
  const cas = [
    ['deux ancêtres', await ranger(['Les Sphères', 'Port-Sel', 'La Taverne du Kraken'])],
    ['trois ancêtres', await ranger(['Les Sphères', 'Port-Sel', 'Les Docks', 'La Taverne du Kraken'])],
  ] as const;
  const fautes: string[] = [];
  for (const [w, h] of LARGEURS) {
    for (const retour of [false, true]) {
      const { ctx, page } = await auDoigt(w, h);
      for (const [nom, adresse] of cas) {
        const ou = `${w} px, ${nom}${retour ? ', avec retour' : ''}`;
        await page.goto(adresse);
        await attendre(page);
        if (retour) {
          // Écrire et recharger d'un seul geste : le routeur ne connaît pas cet état, une réécriture de l'adresse entre les deux l'effacerait.
          await Promise.all([
            page.waitForEvent('load'),
            page.evaluate((a: string) => {
              history.replaceState({ ...history.state, usr: { retour: { adresse: a, libelle: 'la carte', cle: 'essai' } } }, '');
              location.reload();
            }, `${racine(antor)}/cartes`),
          ]);
          await attendre(page);
          await page.getByRole('button', { name: 'Retour à la carte' }).waitFor();
        }
        await page.locator('#assistant-bouton button').waitFor();
        await page.locator('.haute-doc .ariane .maillon.dernier').waitFor();
        await exiger44(page, '.entete-documents', ou, retour ? ['Retour à la carte', 'Rechercher'] : ['Rechercher']).catch((e: Error) => fautes.push(e.message));
        // Le titre de la page courante se coupe par « … » avant le bouton suivant, jamais dessous.
        const sous = await page.evaluate(() => {
          const t = document.querySelector('.haute-doc .ariane .maillon.dernier .tronque')!.getBoundingClientRect();
          return Array.from(document.querySelectorAll('.haute-doc > button, .haute-doc .mode'))
            .map((el) => ({ nom: el.getAttribute('aria-label'), b: el.getBoundingClientRect() }))
            .filter(({ b }) => b.width && b.left < t.right - 0.5 && b.right > t.left + 0.5 && b.top < t.bottom && b.bottom > t.top)
            .map(({ nom: n, b }) => `${n} : titre jusqu’à ${Math.round(t.right)}, bouton dès ${Math.round(b.left)}`);
        });
        if (sous.length) fautes.push(`${ou} : titre sous ${sous.join(' ; ')}`);
        // Sous 1100 px, deux ancêtres ou plus se replient dans « … » (le bouton se nomme de son texte, pas du nom du menu).
        const plie = page.locator('.haute-doc .ariane .maillon.plie button');
        if (w < 1100) assert.equal(await plie.count(), 1, `${ou} : bouton « … » du fil`);
        // Le titre de la page reste lisible : coupé, jamais réduit à rien.
        const largeurTitre = await page.evaluate(() => document.querySelector('.haute-doc .ariane .maillon.dernier .tronque')!.getBoundingClientRect().width);
        if (largeurTitre < 24) fautes.push(`${ou} : titre courant réduit à ${Math.round(largeurTitre)} px`);
        if (await plie.count()) {
          await plie.tap();
          await page.getByRole('menuitem').first().waitFor();
          await page.waitForFunction(() => getComputedStyle(document.querySelector('.haute-doc [role="menu"]')!).opacity === '1');
          await exiger44(page, '.haute-doc [role="menu"]', `${ou}, menu « … »`, []).catch((e: Error) => fautes.push(e.message));
          await page.keyboard.press('Escape');
        }
      }
      await ctx.close();
    }
  }
  assert.deepEqual(fautes, []);
});

test('au doigt, types illisibles : « Réessayer » de l’arbre fait 44 px', opts, async () => {
  const { ctx, page } = await auDoigt(834, 1112);
  await page.route(/\/types(\?.*)?$/, (r: Any) => r.abort());
  await page.goto(fiche);
  await page.getByText('Impossible de charger les types.').waitFor();
  await exiger44(page, '.colonne-arbre', 'arbre en erreur', ['Réessayer']);
  await ctx.close();
});

// B-11 / E-9 (réouverture) : un compte sans rôle lit « Page introuvable. » avant que la liste de ses univers soit arrivée. Panne visée :
// le changement de cadre qui suit remonte l'écran, le refus affiché disparaît derrière un « Chargement… » puis revient.
test('univers lents, compte sans rôle : « Page introuvable. » une fois affiché ne disparaît plus, et une autre adresse la quitte', opts, async () => {
  const teo = (await connecte(browser, srv.base, 'Teo')).page;
  await teo.setViewportSize({ width: 1280, height: 800 });
  for (const adresse of [`${racine(antor)}/fiches/personnage`, fiche, `${racine(antor)}/cartes`, `${racine(antor)}/membres`, racine(antor)]) {
    let liberer = () => {};
    const retenue = new Promise<void>((r) => (liberer = r));
    const motif = /\/api\/univers$/;
    await teo.route(motif, async (route: Any) => {
      await retenue;
      await route.continue();
    });
    await teo.goto(adresse);
    await teo.getByText('Page introuvable.').waitFor();
    await teo.evaluate(() => {
      const w = window as any;
      w.disparitions = 0;
      new MutationObserver(() => {
        if (!document.body.innerText.includes('Page introuvable.')) w.disparitions++;
      }).observe(document.body, { subtree: true, childList: true, characterData: true });
    });
    const arrivee = teo.waitForResponse((r: Any) => motif.test(r.url()));
    liberer();
    await arrivee;
    // Le cadre du dehors est là : sa barre latérale.
    await teo.getByRole('complementary', { name: 'Barre latérale' }).waitFor();
    await attendre(teo);
    assert.equal(await teo.evaluate(() => (window as any).disparitions), 0, adresse);
    assert.equal(await teo.getByText('Page introuvable.').count(), 1, adresse);
    await teo.unroute(motif);
  }
  // Le refus est celui d'une adresse : suivre un lien du cadre mène ailleurs, sans le garder.
  await teo.getByRole('link', { name: 'Mes univers' }).first().click();
  await attendre(teo);
  assert.equal(new URL(teo.url()).pathname, '/');
  assert.equal(await teo.getByText('Page introuvable.').count(), 0);
  await teo.context().close();
});

// « Phone » (docs/systemes/socle/navigation-menu.md : « Nothing wraps, nothing overflows ») : un titre long sous un ou deux ancêtres,
// dans une fenêtre de 390 px à la souris. Panne visée : le dernier maillon prend toute la seconde ligne en plus de ceux qui le précèdent.
test('barre haute à 390 px, fiche rangée au titre long : la page ne déborde pas en largeur', opts, async () => {
  await antor.setViewportSize({ width: 1280, height: 800 });
  await antor.goto(racine(antor));
  await attendre(antor);
  const ref = racine(antor).split('/')[2]!;
  const long = 'La Taverne du Kraken aux mille lanternes et aux comptoirs sans fin du vieux port';
  const adresses: string[] = [];
  // Le dernier cas renverse le partage : titre court sous un ancêtre long, c'est l'ancêtre qui cède et le titre reste entier.
  for (const titres of [['Le Grand Vide', long], ['La Haute Mer', 'Le Môle', `${long}, côté sud`], [`${long}, côté nord`, 'Port']]) {
    adresses.push(await antor.evaluate(async ([univers, liste]: [string, string[]]) => {
      const comptes = await (await fetch('/api/univers')).json();
      const u = ((comptes.univers ?? comptes) as { id: number; cle?: string }[]).find((x) => [String(x.id), x.cle].includes(univers))!;
      let parent: number | null = null;
      let cle = '';
      for (const titre of liste) {
        const r = await fetch(`/api/univers/${u.id}/fiches`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'lieu', titre, parent }) });
        if (!r.ok) throw new Error(`fiche : ${r.status} ${await r.text()}`);
        const lue = await r.json();
        const f = lue.fiche ?? lue;
        parent = f.id as number;
        cle = String(f.cle ?? f.id);
      }
      return `/univers/${univers}/fiche/${cle}`;
    }, [ref, titres] as [string, string[]]));
  }
  await antor.setViewportSize({ width: 390, height: 800 });
  const vus: { debord: number; largeur: number; entier: boolean }[] = [];
  for (const adresse of adresses) {
    await antor.goto(adresse);
    await attendre(antor);
    await antor.locator('.haute-doc .ariane .maillon.dernier').waitFor();
    vus.push(await antor.evaluate(() => {
      const t = document.querySelector('.haute-doc .ariane .maillon.dernier .tronque')!;
      return { debord: document.documentElement.scrollWidth - window.innerWidth, largeur: t.getBoundingClientRect().width, entier: t.scrollWidth <= t.clientWidth };
    }));
  }
  assert.deepEqual(vus.map((v) => v.debord), [0, 0, 0]);
  // Un titre coupé reste lisible, jamais réduit à rien pour faire tenir la barre.
  assert.ok(vus[0]!.largeur >= 150 && vus[1]!.largeur >= 150, `titre long réduit : ${JSON.stringify(vus)}`);
  assert.ok(vus[2]!.entier, `titre court coupé : ${JSON.stringify(vus[2])}`);
});

// Réouverture de la vérification : l'univers et l'outil restent lisibles, les ancêtres du fil cèdent d'abord, puis le titre courant.
// Panne visée : un plancher du fil plus large que son contenu, ou un ancêtre qui garde sa largeur, et c'est un nom ou le titre qui cède.
// Le maillon de type (`.milieu`) n'est pas compté : court, il est à son plancher de 44 px.
test('barre haute au doigt, de 760 à 1440 px : univers et outil entiers, le titre courant ne cède qu’après les ancêtres', opts, async () => {
  const cas = [
    ['sans ancêtre', await ranger(['Bran Corvalis'])],
    ['un ancêtre', await ranger(['Les Sphères', 'Bran Corvalis'])],
    ['deux ancêtres', await ranger(['Les Sphères', 'Port-Sel', 'Bran Corvalis'])],
    ['trois ancêtres', await ranger(['Les Sphères', 'Port-Sel', 'Les Docks', 'Bran Corvalis'])],
  ] as const;
  const fautes: string[] = [];
  // Les deux côtés de chaque seuil de repli ou de resserrement, et les largeurs d'iPad.
  for (const [w, h] of [[760, 1024], [768, 1024], [834, 1112], [899, 800], [900, 800], [1024, 768], [1100, 800], [1199, 800], [1200, 800], [1239, 800], [1240, 800], [1280, 800], [1365, 900], [1366, 900], [1440, 900]] as const) {
    const { ctx, page } = await auDoigt(w, h);
    for (const [nom, adresse] of cas) {
      await page.goto(adresse);
      await attendre(page);
      await page.locator('#assistant-bouton button').waitFor();
      await page.locator('.haute-doc .nom-outil').waitFor();
      await page.locator('.haute-doc .ariane .maillon.dernier').waitFor();
      const vu = await page.evaluate(() => {
        const coupe = (e: Element) => e.scrollWidth > e.clientWidth;
        const q = (s: string) => document.querySelector(`.haute-doc ${s}`)!;
        return {
          univers: coupe(q('.bouton-univers .nom')),
          outil: coupe(q('.nom-outil .tronque')),
          titre: coupe(q('.ariane .maillon.dernier .tronque')),
          ancetresEntiers: Array.from(document.querySelectorAll('.haute-doc .ariane .maillon:not(.dernier):not(.plie):not(.milieu) .tronque'))
            .filter((e) => {
              const m = e.closest('.maillon')!;
              // Un ancêtre court, déjà à son plancher, n'a plus rien à céder : le titre peut alors être coupé.
              return e.clientWidth > 0 && !coupe(e) && m.getBoundingClientRect().width > (parseFloat(getComputedStyle(m).minWidth) || 0) + 1;
            })
            .map((e) => e.textContent),
        };
      });
      const ou = `${w} px, ${nom}`;
      // Rien ne se dessine sous un bouton, et chaque cible de la barre garde ses 44 px.
      await exiger44(page, '.entete-documents', ou, ['Rechercher', 'Mode MJ']).catch((e: Error) => fautes.push(e.message));
      if (vu.univers) fautes.push(`${ou} : nom de l’univers coupé`);
      if (vu.outil) fautes.push(`${ou} : nom de l’outil coupé`);
      if (vu.titre && vu.ancetresEntiers.length) fautes.push(`${ou} : titre courant coupé, ancêtres entiers : ${vu.ancetresEntiers.join(', ')}`);
    }
    await ctx.close();
  }
  assert.deepEqual(fautes, []);
});
