// ecrans: outil, fiche
// temoin: outil
// sujet: cadre
// Revue de kanevas-navigation-univers-surfaces-vaisseaux : une conception (`?fiche=`) s'ouvre en cadre surface, la liste reste un
// document (E-22, B-162, AD-surfaces-1). Navigateur piloté (serveur bouchon + semis, Chromium) ; chaque geste attend ce que
// l'utilisateur voit. L'effet d'« Enregistrer » se prouve par sa porte (GET …/conceptions/:fid), pas par l'écran.
//
// PLAN
//   cadre    : liste = main.principal, sans .cadre-surface ; conception = .cadre-surface, ni main.principal ni barre documents ;
//              pastille « Concepteur de vaisseaux » + nom ; « Conceptions » ramène à la liste (documents), la liste rouvre en surface
//   panneau  : « Résultats » à droite (320 px), « Enregistrer » y enregistre : la porte relit la quantité ; Annuler défait
//   390 px   : « Résultats » est une feuille du bas, ouverte, que la commande « Résultats » ferme et rouvre ; pas de débordement
//   lecteur  : Mode Joueur de la liste → la conception reste en lecture (ni Enregistrer ni Annuler)
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

mkdirSync('/tmp/shots', { recursive: true });
const SHOTS = '/tmp/shots/vaisseaux-surface';

let srv: Server;
let browser: Any;
const ctxs: Any[] = [];
before(async () => { if (!skipBrowser) browser = await launch(); });
after(async () => { for (const c of ctxs) await c.close().catch(() => {}); await browser?.close(); srv?.stop(); });

async function monde() {
  srv?.stop();
  srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
  const cookies: Record<string, string> = {};
  const api = async (compte: string, methode: string, chemin: string) => {
    if (!cookies[compte]) {
      const r = await fetch(`${srv.base}/connexion-bouchon`, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `compte=${compte}` });
      cookies[compte] = (r.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
    }
    const r = await fetch(srv.base + chemin, { method: methode, headers: { cookie: cookies[compte] } });
    const t = await r.text();
    let json: Any = null;
    try { json = JSON.parse(t); } catch { /* not json */ }
    return { status: r.status, json };
  };
  const E = ((await api('antor', 'GET', '/api/univers')).json as Any[]).find((u) => u.nom === "Éneria d'essai").id as number;
  const B = `/api/univers/${E}/outils/swn/vaisseaux`;
  const liste = (await api('antor', 'GET', `${B}/conceptions`)).json;
  const orak = liste.conceptions.find((c: Any) => c.titre === "Vent d'Orak").ficheId as number;
  return { E, B, api, orak };
}

async function ouvrir(m: Awaited<ReturnType<typeof monde>>, compte: string, chemin: string, largeur = 1280, theme?: 'light' | 'dark') {
  const { ctx, page } = await connecte(browser, srv.base, compte);
  ctxs.push(ctx);
  await page.setViewportSize({ width: largeur, height: 900 });
  if (theme) await page.emulateMedia({ colorScheme: theme });
  await page.goto(`/univers/${m.E}/outils/swn/vaisseaux${chemin}`);
  return page;
}
/** What the door says of the stored design: its version and its stored result (a change of quantity moves both). */
const etat = (conception: Any): string => JSON.stringify([conception.version, conception.resultat]);

