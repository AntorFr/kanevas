// ecrans: outil, historique, acces-api, seance-accueil, seance-jeu, seance-affichage
// E-45 géré : le menu du MJ, le menu « ⋯ », la suppression confirmée et son trou dans E-24. Les effets (droits, 403, 404,
// versions, lignes de l'historique) sont prouvés à leur porte par les routes de la fonctionnalité ; ici, ce que la personne voit.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { crc32, deflateSync } from 'node:zlib';
import { attendreVisible, connecte, launch, skipBrowser, startServer, texte, type Any, type Server } from './harnais.test.ts';

describe('E-45 géré : menu du MJ, identité, suppression', { skip: skipBrowser, timeout: 400000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let marta = 0;
  let orlan = 0;
  const base = () => `/univers/${univers}/outils/swn/personnages`;
  const API = () => `/api/univers/${univers}/outils/swn/personnages`;
  const ouvre = async (compte: string) => {
    const c = await connecte(browser, srv.base, compte);
    await c.page.setViewportSize({ width: 834, height: 1100 });
    return c;
  };

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: join(mkdtempSync(join(tmpdir(), 'kanevas-pers-gerer-')), 'k.db') });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const l = (await (await a.page.request.get(API())).json()) as Any;
    marta = l.personnages.find((p: Any) => p.nom === 'Marta Venn').id;
    orlan = l.personnages.find((p: Any) => p.nom === 'Orlan Pike').id;
    await a.ctx.close();
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Léa sur Marta : pas de « Menu du MJ », « ⋯ » offre l\'identité et la suppression', async () => {
    const { page, ctx } = await ouvre('Léa');
    await page.goto(`${base()}/${marta}`);
    await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Menu du MJ' }).count(), 0);
    await page.getByRole('button', { name: 'Plus d’actions' }).click();
    await page.getByRole('menuitem', { name: /Modifier l’identité/ }).waitFor();
    await page.getByRole('menuitem', { name: /Supprimer le personnage/ }).waitFor();
    await ctx.close();
  });

  it('Mira donne 3 XP à Marta : le résultat se lit en direct, puis l\'en-tête suit', async () => {
    const { page, ctx } = await ouvre('Mira');
    await page.goto(`${base()}/${marta}`);
    await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
    await page.getByRole('button', { name: 'Menu du MJ' }).click();
    await page.getByRole('menuitem', { name: /Donner de l’XP/ }).click();
    const champ = page.getByLabel('Expérience');
    await champ.fill('-5');
    await page.getByText('L’expérience ne peut pas descendre sous 0.').waitFor();
    await champ.fill('3');
    await page.getByText('XP 1 → 4').waitFor();
    await page.getByRole('button', { name: 'Donner' }).click();
    await page.getByText(/4 \/ 2 XP/).first().waitFor();
    assert.equal(await page.getByRole('dialog').count(), 0);
    await ctx.close();
  });

  it('Mira réaffecte Orlan à Léa : la liste dit « Léa » ; « Modification libre » est un interrupteur du menu', async () => {
    const { page, ctx } = await ouvre('Mira');
    await page.goto(`${base()}/${orlan}`);
    await page.getByRole('heading', { name: 'Orlan Pike' }).waitFor();
    await page.getByRole('button', { name: 'Menu du MJ' }).click();
    const libre = page.getByRole('menuitemcheckbox', { name: /Modification libre/ });
    assert.equal(await libre.getAttribute('aria-checked'), 'false');
    // The maquette gives all four lines an icon: the switch entry shows its pencil like the others.
    assert.equal(await libre.locator('svg').count(), 1);
    assert.equal(await page.getByRole('menu', { name: 'Menu du MJ' }).locator('[role^="menuitem"] > svg').count(), 4);
    await libre.click();
    await page.getByRole('menuitemcheckbox', { name: /Modification libre/ }).and(page.locator('[aria-checked="true"]')).waitFor();
    await page.getByRole('menuitem', { name: /Qui joue ce personnage/ }).click();
    await page.getByRole('option', { name: /l[ée]a/i }).click();
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    await page.goto(base());
    const carte = page.getByRole('link', { name: /Orlan Pike/ });
    await carte.waitFor();
    assert.match(await carte.innerText(), /l[ée]a/i);
    await ctx.close();
  });

  it('Mira supprime Orlan après confirmation : la liste ne l\'a plus, E-24 le garde avec « supprimé »', async () => {
    const { page, ctx } = await ouvre('Mira');
    await page.goto(`${base()}/${orlan}`);
    await page.getByRole('heading', { name: 'Orlan Pike' }).waitFor();
    await page.getByRole('button', { name: 'Plus d’actions' }).click();
    await page.getByRole('menuitem', { name: /Supprimer le personnage/ }).click();
    await page.getByText(/Le MJ pourra relire son contenu pendant 30 jours/).waitFor();
    await page.getByRole('button', { name: 'Supprimer' }).click();
    await page.getByText('Orlan Pike supprimé.').waitFor();
    await page.getByRole('heading', { name: 'Personnages' }).waitFor();
    assert.equal(await page.getByRole('link', { name: /Orlan Pike/ }).count(), 0);
    await page.goto(`/univers/${univers}/historique`);
    await page.getByText('Personnage supprimé').first().waitFor();
    const corps = await texte(page);
    assert.match(corps, /Orlan Pike/);
    assert.match(corps, /supprimé/);
    await ctx.close();
  });
  it('Léa écrit ses notes dans l\'identité : à la réouverture elles y sont, le portrait garde les initiales', async () => {
    const { page, ctx } = await ouvre('Léa');
    await page.goto(`${base()}/${marta}`);
    await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
    await page.getByRole('button', { name: 'Plus d’actions' }).click();
    await page.getByRole('menuitem', { name: /Modifier l’identité/ }).click();
    await page.getByLabel('Notes').fill('Pilote prudente.');
    await page.getByText('Visible des joueurs').waitFor();
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    await page.getByRole('button', { name: 'Plus d’actions' }).click();
    await page.getByRole('menuitem', { name: /Modifier l’identité/ }).click();
    assert.equal(await page.getByLabel('Notes').inputValue(), 'Pilote prudente.');
    await ctx.close();
  });

  it('Mira relie Marta à la fiche « Marta Venn » : le titre en lien dans l\'en-tête et la valeur dans le menu', async () => {
    const { page, ctx } = await ouvre('Mira');
    await page.goto(`${base()}/${marta}`);
    await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
    await page.getByRole('button', { name: 'Menu du MJ' }).click();
    await page.getByRole('menuitem', { name: /Relier à une fiche de la base/ }).click();
    await page.getByRole('option', { name: /Marta Venn/ }).click();
    await page.getByRole('button', { name: 'Relier', exact: true }).click();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    const lien = page.getByRole('link', { name: /Fiche : Marta Venn/ });
    await lien.waitFor();
    await lien.click();
    await page.waitForURL(/\/univers\/\d+\/fiche\/\d+/);
    await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();

    // P-55, AD-import-portrait-2: the linked sheet is illustrated; Marta, who has no portrait, shows that illustration.
    const liste = (await (await page.request.get(`${srv.base}/api/univers/${univers}/fiches?type=personnage`)).json()) as Any;
    const fiche = liste.fiches.find((f: Any) => f.titre === 'Marta Venn').id;
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64');
    const pose = await page.request.put(`${srv.base}/api/univers/${univers}/fiches/${fiche}/illustration`,
      { multipart: { fichier: { name: 'illu.png', mimeType: 'image/png', buffer: png } } });
    assert.equal(pose.status(), 200, await pose.text());
    const illustration = `/api/univers/${univers}/fichiers/${((await pose.json()) as Any).illustration.id}`;

    await page.goto(`${base()}/${marta}`);
    await page.getByRole('heading', { name: 'Marta Venn' }).waitFor();
    await page.locator(`img[src^="${illustration}"]`).first().waitFor();
    await page.getByRole('button', { name: 'Plus d’actions' }).click();
    await page.getByRole('menuitem', { name: /Modifier l’identité/ }).click();
    const dialogue = page.getByRole('dialog');
    const note = dialogue.getByText('Illustration de la fiche de la base', { exact: true });
    const retirer = dialogue.getByRole('button', { name: 'Retirer le portrait' });
    const indication = dialogue.getByText('L’image ajoutée sera visible des joueurs', { exact: true });
    await note.waitFor();
    await indication.waitFor();
    await dialogue.locator(`img[src^="${illustration}"]`).waitFor();
    assert.equal(await retirer.count(), 0);

    // an added portrait replaces the illustration; « Retirer le portrait » shows it as a preview, without saving
    await dialogue.locator('input[type="file"]').setInputFiles({ name: 'moi.png', mimeType: 'image/png', buffer: png });
    await retirer.waitFor();
    await dialogue.getByText('Visible des joueurs', { exact: true }).waitFor();
    assert.equal(await note.count(), 0);
    assert.equal(await dialogue.locator(`img[src^="${illustration}"]`).count(), 0);
    await retirer.click();
    await note.waitFor();
    await indication.waitFor();
    await dialogue.locator(`img[src^="${illustration}"]`).waitFor();
    assert.equal(await retirer.count(), 0);
    await ctx.close();
  });
});

