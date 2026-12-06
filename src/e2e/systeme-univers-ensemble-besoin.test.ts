// ecrans: systeme-univers, systeme
// Ensemble de kanevas-espace-systeme-univers, écrit depuis le besoin (fiche, B-151, P-40, E-41) sans lire le code :
// « Vos univers » rend une carte par univers rattaché où le compte a un rôle, jamais un autre ; l’entrée de barre suit le rôle.
// L’attendu est écrit en dur depuis le besoin, pas depuis le code.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { type Any, attendre, connecte, launch, skipBrowser, startServer, type Server } from './harnais.test.ts';

describe('kanevas-espace-systeme-univers, besoin assemblé : « Vos univers » d’un système', { skip: skipBrowser }, () => {
  let s: Server;
  let browser: Any;
  let antor: Any, lea: Any, mira: Any, admin: Any, teo: Any;
  let sid = 0; // « Zeta » : rattaché à Aube (Léa joueuse), Forge (Léa MJ), Secret (Léa sans rôle)
  let sidVide = 0; // « Nu » : aucun univers rattaché
  let sidUn = 0; // « Seul » : un seul univers rattaché, Léa joueuse
  const id: Record<string, number> = {};
  const LONG = 'Chronique des royaumes oubliés et des marées sans fin du grand nord jusqu’au dernier'.slice(0, 80);

  before(async () => {
    s = await startServer();
    browser = await launch();
    antor = await connecte(browser, s.base, 'Antor');
    lea = await connecte(browser, s.base, 'Léa');
    mira = await connecte(browser, s.base, 'Mira');
    admin = await connecte(browser, s.base, 'Admin');
    teo = await connecte(browser, s.base, 'Teo');
    for (const c of [antor, lea, mira, admin, teo]) c.page.setDefaultTimeout(30000);
    const nouveau = async (nom: string) => {
      const r = await antor.ctx.request.post('/api/univers', { data: { nom, description: 'd' } });
      assert.equal(r.status(), 201);
      return (await r.json()).id as number;
    };
    id.Aube = await nouveau('Aube');
    const sys = await antor.ctx.request.post(`/api/univers/${id.Aube}/systeme-nouveau`, { data: { nom: 'Zeta' } });
    assert.equal(sys.status(), 201);
    sid = (await sys.json()).id;
    for (const n of ['Forge', 'Secret']) {
      id[n] = await nouveau(n);
      assert.equal((await antor.ctx.request.put(`/api/univers/${id[n]}/systeme`, { data: { systemeId: sid } })).status(), 204);
    }
    assert.equal((await antor.ctx.request.post(`/api/univers/${id.Aube}/membres`, { data: { username: 'lea', role: 'joueur' } })).status(), 201);
    assert.equal((await antor.ctx.request.post(`/api/univers/${id.Forge}/membres`, { data: { username: 'lea', role: 'mj' } })).status(), 201);
    assert.equal((await admin.ctx.request.post(`/api/instance/systemes/${sid}/membres`, { data: { username: 'mira' } })).status(), 201);
    // un système sans univers, MJ : Mira
    const u = await nouveau('Orphelin');
    const sn = await antor.ctx.request.post(`/api/univers/${u}/systeme-nouveau`, { data: { nom: 'Nu' } });
    assert.equal(sn.status(), 201);
    sidVide = (await sn.json()).id;
    assert.equal((await admin.ctx.request.post(`/api/instance/systemes/${sidVide}/membres`, { data: { username: 'mira' } })).status(), 201);
    // un système à un seul univers, Léa joueuse
    id.Solo = await nouveau('Solo');
    const so = await antor.ctx.request.post(`/api/univers/${id.Solo}/systeme-nouveau`, { data: { nom: 'Seul' } });
    assert.equal(so.status(), 201);
    sidUn = (await so.json()).id;
    assert.equal((await antor.ctx.request.post(`/api/univers/${id.Solo}/membres`, { data: { username: 'lea', role: 'joueur' } })).status(), 201);
  }, { timeout: 180000 });
  after(async () => {
    await browser?.close();
    s?.stop();
  });

  const barre = (p: Any) => p.getByRole('complementary', { name: 'Barre latérale' });
  async function va(p: Any, adresse: string): Promise<void> {
    await p.goto(adresse);
    await attendre(p);
  }
  const corps = (p: Any): Promise<string> => p.locator('body').innerText();

  it('B-151 porte : la lecture du système rend à Léa ses deux univers et ne nomme « Secret » nulle part ; ni Mira ni l’admin n’en reçoivent', { timeout: 120000 }, async () => {
    const r = await lea.ctx.request.get(`/api/systemes/${sid}`);
    assert.equal(r.status(), 200);
    const brut = await r.text();
    const j = JSON.parse(brut);
    assert.deepEqual([...j.mesUnivers.map((x: Any) => x.nom)].sort(), ['Aube', 'Forge']);
    assert.doesNotMatch(brut, /Secret/);
    for (const c of [mira, admin]) {
      const rr = await c.ctx.request.get(`/api/systemes/${sid}`);
      assert.equal(rr.status(), 200);
      const t = await rr.text();
      assert.deepEqual(JSON.parse(t).mesUnivers, []);
      assert.doesNotMatch(t, /Aube|Forge|Secret/);
    }
    const rt = await teo.ctx.request.get(`/api/systemes/${sid}`);
    assert.doesNotMatch(await rt.text(), /Aube|Forge|Secret/);
  });

  it('B-151 nominal (E-41) : Léa, joueuse d’Aube et MJ de Forge, lit titre, introduction, deux cartes avec leur rôle, chacune menant à son univers ; « Secret » n’est nommé nulle part, aucun total', { timeout: 120000 }, async () => {
    const p: Any = lea.page;
    await va(p, `/systemes/${sid}/univers`);
    await p.getByRole('heading', { name: 'Vos univers' }).waitFor();
    await p.getByText('Les univers où vous jouez avec ce système.').waitFor();
    const aube = p.getByRole('link', { name: 'Aube — Joueur' });
    const forge = p.getByRole('link', { name: 'Forge — MJ' });
    await aube.waitFor();
    await forge.waitFor();
    assert.equal(await aube.getAttribute('href'), `/univers/${id.Aube}`);
    assert.equal(await forge.getAttribute('href'), `/univers/${id.Forge}`);
    const main = await corps(p);
    assert.doesNotMatch(main, /Secret/);
    assert.doesNotMatch(main, /utilisé par \d+ univers|\b3 univers|\b2 univers|\(\d+\)/);
    assert.doesNotMatch(main, /Dans vos univers/);
    assert.equal(await p.getByRole('link', { name: /— (MJ|Joueur)$/ }).count(), 2);
    await p.screenshot({ path: '/tmp/kanevas-ensemble-univers-clair.png' });
    await forge.click();
    await p.waitForURL(`**/univers/${id.Forge}`);
  });

  it('B-151 bord : un seul univers rattaché donne une seule carte', { timeout: 120000 }, async () => {
    const p: Any = lea.page;
    await va(p, `/systemes/${sidUn}/univers`);
    await p.getByRole('link', { name: 'Solo — Joueur' }).waitFor();
    assert.equal(await p.getByRole('link', { name: /— (MJ|Joueur)$/ }).count(), 1);
  });

  it('B-151 barre : « Vos univers » ouvre la barre de Léa, mène à la page et y est courante ; ?mode=joueur est porté', { timeout: 120000 }, async () => {
    const p: Any = lea.page;
    await va(p, `/systemes/${sid}/types/personnage`);
    const b = barre(p);
    const entree = b.getByRole('link', { name: 'Vos univers', exact: true });
    await entree.waitFor();
    assert.equal(await entree.getAttribute('href'), `/systemes/${sid}/univers`);
    const texte = await b.innerText();
    assert.ok(texte.indexOf('Vos univers') < texte.indexOf('Éléments'), '« Vos univers » précède les types');
    await entree.click();
    await p.waitForURL(`**/systemes/${sid}/univers`);
    await b.locator('a[aria-current="page"]', { hasText: 'Vos univers' }).waitFor();
    assert.equal(await b.getByRole('link', { name: 'Vos univers', exact: true }).getAttribute('aria-current'), 'page');
    assert.equal(await b.getByRole('link', { name: 'Personnages', exact: true }).getAttribute('aria-current'), null);
    await va(p, `/systemes/${sid}/types/personnage?mode=joueur`);
    assert.equal(await b.getByRole('link', { name: 'Vos univers', exact: true }).getAttribute('href'), `/systemes/${sid}/univers?mode=joueur`);
  });

  it('B-151 exclusions : le MJ du système sans univers et l’admin sans autre droit n’ont pas l’entrée, et l’adresse dit « Page introuvable. »', { timeout: 120000 }, async () => {
    for (const [c, adresse] of [[mira, `/systemes/${sid}/types/personnage`], [admin, `/systemes/${sid}/membres`], [mira, `/systemes/${sidVide}/types/personnage`]] as [Any, string][]) {
      await va(c.page, adresse);
      await barre(c.page).getByRole('link').first().waitFor();
      assert.equal(await barre(c.page).getByRole('link', { name: 'Vos univers' }).count(), 0, adresse);
      assert.doesNotMatch(await barre(c.page).innerText(), /Vos univers/);
    }
    for (const [c, adresse] of [[mira, `/systemes/${sid}/univers`], [admin, `/systemes/${sid}/univers`], [mira, `/systemes/${sidVide}/univers`], [teo, `/systemes/${sid}/univers`]] as [Any, string][]) {
      await va(c.page, adresse);
      await c.page.getByText('Page introuvable.').waitFor();
      assert.doesNotMatch(await corps(c.page), /Aube|Forge|Secret/, adresse);
    }
    await va(mira.page, `/systemes/${sid}/univers`);
    await mira.page.screenshot({ path: '/tmp/kanevas-ensemble-univers-introuvable.png' });
  });

  it('B-151 bord : sur ?mode=joueur, Léa garde l’entrée et la page', { timeout: 120000 }, async () => {
    const p: Any = lea.page;
    await va(p, `/systemes/${sid}/univers?mode=joueur`);
    await p.getByRole('link', { name: 'Aube — Joueur' }).waitFor();
    assert.equal(await p.getByRole('link', { name: 'Forge — MJ' }).count(), 1);
  });

  it('E-41 contenu extrême : douze univers se rangent en grille, un nom de quatre-vingts caractères se tronque à vingt-quatre avec « … » et son infobulle ; une colonne à 390 px', { timeout: 180000 }, async () => {
    const ids: number[] = [];
    const r = await antor.ctx.request.post('/api/univers', { data: { nom: 'Long 1', description: 'd' } });
    assert.equal(r.status(), 201);
    const premier = (await r.json()).id as number;
    const sys = await antor.ctx.request.post(`/api/univers/${premier}/systeme-nouveau`, { data: { nom: 'Douze' } });
    const sdouze = (await sys.json()).id as number;
    ids.push(premier);
    for (let i = 2; i <= 12; i++) {
      const nom = i === 12 ? LONG : `Long ${i}`;
      const rr = await antor.ctx.request.post('/api/univers', { data: { nom, description: 'd' } });
      assert.equal(rr.status(), 201, nom);
      const nid = (await rr.json()).id as number;
      assert.equal((await antor.ctx.request.put(`/api/univers/${nid}/systeme`, { data: { systemeId: sdouze } })).status(), 204);
      ids.push(nid);
    }
    assert.equal(LONG.length, 80);
    for (const id2 of ids) assert.equal((await antor.ctx.request.post(`/api/univers/${id2}/membres`, { data: { username: 'lea', role: 'joueur' } })).status(), 201);
    const p: Any = lea.page;
    await va(p, `/systemes/${sdouze}/univers`);
    await p.getByRole('link', { name: 'Long 1 — Joueur' }).waitFor();
    assert.equal(await p.getByRole('link', { name: /— Joueur$/ }).count(), 12);
    const longue = p.getByRole('link', { name: `${LONG} — Joueur` });
    assert.equal(await longue.count(), 1, 'le nom accessible porte le nom complet');
    const coupe = LONG.slice(0, 24).trimEnd() + '…';
    const vu = await longue.innerText();
    assert.ok(vu.includes('…'), `« … » attendu, lu : ${vu}`);
    assert.ok(!vu.includes(LONG), 'le nom complet n’est pas affiché');
    assert.ok(vu.split('\n')[0].replace(/…$/, '').length <= 25, `au plus 24 caractères avant « … » : ${vu} (attendu ≈ ${coupe})`);
    assert.equal(await p.getByTitle(LONG).count() >= 1, true, 'infobulle : le nom complet');
    const lefts = new Set<number>();
    for (const l of await p.getByRole('link', { name: /— Joueur$/ }).all()) lefts.add(Math.round((await l.boundingBox()).x));
    assert.ok(lefts.size > 1, 'grille : plusieurs colonnes en grand écran');
    await p.screenshot({ path: '/tmp/kanevas-ensemble-univers-douze-clair.png', fullPage: true });
    for (const [schema, largeur, nom] of [['dark', 1280, 'sombre'], ['light', 390, '390'], ['dark', 390, '390-sombre']] as [string, number, string][]) {
      const ctx = await browser.newContext({ storageState: await lea.ctx.storageState(), colorScheme: schema, baseURL: s.base, viewport: { width: largeur, height: 844 } });
      const q = await ctx.newPage();
      q.setDefaultTimeout(30000);
      await va(q, `/systemes/${sdouze}/univers`);
      await q.getByRole('link', { name: 'Long 1 — Joueur' }).waitFor();
      if (largeur === 390) {
        const xs = new Set<number>();
        for (const l of await q.getByRole('link', { name: /— Joueur$/ }).all()) xs.add(Math.round((await l.boundingBox()).x));
        assert.equal(xs.size, 1, 'une colonne à 390 px');
      }
      await q.screenshot({ path: `/tmp/kanevas-ensemble-univers-douze-${nom}.png`, fullPage: true });
      await ctx.close();
    }
  });

  it('B-151 atterrissage : sans type activé, la joueuse atterrit sur « Vos univers » ; la MJ d’un univers rattaché sur « Paramètres », qui précède ; l’admin sans droit sur « Membres »', { timeout: 180000 }, async () => {
    // Léa est joueuse seule sur « Seul » ; Mira en est MJ.
    assert.equal((await admin.ctx.request.post(`/api/instance/systemes/${sidUn}/membres`, { data: { username: 'mira' } })).status(), 201);
    const p: Any = lea.page;
    await va(p, `/systemes/${sidUn}`);
    await p.waitForURL(/\/systemes\/\d+\/types\//);
    for (const idSys of [sid, sidUn]) {
      const lues = await (await mira.ctx.request.get(`/api/systemes/${idSys}`)).json();
      for (const ty of lues.types.filter((x: Any) => x.active)) {
        assert.equal((await mira.ctx.request.put(`/api/systemes/${idSys}/types/${ty.type}`, { data: { active: false } })).status(), 200);
      }
    }
    await va(p, `/systemes/${sidUn}`);
    await p.waitForURL(`**/systemes/${sidUn}/univers`);
    await p.getByRole('link', { name: 'Solo — Joueur' }).waitFor();
    await va(p, `/systemes/${sid}`);
    await p.waitForURL(`**/systemes/${sid}/parametres`);
    await va(admin.page, `/systemes/${sid}`);
    await admin.page.waitForURL(`**/systemes/${sid}/membres`);
  });

  it('E-41 échec : si la lecture du système échoue, « Impossible de charger ce système. » et « Réessayer » ; aucun univers n’est nommé', { timeout: 120000 }, async () => {
    const p: Any = lea.page;
    await p.route(`**/api/systemes/${sid}`, (r: Any) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"erreur":"boum"}' }));
    await p.goto(`/systemes/${sid}/univers`);
    await p.getByText('Impossible de charger ce système.').waitFor();
    const reessayer = p.getByRole('main').getByRole('button', { name: 'Réessayer' });
    await reessayer.waitFor();
    assert.doesNotMatch(await corps(p), /Aube|Forge|Secret/);
    await p.unroute(`**/api/systemes/${sid}`);
    await reessayer.click();
    await p.getByRole('link', { name: 'Aube — Joueur' }).waitFor();
  });
});