describe('E-22 en cadre surface : une conception est une surface, la liste un document', { skip: skipBrowser, timeout: 300000 }, () => {
  it('liste en documents, conception en surface, pastille, retour par « Conceptions »', async () => {
    const m = await monde();
    const page = await ouvrir(m, 'antor', '');
    await page.getByRole('link', { name: "Vent d'Orak" }).waitFor();
    assert.equal(await page.locator('main.principal').count(), 1, 'la liste est un document');
    assert.equal(await page.locator('.cadre-surface').count(), 0, 'la liste n’est pas une surface');
    await page.getByRole('link', { name: "Vent d'Orak" }).click();
    await page.locator('.cadre-surface').waitFor();
    await page.getByRole('heading', { name: "Vent d'Orak" }).waitFor();
    await page.locator('main.principal').waitFor({ state: 'detached' });
    assert.equal(await page.locator('main.principal').count(), 0);
    await page.locator('.entete-documents, .barre-haute').first().waitFor({ state: 'detached' });
    assert.equal(await page.locator('.entete-documents, .barre-haute').count(), 0, 'pas de barre documents');
    // The title comes from an effect set after the <h1>: wait for it, never read it once.
    await page.locator('.pastille-cadre').filter({ hasText: 'Concepteur de vaisseaux' }).filter({ hasText: "Vent d'Orak" }).waitFor();
    const pastille = ((await page.locator('.pastille-cadre').innerText()) as string).replace(/\s+/g, ' ');
    assert.match(pastille, /Concepteur de vaisseaux/);
    assert.match(pastille, /Vent d'Orak/);
    await page.getByRole('button', { name: 'Ouvrir la fiche' }).waitFor();
    await page.getByRole('button', { name: 'Copier le lien' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Ouvrir la fiche' }).count(), 1);
    assert.equal(await page.getByRole('button', { name: 'Copier le lien' }).count(), 1);
    assert.equal(await page.getByRole('button', { name: /Préparer|Jouer|À bord/ }).count(), 0, 'aucun contrôle de modes de l’outil');
    await page.screenshot({ path: `${SHOTS}-1280.png` });
    await page.getByRole('button', { name: 'Conceptions' }).click();
    await page.getByRole('link', { name: "Vent d'Orak" }).waitFor();
    await page.locator('main.principal').waitFor();
    await page.locator('.cadre-surface').waitFor({ state: 'detached' });
    await page.waitForURL((u: URL) => u.search === '');
    assert.equal(await page.locator('main.principal').count(), 1, 'retour en cadre documents');
    assert.equal(await page.locator('.cadre-surface').count(), 0);
    assert.equal(new URL(page.url()).search, '', 'l’adresse de la liste');
    await page.goBack();
    await page.locator('.cadre-surface').waitFor();
    await page.locator('main.principal').waitFor({ state: 'detached' });
    assert.equal(await page.locator('main.principal').count(), 0, 'Retour du navigateur : la conception rouvre en surface');
  });

  it('panneau « Résultats » à droite (320 px) : Enregistrer y enregistre, vérifié par la porte ; Annuler défait', async () => {
    const m = await monde();
    const lire = async () => (await m.api('antor', 'GET', `${m.B}/conceptions/${m.orak}`)).json;
    const avant = etat(await lire());
    const page = await ouvrir(m, 'antor', `?fiche=${m.orak}`);
    const panneau = page.getByRole('complementary', { name: 'Résultats' });
    await panneau.waitFor();
    const b = await panneau.boundingBox();
    const c = await page.locator('.vx').boundingBox();
    assert.ok(Math.abs(b.width - 320) <= 2, `largeur du panneau : ${b.width}`);
    assert.ok(b.x > 640 && b.x + b.width <= 1281, 'panneau à droite');
    assert.ok(c.x + c.width <= b.x + 1 && c.width <= 721, `colonne de l’atelier ≤ 720 px, à gauche du panneau : ${JSON.stringify([c, b])}`);
    await page.getByText('Résultats enregistrés').waitFor();
    const enr = panneau.getByRole('button', { name: 'Enregistrer', exact: true });
    assert.equal(await enr.count(), 1, 'Enregistrer est dans le panneau');
    await page.getByRole('button', { name: 'Ajouter : Armes' }).click();
    await page.getByRole('group', { name: /arme/i }).getByRole('button', { name: /Laser/ }).click();
    await page.getByText('Résultats', { exact: true }).first().waitFor();
    await page.waitForFunction(() => !document.querySelector('[aria-label="Résultats"] .vx-calcul'));
    await page.waitForFunction(() => !(document.querySelector('[aria-label="Résultats"] button.principal') as Any)?.disabled);
    assert.equal(etat(await lire()), avant, 'rien d’écrit avant le geste');
    await enr.click();
    await page.getByText('Conception enregistrée.').waitFor();
    const apres = etat(await lire());
    assert.notEqual(apres, avant, 'la porte relit la conception enregistrée par le panneau');
    // Annuler, de nouveau dans le panneau : un brouillon abandonné n'écrit rien
    await page.getByRole('button', { name: 'Augmenter la quantité : Laser' }).click();
    await panneau.getByRole('button', { name: 'Annuler', exact: true }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: /Annuler|Oui|Abandonner|Confirmer/ }).first().click({ timeout: 3000 }).catch(() => {});
    assert.equal(etat(await lire()), apres, 'Annuler n’écrit rien');
  });

  it('390 px : « Résultats » monte du bas, ouvert, et la commande « Résultats » le ferme et le rouvre', async () => {
    const m = await monde();
    const page = await ouvrir(m, 'antor', `?fiche=${m.orak}`, 390);
    const panneau = page.getByRole('complementary', { name: 'Résultats' });
    await panneau.waitFor();
    const vue = await page.evaluate(() => window.innerHeight);
    const b = await panneau.boundingBox();
    assert.ok(b.y > vue * 0.4 && b.y + b.height <= vue + 1, `feuille du bas : ${JSON.stringify(b)}`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de débordement horizontal');
    await page.screenshot({ path: `${SHOTS}-390.png` });
    const commande = async () => {
      const direct = page.getByRole('button', { name: 'Résultats', exact: true });
      if (await direct.count()) { await direct.first().click(); return; }
      await page.getByRole('button', { name: 'Commandes' }).click();
      await page.getByRole('menuitem', { name: 'Résultats' }).click();
    };
    await commande();
    await panneau.waitFor({ state: 'detached' });
    await commande();
    await panneau.waitFor();
  });

  it('sous 840 px les commandes de la conception sont des lignes de « Commandes » ; à 840 px elles sont en rangée', async () => {
    const m = await monde();
    const noms = ['Conceptions', 'Ouvrir la fiche', 'Copier le lien'];
    for (const [largeur, repliees] of [[834, true], [840, false]] as const) {
      const page = await ouvrir(m, 'antor', `?fiche=${m.orak}`, largeur);
      await page.getByRole('complementary', { name: 'Résultats' }).waitFor();
      const commandes = page.locator('.commandes');
      if (repliees) {
        for (const n of noms) assert.equal(await commandes.getByRole('button', { name: n, exact: true }).count(), 0, `${n} hors rangée à ${largeur}`);
        await commandes.getByRole('button', { name: 'Commandes' }).click();
        for (const n of noms) assert.equal(await page.getByRole('menuitem', { name: n }).count(), 1, `${n} ligne du menu à ${largeur}`);
        await page.screenshot({ path: `${SHOTS}-${largeur}.png` });
        await page.getByRole('menuitem', { name: 'Conceptions' }).click();
        await page.getByRole('link', { name: "Vent d'Orak" }).waitFor();
        assert.equal(await page.locator('main.principal').count(), 1, 'Conceptions du menu : retour au document');
      } else {
        for (const n of noms) assert.equal(await commandes.getByRole('button', { name: n, exact: true }).count(), 1, `${n} en rangée à ${largeur}`);
        assert.equal(await commandes.getByRole('button', { name: 'Commandes' }).count(), 0, 'pas de menu Commandes');
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `pas de débordement à ${largeur}`);
    }
  });

  it('Mode Joueur choisi dans la liste : la conception s’ouvre en lecture seule', async () => {
    const m = await monde();
    const page = await ouvrir(m, 'antor', '');
    await page.getByRole('radio', { name: 'Mode Joueur' }).check();
    await page.getByRole('link', { name: 'Étoile du soir' }).click();
    await page.locator('.cadre-surface').waitFor();
    await page.getByRole('heading', { name: 'Étoile du soir' }).waitFor();
    await page.getByText('Lecture seule.').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Enregistrer' }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Annuler' }).count(), 0);
  });

  for (const theme of ['light', 'dark'] as const) {
    it(`captures ${theme} à 1280 et 390 px`, async () => {
      const m = await monde();
      for (const w of [1280, 390]) {
        const page = await ouvrir(m, 'antor', `?fiche=${m.orak}`, w, theme);
        await page.getByRole('complementary', { name: 'Résultats' }).waitFor();
        await page.screenshot({ path: `${SHOTS}-${theme}-${w}.png` });
      }
    });
  }
});