// ─── Feature-level tests of kanevas-personnage-import-portrait (B-186, B-import-portrait-1, P-55, P-56), written from the need:
// what one sees once a script has brought a character linked to an illustrated sheet (E-45, E-18, the session table). The
// effects are proved at their door by `src/routes/import-personnages-portrait-ensemble-besoin.test.ts`.

/** A real 64 × 64 picture of one colour: a header alone would not load, and the screen would show the initials. */
function image(r: number, g: number, b: number): Buffer {
  const bloc = (type: string, donnees: Buffer) => {
    const corps = Buffer.concat([Buffer.from(type), donnees]);
    const tete = Buffer.alloc(4); tete.writeUInt32BE(donnees.length);
    const somme = Buffer.alloc(4); somme.writeUInt32BE(crc32(corps) >>> 0);
    return Buffer.concat([tete, corps, somme]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(64, 0); ihdr.writeUInt32BE(64, 4); ihdr[8] = 8; ihdr[9] = 2;
  const ligne = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: 64 }, () => [r, g, b]).flat())]);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), bloc('IHDR', ihdr),
    bloc('IDAT', deflateSync(Buffer.concat(Array.from({ length: 64 }, () => ligne)))), bloc('IEND', Buffer.alloc(0)),
  ]);
}

const NOM = 'Maëlle d\'essai';
const NOTE = 'Illustration de la fiche de la base';
const CAPTURES = process.env.KANEVAS_CAPTURES ?? mkdtempSync(join(tmpdir(), 'captures-portrait-'));

