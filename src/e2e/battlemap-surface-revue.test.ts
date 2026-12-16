// ecrans: cartes
// Review of kanevas-navigation-univers-surfaces-battlemap (E-28 and E-29 in the surface frame), written from the exit criterion.
// What is not display (a right, a refusal, a row) is proved through its door first; the screen only shows what the user sees.
//
// TEST PLAN
//   porte      : the GM reads and writes the map (E-28's door); the player is refused its writes (403/404) and reads the table
//   plein      : E-28 at 1280 px fills the window, the pill says « Cartes » and the title, « Rechercher » opens E-44 above the map,
//                « Préparer | Jouer » sits top right, the assistant is the last command
//   grille     : on E-28 and E-29, every element under a grid of points of the window belongs to the frame's layers
//   bascule    : « Jouer » opens E-29 on the view E-28 had (same zoom, view carried in the navigation state); the back button leaves the map
//   busy       : an E-28 write held by the door keeps the control aria-busy until it is sent
//   porte coupée: the door unreachable, « Jouer » stays on E-28, control not busy, « Enregistrement impossible, nouvelle tentative… » under the pill
//   joueuse    : Léa on E-29 has no mode control, no « Préparer », « Panneau », « Pions », « Calques »; E-28 reads « Page introuvable. »
//   Mode Joueur: Antor has no « Préparer » on E-29; on E-28 he reads « Page introuvable. » and « Mode MJ » reopens the editor
//   390 px     : the commands are a « Commandes » menu holding the control; the « Pions · Calques » panel rises from the bottom
//   760 / 1280 : with an 80-character universe and an 80-character title the pill and .commandes boxes do not cross (E-28, E-29)
//   Tab        : from the top: the pill, the commands, the panels, then the surface
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { attendre, connecte, launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.js';

describe('E-28 / E-29 : la battle map en cadre surface', { skip: skipBrowser }, () => {
  let srv: Server;
  let browser: Any;
  let antor: Any;
  let lea: Any;
  let uid = 0;
  let api = '';

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', KANEVAS_SANS_SEMIS_BATTLEMAP: '1' });
    browser = await launch();
    antor = (await connecte(browser, srv.base, 'Antor')).page;
    lea = (await connecte(browser, srv.base, 'Léa')).page;
    const u = ((await (await antor.request.get('/api/univers')).json()) as Any[]).find((x) => x.nom === "Éneria d'essai");
    uid = u.id;
    const sid = u.systemeId ?? u.systeme_id ?? u.systeme?.id;
    for (const outil of ['assets', 'cartes']) {
      for (const [c, d] of [['activation', { active: true }], ['visibilite', { mj: true, joueur: true }]] as const) {
        const r = await antor.request.put(`/api/systemes/${sid}/outils/battlemap/${outil}/${c}`, { data: d });
        assert.ok(r.status() < 300, `${outil} ${c}: ${r.status()}`);
      }
    }
    api = `/api/univers/${uid}/outils/battlemap`;
  }, { timeout: 120000 });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  const nouvelle = async (titre: string): Promise<number> => {
    const r = await antor.request.post(`${api}/cartes`, { data: { titre, largeur: 30, hauteur: 20 } });
    assert.equal(r.status(), 201);
    const id = ((await r.json()) as Any).id;
    assert.equal((await antor.request.patch(`${api}/cartes/${id}`, { data: { version: 1, visible: true } })).status(), 200);
    return id;
  };
  const editeur = async (page: Any, cid: number) => {
    await page.goto(`/univers/${uid}/outils/battlemap/cartes/${cid}`);
    await page.getByLabel('Carte', { exact: true }).waitFor();
    await attendre(page);
  };
  const jeu = async (page: Any, cid: number) => {
    await page.goto(`/univers/${uid}/outils/battlemap/cartes/${cid}/jeu`);
    await attendre(page);
  };
  // One queued write: a new object layer.
  const ajouterCalque = async (page: Any) => {
    await page.getByRole('tab', { name: 'Calques' }).click();
    await page.getByRole('button', { name: 'Nouveau calque' }).click();
    await page.getByRole('menuitem', { name: 'Calque d’objets' }).click();
  };
  const boite = (page: Any, sel: string) => page.locator(sel).first().evaluate((e: HTMLElement) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right }; });
  const zoom = async (page: Any) => Number(((await page.locator('.canevas-zoom-valeur').first().innerText()) as string).replace(/\D/g, ''));
  const modes = (page: Any) => page.getByRole('radiogroup', { name: 'Mode de l’outil' });
  // A point-by-point check: every element under the grid belongs to a layer of the frame (or is an ancestor of the frame).
  const grille = (page: Any) => page.evaluate(() => {
    const couches = '.pastille-cadre, .commandes, .panneaux-surface, .bandeaux-surface, .surface, #pied-cadre, [class*="bouchon"]';
    const cadre = document.querySelector('.cadre-surface')!;
    const hors: string[] = [];
    for (let i = 0; i < 12; i++) {
      for (let j = 0; j < 8; j++) {
        const x = Math.round(((i + 0.5) / 12) * innerWidth), y = Math.round(((j + 0.5) / 8) * innerHeight);
        for (const e of document.elementsFromPoint(x, y)) {
          if (e === cadre || e.contains(cadre) || e.closest(couches) || e.closest('[role="dialog"], [role="alertdialog"]')) continue;
          hors.push(`${x},${y} ${e.tagName}.${(e as HTMLElement).className}`);
        }
      }
    }
    return hors;
  });

  it('porte : le MJ écrit la carte, la joueuse n’écrit pas et lit la table', async () => {
    const cid = await nouvelle('Porte');
    const lue = (await (await antor.request.get(`${api}/cartes/${cid}`)).json()) as Any;
    const w = await antor.request.patch(`${api}/cartes/${cid}`, { data: { version: lue.version, titre: 'Porte 2' } });
    assert.equal(w.status(), 200);
    const l = await lea.request.patch(`${api}/cartes/${cid}`, { data: { version: lue.version + 1, titre: 'Pirate' } });
    assert.ok([403, 404].includes(l.status()), `écriture joueuse : ${l.status()}`);
    assert.equal(((await (await antor.request.get(`${api}/cartes/${cid}`)).json()) as Any).titre, 'Porte 2');
  });

  it('1280 px : plein écran, pastille « Cartes » et titre, recherche au-dessus, « Préparer | Jouer » en haut à droite, assistant en dernier', async () => {
    const cid = await nouvelle('Ma battle map');
    await antor.setViewportSize({ width: 1280, height: 800 });
    await editeur(antor, cid);
    const c = await boite(antor, '.cadre-surface');
    assert.deepEqual([c.x, c.w, c.h], [0, 1280, 800]);
    const pastille = ((await antor.locator('.pastille-cadre').innerText()) as string).replace(/\s+/g, ' ');
    assert.match(pastille, /Cartes/);
    assert.match(pastille, /Ma battle map/);
    assert.equal(await antor.locator('main.principal').count(), 0);
    const m = modes(antor);
    await m.waitFor();
    for (const n of ['Préparer', 'Jouer']) assert.equal(await m.getByRole('radio', { name: n }).count(), 1, n);
    assert.equal(await m.getByRole('radio', { name: 'Préparer' }).isChecked(), true);
    assert.equal(await antor.getByRole('button', { name: 'Jouer' }).count(), 0, 'le bouton « Jouer » a disparu');
    const b = await boite(antor, '.commandes');
    assert.ok(b.r >= 1280 - 24 && b.y < 100, `commandes en haut à droite : ${JSON.stringify(b)}`);
    assert.equal(await antor.locator('.commandes').evaluate((e: HTMLElement) => e.lastElementChild!.id), 'assistant-bouton');
    await antor.getByRole('button', { name: 'Rechercher' }).click();
    const d = antor.getByRole('dialog', { name: 'Ouvrir…' });
    await d.waitFor();
    assert.equal(await antor.evaluate(() => {
      const r = document.querySelector('[role="dialog"][aria-label="Ouvrir…"]')!.getBoundingClientRect();
      return !!document.elementFromPoint(r.x + r.width / 2, r.y + 20)?.closest('[role="dialog"]');
    }), true);
    await antor.keyboard.press('Escape');
    await d.waitFor({ state: 'hidden' });
  });

  it('grille : sur E-28 et E-29, chaque élément touché appartient aux couches du cadre', async () => {
    const cid = await nouvelle('Grille');
    for (const l of [1280, 834, 390]) {
      await antor.setViewportSize({ width: l, height: 800 });
      await editeur(antor, cid);
      assert.deepEqual(await grille(antor), [], `E-28 à ${l} px`);
      if (process.env['CAPTURES_DIR']) await antor.screenshot({ path: `${process.env['CAPTURES_DIR']}/e28-${l}.png` });
      await jeu(antor, cid);
      await antor.locator('.canevas-zoom').waitFor();
      assert.deepEqual(await grille(antor), [], `E-29 à ${l} px`);
      if (process.env['CAPTURES_DIR']) await antor.screenshot({ path: `${process.env['CAPTURES_DIR']}/e29-${l}.png` });
    }
    await antor.setViewportSize({ width: 1280, height: 800 });
  });

  it('bascule : « Jouer » garde le zoom d’E-28 sur E-29 ; le retour arrière quitte la battle map sans revenir à « Préparer »', async () => {
    const cid = await nouvelle('Bascule');
    await antor.setViewportSize({ width: 1280, height: 800 });
    await antor.goto(`/univers/${uid}/cartes`);
    await attendre(antor);
    await editeur(antor, cid);
    for (let i = 0; i < 3; i++) await antor.getByRole('button', { name: 'Zoom avant' }).click();
    const avant = await zoom(antor);
    await modes(antor).getByRole('radio', { name: 'Jouer' }).click();
    await antor.waitForURL(new RegExp(`/cartes/${cid}/jeu$`));
    await antor.getByRole('tab', { name: 'Pions' }).waitFor();
    const apres = await zoom(antor);
    assert.ok(Math.abs(apres - avant) <= 1, `zoom d’E-28 ${avant} %, d’E-29 ${apres} %`);
    assert.equal(await modes(antor).getByRole('radio', { name: 'Jouer' }).isChecked(), true);
    await antor.goBack();
    await antor.waitForURL(/\/univers\/[^/]+\/cartes$/);
    assert.equal(await antor.getByLabel('Carte', { exact: true }).count(), 0);
  });

  it('busy : une écriture retenue par la porte garde le contrôle aria-busy jusqu’à son envoi', async () => {
    const cid = await nouvelle('Retenue');
    await editeur(antor, cid);
    const calques = ((await (await antor.request.get(`${api}/cartes/${cid}`)).json()) as Any).document.calques.length;
    let liberer: () => void = () => undefined;
    const tenue = new Promise<void>((ok) => { liberer = ok; });
    let vue = false;
    await antor.route(`**${api}/cartes/${cid}/commandes`, async (r: Any) => { vue = true; await tenue; await r.continue(); });
    await ajouterCalque(antor);
    for (let i = 0; i < 100 && !vue; i++) await antor.waitForTimeout(50);
    assert.equal(vue, true, 'une écriture est partie');
    await modes(antor).getByRole('radio', { name: 'Jouer' }).click();
    await antor.waitForFunction(() => document.querySelector('[role="radiogroup"][aria-label="Mode de l’outil"]')?.getAttribute('aria-busy') === 'true');
    assert.match(antor.url(), /cartes\/\d+$/);
    liberer();
    await antor.waitForURL(new RegExp(`/cartes/${cid}/jeu$`));
    await antor.unroute(`**${api}/cartes/${cid}/commandes`);
    assert.equal(((await (await antor.request.get(`${api}/cartes/${cid}`)).json()) as Any).document.calques.length, calques + 1, 'le calque est enregistré');
  });

  it('porte coupée : « Jouer » reste sur E-28, contrôle non occupé, bandeau « Enregistrement impossible, nouvelle tentative… » sous la pastille', async () => {
    const cid = await nouvelle('Coupée');
    await editeur(antor, cid);
    await antor.route(`**${api}/cartes/${cid}/commandes`, (r: Any) => r.abort());
    await ajouterCalque(antor);
    const bandeau = antor.locator('.bandeaux-surface').getByText('Enregistrement impossible, nouvelle tentative…');
    await bandeau.waitFor({ timeout: 20000 });
    await modes(antor).getByRole('radio', { name: 'Jouer' }).click();
    await antor.waitForFunction(() => document.querySelector('[role="radiogroup"][aria-label="Mode de l’outil"]')?.getAttribute('aria-busy') !== 'true', null, { timeout: 30000 });
    assert.match(antor.url(), new RegExp(`/cartes/${cid}$`));
    assert.equal(await modes(antor).getAttribute('aria-busy'), null);
    assert.equal(await modes(antor).getByRole('radio', { name: 'Préparer' }).isChecked(), true);
    await bandeau.waitFor();
    const p = await boite(antor, '.pastille-cadre');
    const q = await boite(antor, '.bandeaux-surface .bandeau, .bandeaux-surface [role]');
    assert.ok(q.y >= p.b - 1, `bandeau (${q.y}) sous la pastille (${p.b})`);
    await antor.unroute(`**${api}/cartes/${cid}/commandes`);
  });

  it('joueuse : sur E-29, ni contrôle de modes, ni « Préparer », « Panneau », « Pions », « Calques » ; E-28 lui reste refusée', async () => {
    const cid = await nouvelle('Pour Léa');
    await jeu(antor, cid); // creates the table
    await jeu(lea, cid);
    await lea.getByLabel('Carte', { exact: true }).or(lea.locator('.cadre-surface')).first().waitFor();
    assert.equal(await modes(lea).count(), 0);
    for (const n of ['Préparer', 'Panneau', 'Pions', 'Calques']) {
      assert.equal(await lea.getByRole('button', { name: n, exact: true }).count() + await lea.getByRole('radio', { name: n, exact: true }).count() + await lea.getByRole('tab', { name: n, exact: true }).count(), 0, n);
    }
    await lea.goto(`/univers/${uid}/outils/battlemap/cartes/${cid}`);
    await lea.getByText('Page introuvable.').waitFor();
    assert.equal(await lea.getByLabel('Carte', { exact: true }).count(), 0);
  });

  it('Mode Joueur : Antor n’a pas « Préparer » sur E-29 ; sur E-28 « Page introuvable. », « Mode MJ » rouvre l’éditeur', async () => {
    const cid = await nouvelle('Mode joueur');
    await jeu(antor, cid);
    await antor.getByRole('radio', { name: 'Mode Joueur' }).check();
    await antor.getByRole('radio', { name: 'Mode MJ' }).waitFor();
    assert.equal(await antor.getByRole('radio', { name: 'Préparer' }).count(), 0);
    await antor.getByRole('radio', { name: 'Mode MJ' }).check();
    await editeur(antor, cid);
    await antor.getByRole('radio', { name: 'Mode Joueur' }).check();
    await antor.getByText('Page introuvable.').waitFor();
    assert.equal(await antor.getByLabel('Carte', { exact: true }).count(), 0);
    await antor.getByRole('radio', { name: 'Mode MJ' }).check();
    await antor.getByLabel('Carte', { exact: true }).waitFor();
    assert.equal(await modes(antor).getByRole('radio', { name: 'Préparer' }).isChecked(), true);
  });

  it('390 px : « Commandes » porte le contrôle, le panneau « Pions · Calques » monte du bas', async () => {
    const cid = await nouvelle('Téléphone');
    await antor.setViewportSize({ width: 390, height: 844 });
    await editeur(antor, cid);
    assert.equal(await antor.locator('.commandes').getByRole('radiogroup').count(), 0, 'le contrôle n’est plus dans la rangée');
    await antor.locator('.commandes').getByRole('button', { name: 'Commandes' }).click();
    await modes(antor).waitFor();
    await modes(antor).getByRole('radio', { name: 'Jouer' }).waitFor();
    await antor.keyboard.press('Escape');
    await antor.setViewportSize({ width: 390, height: 844 });
    await jeu(antor, cid);
    await antor.locator('.commandes').getByRole('button', { name: 'Commandes' }).click();
    await modes(antor).waitFor();
    await antor.keyboard.press('Escape');
    if (!(await antor.getByRole('tab', { name: 'Pions' }).isVisible())) { await antor.locator('.commandes').getByRole('button', { name: 'Commandes' }).click(); await antor.getByRole('menuitem', { name: 'Panneau' }).click(); }
    await antor.getByRole('tab', { name: 'Pions' }).waitFor();
    const f = await boite(antor, '.panneau-surface.droite, .panneau-surface.haut, .panneau-surface.bas');
    assert.ok(f.y > 844 * 0.4 && Math.round(f.b) <= 844 + 1, `le panneau est une feuille du bas : ${JSON.stringify(f)}`);
    assert.equal(await antor.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await antor.setViewportSize({ width: 1280, height: 800 });
  });

  it('760 et 1280 px, univers de 80 caractères et titre de 80 caractères : la pastille et .commandes ne se coupent pas (E-28, E-29)', async () => {
    const titre = 'T'.repeat(40) + ' ' + 'u'.repeat(39);
    assert.equal(titre.length, 80);
    const cid = await nouvelle(titre);
    const nom = 'U'.repeat(40) + ' ' + 'v'.repeat(39);
    assert.equal(nom.length, 80);
    const avant = await (await antor.request.get(`/api/univers/${uid}`)).json();
    const m = await antor.request.patch(`/api/univers/${uid}`, { data: { nom, description: avant.description ?? '' } });
    assert.ok(m.ok(), `renommage : ${m.status()}`);
    try {
      for (const l of [760, 1280]) {
        await antor.setViewportSize({ width: l, height: 800 });
        for (const [ecran, ouvrir] of [['E-28', editeur], ['E-29', jeu]] as const) {
          await ouvrir(antor, cid);
          await antor.locator('.pastille-cadre').waitFor();
          const a = await boite(antor, '.pastille-cadre');
          const b = await boite(antor, '.commandes');
          assert.ok(a.r <= b.x, `${ecran} à ${l} px : la pastille (${a.x}→${a.r}) ne coupe pas les commandes (${b.x}→${b.r})`);
          assert.ok(b.r <= l, `${ecran} à ${l} px : les commandes restent dans l’écran`);
        }
      }
    } finally {
      await antor.request.patch(`/api/univers/${uid}`, { data: { nom: avant.nom, description: avant.description ?? '' } });
      await antor.setViewportSize({ width: 1280, height: 800 });
    }
  });

  it('Tab : depuis le haut, la pastille, les commandes, les panneaux puis la surface', async () => {
    const cid = await nouvelle('Clavier');
    await jeu(antor, cid);
    await antor.getByRole('tab', { name: 'Pions' }).waitFor();
    await antor.locator('body').click({ position: { x: 1, y: 1 } }).catch(() => undefined);
    await antor.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const couches = ['pastille-cadre', 'commandes', 'panneaux-surface', 'surface'];
    const vues: string[] = [];
    for (let i = 0; i < 60; i++) {
      await antor.keyboard.press('Tab');
      const c = await antor.evaluate((cs: string[]) => {
        const e = document.activeElement as HTMLElement | null;
        if (!e) return null;
        for (const k of cs) if (e.closest(`.${k}, #${k}`)) return k;
        return null;
      }, couches);
      if (c && vues[vues.length - 1] !== c) vues.push(c);
      if (c === 'surface') break;
    }
    assert.deepEqual(vues, couches);
  });
});