describe('portrait et fiche liée apportés par un script : ce qui se voit', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let mj: Any;
  let univers = 0;
  let pid = 0;
  let lea = 0;
  let illustration = 0;
  let jeton = '';
  let element: Any;

  const api = () => `${srv.base}/api/univers/${univers}`;
  const fichierUrl = (id: number) => `/api/univers/${univers}/fichiers/${id}`;
  const pageListe = () => `/univers/${univers}/outils/swn/personnages`;
  const lire = async (chemin: string) => (await (await mj.request.get(`${api()}${chemin}`)).json()) as Any;
  const ecrire = async (methode: 'post' | 'put' | 'patch', chemin: string, data: unknown) => {
    const r = await mj.request[methode](`${api()}${chemin}`, { data });
    assert.ok(r.ok(), `${methode} ${chemin} -> ${r.status()} ${await r.text()}`);
    return (await r.text()) ? ((await r.json()) as Any) : null;
  };
  /** The script: a Bearer token and nothing of the session. */
  const script = async (method: string, chemin: string, corps?: BodyInit, type?: string) => {
    const r = await fetch(`${srv.base}/api/v1/univers/${univers}${chemin}`, {
      method, headers: { authorization: `Bearer ${jeton}`, ...(type ? { 'content-type': type } : {}) }, body: corps,
    });
    const texte = await r.text();
    assert.ok(r.ok, `${method} ${chemin} -> ${r.status} ${texte}`);
    return texte ? (JSON.parse(texte) as Any) : null;
  };
  const json = (method: string, chemin: string, corps: unknown) => script(method, chemin, JSON.stringify(corps), 'application/json');
  const importer = async () => {
    const { lotId } = await script('POST', '/lots?outil=swn/personnages');
    const r = await json('PUT', `/outils/swn/personnages/personnages?lot=${lotId}`, { personnages: [element] });
    await script('POST', `/lots/${lotId}/clore`);
    return r;
  };
  const chargee = (img: Any) => img.evaluate((e: Any) => e.complete && e.naturalWidth > 0);
  const voir = async (page: Any, sel: string) => {
    const img = page.locator(sel).first();
    await attendreVisible(img);
    await page.waitForFunction((s: string) => { const e = (globalThis as Any).document.querySelector(s); return e?.complete && e.naturalWidth > 0; }, sel);
    assert.equal(await chargee(img), true);
  };
  const imgDe = (id: number) => `img[src^="${fichierUrl(id)}"]`;
  const ouvrirIdentite = async (page: Any) => {
    await page.getByRole('button', { name: 'Plus d’actions' }).click();
    await page.getByRole('menuitem', { name: /Modifier l’identité/ }).click();
    const dialogue = page.getByRole('dialog');
    await attendreVisible(dialogue);
    return dialogue;
  };
  const page = async (compte: string) => {
    const c = await connecte(browser, srv.base, compte);
    await c.page.setViewportSize({ width: 834, height: 1100 });
    return c;
  };

  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: join(mkdtempSync(join(tmpdir(), 'kanevas-portrait-')), 'k.db') });
    browser = await launch();
    ({ page: mj } = await connecte(browser, srv.base, 'Antor'));
    const lus = (await (await mj.request.get(`${srv.base}/api/univers`)).json()) as Any;
    univers = (lus.univers ?? lus).find((u: Any) => u.nom === "Les Confins d'essai").id;
    const cree = await mj.request.post(`${srv.base}/api/compte/jetons`, { data: {
      nom: 'Script', dureeJours: 30, contenu: true, outils: ['swn/personnages'], acces: { tous: false, univers: [{ universId: univers, niveau: 'ecriture' }] },
    } });
    assert.equal(cree.status(), 201, await cree.text());
    jeton = ((await cree.json()) as Any).valeur;

    // The sheet, pushed by the script, then illustrated and opened to the players by the GM.
    await json('PUT', '/fiches/maelle-base', { titre: 'Maëlle à la base', type: 'personnage' });
    const fiche = (await lire('/fiches?type=personnage')).fiches.find((f: Any) => f.titre === 'Maëlle à la base').id as number;
    const section = await ecrire('post', `/fiches/${fiche}/sections`, { titre: 'Allure' });
    await ecrire('patch', `/fiches/${fiche}/sections/${section.id ?? section.section.id}`, { joueursLisent: true });
    const pose = await mj.request.put(`${api()}/fiches/${fiche}/illustration`,
      { multipart: { fichier: { name: 'illu.png', mimeType: 'image/png', buffer: image(40, 110, 200) } } });
    assert.equal(pose.status(), 200, await pose.text());
    illustration = ((await pose.json()) as Any).illustration.id;

    const corps = new FormData();
    corps.set('nom', 'maelle-script');
    corps.set('visibilite', 'joueurs');
    corps.set('fichier', new Blob([new Uint8Array(image(200, 60, 40))], { type: 'image/png' }), 'm.png');
    await script('PUT', `/fichiers/${encodeURIComponent('img:maelle.png')}`, corps);

    const exemple = JSON.parse(readFileSync(new URL('../outils/swn/exemples/personnages-essai.json', import.meta.url), 'utf8'));
    element = { ...exemple.personnages[0], fiche: 'maelle-base' };
    assert.equal((await importer()).natures.personnages.creees, 1);
    pid = (await lire('/outils/swn/personnages')).personnages.find((p: Any) => p.nom === NOM).id;
    lea = (await lire('/membres')).find((m: Any) => m.username === 'lea').compteId;
    await ecrire('put', `/outils/swn/personnages/${pid}/joueur`, { compteId: lea });
  }, { timeout: 180000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Léa voit l’illustration de la fiche à la liste et dans l’en-tête de son personnage', async () => {
    const { page: p, ctx } = await page('Léa');
    await p.goto(pageListe());
    const carte = p.getByRole('link', { name: new RegExp(NOM) });
    await attendreVisible(carte);
    await attendreVisible(carte.locator(imgDe(illustration)));
    await voir(p, imgDe(illustration));
    await carte.click();
    await attendreVisible(p.getByRole('heading', { name: NOM }));
    await voir(p, imgDe(illustration));
    await ctx.close();
  });

  it('le dialogue d’identité : la note sans « Retirer le portrait », puis l’aperçu après retrait revient à l’illustration', async () => {
    const { page: p, ctx } = await page('Antor');
    await p.goto(`${pageListe()}/${pid}`);
    await attendreVisible(p.getByRole('heading', { name: NOM }));
    let d = await ouvrirIdentite(p);
    const retirer = () => d.getByRole('button', { name: 'Retirer le portrait' });
    await attendreVisible(d.getByText(NOTE, { exact: true }));
    await attendreVisible(d.getByText('L’image ajoutée sera visible des joueurs', { exact: true }));
    await attendreVisible(d.locator(imgDe(illustration)));
    assert.equal(await retirer().count(), 0);
    for (const theme of ['light', 'dark']) {
      for (const largeur of [1280, 834, 390]) {
        await p.emulateMedia({ colorScheme: theme });
        await p.setViewportSize({ width: largeur, height: 900 });
        await attendreVisible(d.getByText(NOTE, { exact: true }));
        await p.screenshot({ path: join(CAPTURES, `identite-${theme}-${largeur}.png`) });
        const deborde = await p.evaluate(() => { const e = (globalThis as Any).document.documentElement; return e.scrollWidth - e.clientWidth; });
        assert.equal(deborde, 0, `${theme} ${largeur} : la page déborde`);
      }
    }
    await p.emulateMedia({ colorScheme: 'light' });
    await p.setViewportSize({ width: 834, height: 1100 });

    await d.locator('input[type="file"]').setInputFiles({ name: 'moi.png', mimeType: 'image/png', buffer: image(30, 160, 60) });
    await attendreVisible(retirer());
    assert.equal(await d.getByText(NOTE, { exact: true }).count(), 0);
    const enregistre = p.waitForResponse((r: Any) => r.url().endsWith(`/personnages/${pid}/identite`) && r.request().method() === 'PATCH');
    await d.getByRole('button', { name: 'Enregistrer' }).click();
    assert.equal((await enregistre).status(), 200);
    await d.waitFor({ state: 'detached' });
    const propre = (await lire(`/outils/swn/personnages/${pid}`)).portrait.id as number;
    assert.notEqual(propre, illustration);
    await voir(p, imgDe(propre));
    assert.equal(await p.locator(imgDe(illustration)).count(), 0);

    d = await ouvrirIdentite(p);
    await retirer().click();
    await attendreVisible(d.getByText(NOTE, { exact: true }));
    await attendreVisible(d.locator(imgDe(illustration)));
    assert.equal(await retirer().count(), 0);
    assert.equal((await lire(`/outils/swn/personnages/${pid}`)).portrait.id, propre, 'rien n’est enregistré avant « Enregistrer »');
    const retrait = p.waitForResponse((r: Any) => r.url().endsWith(`/personnages/${pid}/identite`) && r.request().method() === 'PATCH');
    await d.getByRole('button', { name: 'Enregistrer' }).click();
    assert.equal((await retrait).status(), 200);
    await d.waitFor({ state: 'detached' });
    await voir(p, imgDe(illustration));
    await ctx.close();
  });

  it('illustration réservée au MJ : Léa voit les initiales, à la liste et dans l’en-tête, et le MJ l’illustration', async () => {
    await ecrire('patch', `/fichiers/${illustration}`, { visibilite: 'mj' });
    try {
      const { page: p, ctx } = await page('Léa');
      await p.goto(pageListe());
      const carte = p.getByRole('link', { name: new RegExp(NOM) });
      await attendreVisible(carte);
      assert.equal(await carte.locator('img').count(), 0);
      await p.screenshot({ path: join(CAPTURES, 'liste-lea-reservee.png') });
      await carte.click();
      await attendreVisible(p.getByRole('heading', { name: NOM }));
      assert.equal(await p.locator(imgDe(illustration)).count(), 0);
      await ctx.close();
      const antor = await page('Antor');
      await antor.page.goto(pageListe());
      await voir(antor.page, imgDe(illustration));
      await antor.ctx.close();
    } finally {
      await ecrire('patch', `/fichiers/${illustration}`, { visibilite: 'joueurs' });
    }
  });

  it('à la préparation puis sur l’écran des joueurs, le personnage sans portrait a l’illustration', async () => {
    const seance = '/outils/table/seance/seances/la-balise-muette';
    const lue = await lire(seance);
    await ecrire('put', `${seance}/participants`, { version_lue: lue.version, participants: [{ genre: 'swn/pj', source: element.cle }] });
    const { page: p, ctx } = await page('Antor');
    await p.setViewportSize({ width: 1366, height: 1024 });
    await p.goto(`/univers/${univers}/outils/table/seance/la-balise-muette`);
    await p.getByRole('tab', { name: /Participants/ }).or(p.getByRole('button', { name: /^Participants/ })).first().click();
    await attendreVisible(p.getByText(NOM).first());
    await voir(p, imgDe(illustration));
    await p.screenshot({ path: join(CAPTURES, 'preparation.png') });

    const participant = (await lire(`${seance}/preparation`)).participants.find((x: Any) => x.source === element.cle).cle;
    const commande = (geste: string, sorte: string, donnees: object) => ecrire('post', `${seance}/commandes`, { geste, commandes: [{ sorte, forme: 1, donnees }] });
    await commande('geste-000001', 'table/socle:ouvrir', {});
    await commande('geste-000002', 'table/fil:montrer', { vue: { genre: 'portrait', participant } });
    await p.goto(`/univers/${univers}/outils/table/seance/la-balise-muette/affichage`);
    await voir(p, 'img');
    await p.screenshot({ path: join(CAPTURES, 'ecran-des-joueurs.png') });
    // The picture on the players' screen is the sheet's, pixel for pixel: (40, 110, 200).
    const pixel = await p.locator('img').first().evaluate((img: Any) => {
      const toile = (globalThis as Any).document.createElement('canvas');
      toile.width = 1; toile.height = 1;
      const x = toile.getContext('2d');
      x.drawImage(img, 0, 0, 1, 1);
      return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3);
    });
    assert.deepEqual(pixel, [40, 110, 200]);
    await ctx.close();
  });

  /** The batch of a replay over a portrait chosen on the screen; E-18 lists the newest batch first. */
  const lotAverti = async () => {
    const pose = await mj.request.post(`${api()}/fichiers`, { multipart: { fichier: { name: 'ecran.png', mimeType: 'image/png', buffer: image(120, 30, 160) } } });
    assert.ok(pose.ok(), await pose.text());
    const choisi = (await pose.json()) as Any;
    const version = (await lire(`/outils/swn/personnages/${pid}`)).version;
    await ecrire('patch', `/outils/swn/personnages/${pid}/identite`, { portrait: choisi.id ?? choisi.fichier.id, version });
    element = { ...element, portrait: 'img:maelle.png' };
    assert.deepEqual((await importer()).avertissements.map((a: Any) => a.champ), ['portrait']);
    const { page: p, ctx } = await page('Antor');
    await p.goto(`/univers/${univers}/acces-api`);
    const lot = p.locator('.lot-tete').first();
    await attendreVisible(lot);
    return { p, ctx, lot };
  };

  it('E-18 : déplié, le lot du rejeu dit l’avertissement, avec la clé du personnage', async () => {
    const { p, ctx, lot } = await lotAverti();
    await lot.click();
    await attendreVisible(p.getByText(/Portrait gardé : il a été choisi à l['’]écran\./).first());
    await attendreVisible(p.getByText(new RegExp(`personnages · ${element.cle}`)).first());
    await p.screenshot({ path: join(CAPTURES, 'acces-api-avertissement.png'), fullPage: true });
    await ctx.close();
  });

  it('E-18 : la ligne du lot compte « 1 avertissement »', async () => {
    const { p, ctx, lot } = await lotAverti();
    await p.screenshot({ path: join(CAPTURES, 'acces-api-ligne.png') });
    assert.match(await lot.innerText(), /1 avertissement/);
    await ctx.close();
  });
});
